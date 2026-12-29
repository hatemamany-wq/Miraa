import gamesModule from '../functions/games.cjs';
import chessModule from '../functions/chess-tournament.cjs';
import competitionsModule from '../functions/competitions.cjs';
import {storageDatabase,createWorkReader,verifyWorkBatch} from './community-storage.mjs';
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const key=v=>{if(typeof v!=='string'||!/^[-_a-zA-Z0-9]{1,180}$/.test(v))throw Error('معرّف غير صالح');return v;};
export class CommunityEngine {
 constructor(ctx,env){this.ctx=ctx;this.env=env;}
 async fetch(request){
  try{
   const input=await request.json(),{scope,action,payload={},actor=null,token=''}=input;
   if(scope==='verifyWorks')return json({works:await verifyWorkBatch(this.env,token,input.paths)});
      if (scope === "reports") {
        if (!actor?.uid) return json({ error: "auth" }, 403);
        if (action === "reserveEvidence") {
          const day = new Date().toISOString().slice(0, 10), k = "reportQuota:" + day + ":" + actor.uid;
          return this.ctx.storage.transaction(async (tx) => {
            const n = await tx.get(k) || 0;
            if (n >= 5) return json({ error: "بلغت حد بلاغات المحادثات اليومي؛ تواصل مع الدعم عند الضرورة" }, 429);
            await tx.put(k, n + 1);
            return json({ result: { reserved: true } });
          });
        }
        if (action === "recordEvidence") {
          const reportId = crypto.randomUUID(), messages = Array.isArray(payload.messages) ? payload.messages : [];
          const chunks = []; let batch = [], bytes = 2;
          const encoder = new TextEncoder();
          for (const message of messages) {
            const n = encoder.encode(JSON.stringify(message)).length + 1;
            if (n > 48000) throw Error("Message evidence too large");
            if (bytes + n > 48000 && batch.length) { chunks.push(batch); batch = []; bytes = 2; }
            batch.push(message); bytes += n;
          }
          if (batch.length) chunks.push(batch);
          const { messages: ignored, ...metadata } = payload;
          await this.ctx.storage.transaction(async tx => {
            for (let i = 0; i < chunks.length; i++) await tx.put("evidenceChunk:" + reportId + ":" + i, chunks[i]);
            await tx.put("evidence:" + reportId, { ...metadata, reporterId: actor.uid, capturedAt: Date.now(), chunkCount: chunks.length, messageCount: messages.length });
          });
          return json({ result: { reportId } });
        }
        if (action === "listEvidence" && actor.owner) {
          const cursor = typeof payload.cursor === "string" && /^[a-zA-Z0-9_-]{1,180}$/.test(payload.cursor) ? payload.cursor : "";
          const records = await this.ctx.storage.list({ prefix: "evidence:", limit: 5, ...(cursor ? { startAfter: "evidence:" + cursor } : {}) });
          const entries = Array.from(records, ([id, v]) => ({
            reportId: id.slice("evidence:".length), reporterId: v.reporterId, conversationId: v.conversationId, reason: v.reason, capturedAt: v.capturedAt, messageCount: v.messageCount ?? v.messages?.length ?? 0
          }));
          return json({ result: { entries, nextCursor: entries.length === 5 ? entries[entries.length - 1].reportId : null } });
        }
        if (action === "readEvidence" && actor.owner) {
          const reportId = key(payload.reportId);
          const evidence = await this.ctx.storage.get("evidence:" + reportId);
          if (!evidence) return json({ result: null });
          if (Number.isInteger(evidence.chunkCount)) {
            const messages = [];
            for (let i = 0; i < evidence.chunkCount; i++) {
              const chunk = await this.ctx.storage.get("evidenceChunk:" + reportId + ":" + i);
              if (!Array.isArray(chunk)) throw Error("Incomplete conversation evidence");
              messages.push(...chunk);
            }
            return json({ result: { ...evidence, messages } });
          }
          return json({ result: evidence });
        }
        return json({ error: "forbidden" }, 403);
      }
   if(!['daily','chess','competition'].includes(scope))return json({error:'scope'},400);
   const db=storageDatabase(this.ctx.storage,createWorkReader(this.env,token)),exports={};
   class DomainError extends Error{constructor(code,message){super(message);this.code=code;}}
   const dependencies={exports,wrap:f=>f,db,key,text:(v,n)=>{if(typeof v!=='string'||!v.trim()||v.length>n)throw Error('راجع النص');return v.trim();},timestamp:()=>Date.now(),HttpsError:DomainError,
    member:async()=>{if(!actor?.uid)throw Error('سجّل الدخول أولًا');return {id:actor.uid};},
    admin:async()=>{if(!actor?.owner)throw Error('للإدارة المالكة فقط');return actor.uid;},
    getAuth:()=>({getUser:async id=>{if(id!==actor?.uid)throw Error('الحساب غير صالح');return {displayName:actor.displayName,photoURL:actor.photoURL};}})};
   const games=gamesModule.installGames(dependencies),chess=chessModule.installChess(dependencies),competitions=competitionsModule.installCompetitions(dependencies);
   const allowed={daily:['startDailyGame','flipDailyCard'],chess:['enterChessTournament','checkInChessGame','moveChessPiece','resignChessGame'],competition:['enterCompetition','voteCompetition','reviewCompetitionEntry']};
   if(action==='state'||action==='tick'){
    if(scope==='chess')await chess.tickAll();
    if(scope==='competition')await competitions.tickAll();
    const rows=async name=>(await db.collection(name).get()).docs.map(d=>({id:d.id,...d.data()}));
    if(scope==='daily'){
     const day=gamesModule.tripoliDay(),leaders=(await rows('dailyPlayers')).filter(p=>p.day===day).sort((a,b)=>b.points-a.points||a.reachedAt-b.reachedAt||a.memberId.localeCompare(b.memberId)).slice(0,3);
     return json({day,leaders});
    }
    if(scope==='chess')return json({tournaments:await rows('chessTournaments'),games:await rows('chessGames')});
    const seasons=await rows('competitions'),entries=await rows('competitionEntries'),honours=await rows('competitionHonours');
    return json({seasons,entries:entries.filter(e=>e.approved||e.authorId===actor?.uid||actor?.owner),honours,owner:actor?.owner===true});
   }
   if(!allowed[scope].includes(action)||!actor?.uid)return json({error:'الإجراء غير متاح'},403);
   if(scope==='chess')await chess.tickAll();
   return json({result:await exports[action]({auth:{uid:actor.uid},data:payload})});
  }catch(e){return json({error:e.message||'تعذّر إكمال العملية'},400);}
 }
}

