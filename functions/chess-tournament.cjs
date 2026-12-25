'use strict';
const {Chess}=require('chess.js');
function matchId(year,round,index){return `${year}-r${round}-m${index}`;}
function matchTime(year,round,index){const starts=[10,17,21,23,24,25,26];return Date.UTC(year,6,starts[round]+Math.floor(index/10),10+index%10);}
function tournamentWindow(year){return {opens:Date.UTC(year,5,1)-7200000,closes:Date.UTC(year,6,1)-7200000};}
function replay(g){const board=new Chess();for(const m of g.moves||[])board.move(m);return board;}
function adjudicate(g,now){
 if(g.status!=='active')return g;const side=g.turn==='w'?'whiteMs':'blackMs',remaining=g[side]-(now-g.lastAt);if(remaining>0)return g;return {...g,[side]:0,status:'done',winner:g.turn==='w'?g.blackUid:g.whiteUid,result:'timeout',finishedAt:now};
}
function installChess({exports,wrap,db,admin,member,key,timestamp,getAuth,HttpsError}){
 const fail=m=>{throw new HttpsError('failed-precondition',m);};
 async function ensure(year){const ref=db.doc(`chessTournaments/${year}`),w=tournamentWindow(year);await db.runTransaction(async tx=>{if((await tx.get(ref)).exists)return;tx.create(ref,{year,status:'registration',entrants:[],opensAt:w.opens,closesAt:w.closes,createdAt:timestamp()});});}
 async function prepare(year){const ref=db.doc(`chessTournaments/${year}`);await db.runTransaction(async tx=>{
  const c=(await tx.get(ref)).data();if(!c||c.status==='scheduled'||c.status==='finished'||Date.now()<c.closesAt)return;if(c.entrants.length!==128)return;
  for(let round=0;round<7;round++)for(let i=0;i<64/2**round;i++){const white=round===0?c.entrants[2*i]:null,black=round===0?c.entrants[2*i+1]:null;tx.create(db.doc(`chessGames/${matchId(year,round,i)}`),{year,round,index:i,status:'waiting',resolvedSeats:round===0,whiteUid:white?.uid||null,blackUid:black?.uid||null,whiteName:white?.name||'',blackName:black?.name||'',whitePhoto:white?.photo||'',blackPhoto:black?.photo||'',checkedIn:[],startsAt:matchTime(year,round,i),fen:new Chess().fen(),moves:[],turn:'w',whiteMs:1800000,blackMs:1800000,tiebreak:false});}tx.update(ref,{status:'scheduled',preparedAt:timestamp()});
 });}
 exports.enterChessTournament=wrap(async r=>{
  const {id}=await member(r),year=Number(r.data?.year);if(!Number.isInteger(year)||year<2026||year>2100)fail('سنة غير صالحة');await ensure(year);const u=await getAuth().getUser(id),ref=db.doc(`chessTournaments/${year}`);
  await db.runTransaction(async tx=>{const c=(await tx.get(ref)).data(),now=Date.now();if(c.status!=='registration'||now<c.opensAt||now>=c.closesAt)fail('التقديم من ١ إلى ٣٠ يونيو');if(c.entrants.some(e=>e.uid===id))return;if(c.entrants.length>=128)fail('اكتمل عدد ١٢٨ لاعبًا');tx.update(ref,{entrants:[...c.entrants,{uid:id,name:u.displayName||'عضو مرآة',photo:/^https:\/\//.test(u.photoURL||'')?u.photoURL:''}]});});return {ok:true};
 });
 async function updateGame(id){await db.runTransaction(async tx=>{
  const ref=db.doc(`chessGames/${id}`),raw=(await tx.get(ref)).data();if(!raw||raw.status==='done')return;let g=raw;const now=Date.now();
  if(!g.resolvedSeats){const a=(await tx.get(db.doc(`chessGames/${matchId(g.year,g.round-1,2*g.index)}`))).data(),b=(await tx.get(db.doc(`chessGames/${matchId(g.year,g.round-1,2*g.index+1)}`))).data();if(a?.status!=='done'||b?.status!=='done')return;const seat=p=>p.winner===p.whiteUid?{uid:p.winner,name:p.whiteName,photo:p.whitePhoto}:{uid:p.winner,name:p.blackName,photo:p.blackPhoto};const white=seat(a),black=seat(b);g={...g,resolvedSeats:true,whiteUid:white.uid,blackUid:black.uid,whiteName:white.uid?white.name:'',blackName:black.uid?black.name:'',whitePhoto:white.photo||'',blackPhoto:black.photo||''};}
  if(now<g.startsAt){if(g!==raw)tx.set(ref,g);return;}
  if(!g.whiteUid||!g.blackUid)g={...g,status:'done',winner:g.whiteUid||g.blackUid||null,result:'bye',finishedAt:now};
  else if(g.status==='waiting'){
   const white=g.checkedIn.includes(g.whiteUid),black=g.checkedIn.includes(g.blackUid);
   if(white&&black)g={...g,status:'active',lastAt:g.startsAt};else if(now>=g.startsAt+600000)g={...g,status:'done',winner:white?g.whiteUid:black?g.blackUid:null,result:'no-show',finishedAt:now};
  }
  g=adjudicate(g,now);if(g!==raw)tx.set(ref,g);
 });}
 exports.checkInChessGame=wrap(async r=>{
  const {id}=await member(r),gameId=key(r.data?.gameId);await updateGame(gameId);const ref=db.doc(`chessGames/${gameId}`);
  await db.runTransaction(async tx=>{const g=(await tx.get(ref)).data(),now=Date.now();if(!g||![g.whiteUid,g.blackUid].includes(id))fail('هذه ليست مباراتك');if(g.status==='done')fail('انتهت المباراة');if(now<g.startsAt-900000||now>=g.startsAt+600000)fail('الحضور متاح قبل الموعد بربع ساعة وحتى عشر دقائق بعده');tx.update(ref,{checkedIn:[...new Set([...g.checkedIn,id])]});});await updateGame(gameId);return {ok:true};
 });
 exports.moveChessPiece=wrap(async r=>{
  const {id}=await member(r),gameId=key(r.data?.gameId),from=String(r.data?.from||''),to=String(r.data?.to||''),promotion=r.data?.promotion||'q';if(!/^[a-h][1-8]$/.test(from)||! /^[a-h][1-8]$/.test(to)||!['q','r','b','n'].includes(promotion))fail('نقلة غير صالحة');await updateGame(gameId);
  await db.runTransaction(async tx=>{const ref=db.doc(`chessGames/${gameId}`),raw=(await tx.get(ref)).data();if(!raw||raw.status!=='active')fail('المباراة غير نشطة');const now=Date.now(),g=adjudicate(raw,now);if(g.status==='done'){tx.set(ref,g);return;}if((g.turn==='w'?g.whiteUid:g.blackUid)!==id)fail('انتظر دورك');
   const board=replay(g);let move;try{move=board.move({from,to,promotion});}catch{fail('النقلة غير قانونية');}if(!move)fail('النقلة غير قانونية');const side=g.turn==='w'?'whiteMs':'blackMs',next={...g,[side]:Math.max(0,g[side]-(now-g.lastAt)),fen:board.fen(),moves:[...g.moves,{from,to,...(move.promotion?{promotion:move.promotion}:{})}],turn:board.turn(),lastAt:now};
   if(board.isCheckmate()){next.status='done';next.winner=id;next.result='checkmate';next.finishedAt=now;}
   else if(board.isDraw()){if(g.tiebreak){next.status='done';next.winner=g.blackUid;next.result='armageddon-draw';next.finishedAt=now;}else Object.assign(next,{fen:new Chess().fen(),moves:[],turn:'w',whiteMs:360000,blackMs:300000,tiebreak:true,lastAt:now});}
   tx.set(ref,next);
  });return {ok:true};
 });
 exports.resignChessGame=wrap(async r=>{const {id}=await member(r),gameId=key(r.data?.gameId);await db.runTransaction(async tx=>{const ref=db.doc(`chessGames/${gameId}`),g=(await tx.get(ref)).data();if(!g||g.status!=='active'||![g.whiteUid,g.blackUid].includes(id))fail('المباراة غير متاحة');tx.update(ref,{status:'done',winner:g.whiteUid===id?g.blackUid:g.whiteUid,result:'resigned',finishedAt:Date.now()});});return {ok:true};});
 exports.prepareChessTournament=wrap(async r=>{await admin(r,'staff');const year=Number(r.data?.year);if(!Number.isInteger(year)||year<2026||year>2100)fail('سنة غير صالحة');await ensure(year);await prepare(year);return {ok:true};});
 async function tickAll(){const y=Number(new Intl.DateTimeFormat('en',{timeZone:'Africa/Tripoli',year:'numeric'}).format(new Date()));await ensure(new Date().getUTCMonth()>6?y+1:y);const all=await db.collection('chessTournaments').get();for(const d of all.docs){const c=d.data();if(c.status==='finished')continue;await prepare(c.year);if(Date.now()<matchTime(c.year,0,0)-900000)continue;const games=(await db.collection('chessGames').where('year','==',c.year).where('status','in',['waiting','active']).where('startsAt','<=',Date.now()+900000).get()).docs.sort((a,b)=>a.data().round-b.data().round);for(const game of games)await updateGame(game.id);const final=(await db.doc(`chessGames/${matchId(c.year,6,0)}`).get()).data();if(final?.status==='done'){await db.runTransaction(async tx=>{const ref=db.doc(`chessTournaments/${c.year}`),old=(await tx.get(ref)).data();if(old.status==='finished')return;tx.update(ref,{status:'finished',winner:final.winner,winnerName:final.winner===final.whiteUid?final.whiteName:final.blackName,finishedAt:timestamp()});});}}}
 return {tickAll,prepare,updateGame};
}
module.exports={installChess,matchTime,tournamentWindow,adjudicate,matchId};
