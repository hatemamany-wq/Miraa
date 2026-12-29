const {test}=require('node:test');
const assert=require('node:assert/strict');
const create=async()=>{
 const {CommunityEngine}=await import('../worker/community-engine.mjs');
 const map=new Map(), s={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v)),list:async({prefix='',limit=100,startAfter=''})=>new Map([...map].filter(([k])=>k.startsWith(prefix)&&k>startAfter).sort(([a],[b])=>a.localeCompare(b)).slice(0,limit)),transaction:async fn=>fn(s)};
 const engine=new CommunityEngine({storage:s},{});
 return {map,call:async(action,payload={},actor={uid:'reporter'})=>{const r=await engine.fetch(new Request('https://internal',{method:'POST',body:JSON.stringify({scope:'reports',action,payload,actor})}));return {status:r.status,...await r.json()}}};
};
test('reports are listed and read only by owner; new large report chunks round trip',async()=>{
 const {call,map}=await create(),owner={uid:'admin',owner:true};
 const messages=Array.from({length:70},(_,i)=>({fields:{body:{stringValue:'ن'.repeat(2000)+i},senderId:{stringValue:'reporter'}}}));
 const first=await call('recordEvidence',{conversationId:'thread',reason:'reason',messages,conversation:{fields:{}}});
 assert.equal(first.status,200);const id=first.result.reportId;assert.ok(map.get('evidence:'+id).chunkCount>1);
 assert.equal((await call('listEvidence')).status,403);assert.equal((await call('readEvidence',{reportId:id})).status,403);
 const list=await call('listEvidence',{},owner);assert.equal(list.result.entries[0].reportId,id);assert.equal(list.result.entries[0].messageCount,70);assert.equal(list.result.entries[0].messages,undefined);
 const restored=await call('readEvidence',{reportId:id},owner);assert.deepEqual(restored.result.messages,messages);
});
test('legacy evidence remains available and reads paginate',async()=>{
 const {call,map}=await create(),owner={uid:'admin',owner:true};
 for(let i=0;i<7;i++)map.set('evidence:old'+i,{conversationId:'old',reason:'legacy',reporterId:'x',capturedAt:1,messages:[{body:'saved'}]});
 const first=await call('listEvidence',{},owner);assert.equal(first.result.entries.length,5);
 const second=await call('listEvidence',{cursor:first.result.nextCursor},owner);assert.equal(second.result.entries.length,2);
 assert.equal(second.result.nextCursor,null);assert.equal((await call('readEvidence',{reportId:'old0'},owner)).result.messages[0].body,'saved');
});

