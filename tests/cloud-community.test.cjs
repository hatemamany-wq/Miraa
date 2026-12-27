const test=require('node:test'),assert=require('node:assert/strict');
function store(){const m=new Map();let tail=Promise.resolve();const s={get:async k=>structuredClone(m.get(k)),put:async(k,v)=>{m.set(k,structuredClone(v))},list:async({prefix=''})=>new Map([...m].filter(([k])=>k.startsWith(prefix)).map(([k,v])=>[k,structuredClone(v)])),transaction:fn=>{const job=tail.then(async()=>{const before=structuredClone(m);try{return await fn(s)}catch(e){m.clear();for(const [k,v]of before)m.set(k,v);throw e}});tail=job.catch(()=>{});return job}};return {m,s};}
async function setup(){const {CommunityEngine}=await import('../worker/community-engine.mjs');const {m,s}=store(),engine=new CommunityEngine({storage:s},{FIREBASE_PROJECT_ID:'test'});return {m,s,engine,call:async(scope,action,payload={},actor={uid:'alice',displayName:'Alice'})=>{const r=await engine.fetch(new Request('https://internal',{method:'POST',body:JSON.stringify({scope,action,payload,actor})}));return {status:r.status,...await r.json()}}};}
async function clock(at,fn){const old=Date.now;Date.now=()=>at;try{return await fn()}finally{Date.now=old}}
test('cloud daily game hides deck, rejects stale flips, counts server matches and survives a restart',async()=>{
 const f=await setup(),a=await f.call('daily','startDailyGame');assert.equal(a.status,200);assert.equal(a.result.deck,undefined);const secret=f.m.get('doc:dailySessions/alice'),i=0,j=secret.deck.findIndex((x,n)=>n!==i&&x===secret.deck[i]);
 const b=await f.call('daily','flipDailyCard',{index:i,revision:a.result.revision,points:999999});assert.equal(b.status,200);
 const stale=await f.call('daily','flipDailyCard',{index:j,revision:a.result.revision});assert.equal(stale.status,400);
 const t=Date.now()+400;await clock(t,async()=>{const c=await f.call('daily','flipDailyCard',{index:j,revision:b.result.revision});assert.equal(c.result.pointsEarned,10)});
 const leaders=await f.call('daily','state');assert.equal(leaders.leaders[0].points,10);assert.equal(leaders.deck,undefined);
 const {CommunityEngine}=await import('../worker/community-engine.mjs'),restarted=new CommunityEngine({storage:f.s},{});const r=await restarted.fetch(new Request('https://i',{method:'POST',body:JSON.stringify({scope:'daily',action:'startDailyGame',actor:{uid:'alice'}})}));assert.equal((await r.json()).result.matched.length,2);
});
test('daily day rolls over at midnight Tripoli and old scores do not enter the new podium',async()=>{
 const {tripoliDay}=require('../functions/games.cjs');assert.equal(tripoliDay(Date.UTC(2027,0,1,21,59,59)),'2027-01-01');assert.equal(tripoliDay(Date.UTC(2027,0,1,22)),'2027-01-02');
 const f=await setup();await clock(Date.UTC(2027,0,1,21),()=>f.call('daily','startDailyGame'));await clock(Date.UTC(2027,0,1,22),async()=>{const r=await f.call('daily','startDailyGame');assert.equal(r.result.day,'2027-01-02');assert.equal(r.result.matched.length,0)});
});
test('community adapter serializes competing votes, keeping one vote per member',async()=>{
 const {storageDatabase}=await import('../worker/community-storage.mjs'),{s,m}=store(),db=storageDatabase(s,async()=>undefined);m.set('doc:votes/count',{n:0});
 await Promise.all(Array.from({length:4},()=>db.runTransaction(async tx=>{const ref=db.doc('votes/count'),v=(await tx.get(ref)).data();await new Promise(r=>setTimeout(r,2));tx.update(ref,{n:v.n+1});})));
 assert.equal(m.get('doc:votes/count').n,4);
});
test('annual chess initializes registration and checks season, member and legal move server-side',async()=>{
 const f=await setup();await clock(Date.UTC(2027,5,10),async()=>{const state=await f.call('chess','state');assert.equal(state.tournaments[0].year,2027);assert.equal((await f.call('chess','enterChessTournament',{year:2027})).status,200);assert.equal((await f.call('chess','enterChessTournament',{year:2027})).status,200);assert.equal(f.m.get('doc:chessTournaments/2027').entrants.length,1)});
 f.m.set('doc:chessGames/test-game',{year:2027,round:0,index:0,status:'active',resolvedSeats:true,whiteUid:'alice',blackUid:'bob',checkedIn:[],startsAt:Date.now()-100,fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',moves:[],turn:'w',whiteMs:1800000,blackMs:1800000,lastAt:Date.now(),tiebreak:false});
 assert.equal((await f.call('chess','moveChessPiece',{gameId:'test-game',from:'e2',to:'e5'})).status,400);
 assert.equal((await f.call('chess','moveChessPiece',{gameId:'test-game',from:'e2',to:'e4'}, {uid:'mallory'})).status,400);
 assert.equal((await f.call('chess','moveChessPiece',{gameId:'test-game',from:'e2',to:'e4'})).status,200);assert.equal(f.m.get('doc:chessGames/test-game').turn,'b');
});
test('competition API creates calendar and refuses out-of-season, missing works and non-owner review',async()=>{
 const f=await setup();await clock(Date.UTC(2027,0,5),async()=>{const state=await f.call('competition','state');assert.equal(state.seasons.length,6);assert.equal((await f.call('competition','enterCompetition',{competitionId:'2027-short',workId:'abc',accepted:true})).status,400);assert.equal((await f.call('competition','reviewCompetitionEntry',{entryId:'abc',approved:true})).status,400)});
});
test('competition verifies work ownership, blocks duplicate votes and advances through three stages',async()=>{
 const f=await setup(),oldFetch=global.fetch;global.fetch=async(url)=>new Response(JSON.stringify({fields:{authorId:{stringValue:'alice'},moderationStatus:{stringValue:'published'},ageRating:{stringValue:'general'},type:{stringValue:'short'},title:{stringValue:'story'},author:{stringValue:'Alice'},body:{stringValue:'original story text'}}}));
 try{await clock(Date.UTC(2027,6,5),async()=>{await f.call('competition','state');const r=await f.call('competition','enterCompetition',{competitionId:'2027-short',workId:'work1',accepted:true});assert.equal(r.status,200);assert.equal((await f.call('competition','reviewCompetitionEntry',{entryId:'2027-short_alice',approved:true},{uid:'owner',owner:true})).status,200)});
 await clock(Date.UTC(2027,10,21),async()=>{await f.call('competition','state');const p={competitionId:'2027-short',entryId:'2027-short_alice'};assert.equal((await f.call('competition','voteCompetition',p)).status,200);assert.equal((await f.call('competition','voteCompetition',p)).status,400)});
 await clock(Date.UTC(2028,0,27,12),async()=>{const s=await f.call('competition','state');assert.equal(s.honours.find(h=>h.id==='2027-short').winners[0].rank,1)});
 }finally{global.fetch=oldFetch}
});
test('conversation evidence remains private and has a per-member daily report cap',async()=>{
 const f=await setup();for(let n=0;n<5;n++)assert.equal((await f.call('reports','reserveEvidence')).status,200);assert.equal((await f.call('reports','reserveEvidence')).status,429);
 const saved=await f.call('reports','recordEvidence',{conversationId:'thread',messages:[{body:'evidence'}]});assert.ok(saved.result.reportId);assert.equal((await f.call('reports','readEvidence',{reportId:saved.result.reportId},{uid:'stranger'})).status,403);const owner=await f.call('reports','readEvidence',{reportId:saved.result.reportId},{uid:'owner',owner:true});assert.equal(owner.result.messages[0].body,'evidence');
});
test('work validation batches 100 candidates into four bounded invocations',async()=>{
 const {createWorkReader,verifyWorkBatch}=await import('../worker/community-storage.mjs');const calls=[];
 const reader=createWorkReader({COMMUNITY:{idFromName:n=>n,get:()=>({fetch:async(url,options)=>{const d=JSON.parse(options.body);calls.push(d.paths.length);return new Response(JSON.stringify({works:Object.fromEntries(d.paths.map(p=>[p,{moderationStatus:'published'}]))}))}})}},'token');
 const all=await Promise.all(Array.from({length:100},(_,i)=>reader({path:'stories/work'+i})));assert.equal(all.length,100);assert.deepEqual(calls,[30,30,30,10]);
 await assert.rejects(verifyWorkBatch({},'',Array.from({length:31},(_,i)=>'stories/a'+i)));
});
