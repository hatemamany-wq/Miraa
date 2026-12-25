const test=require('node:test'),assert=require('node:assert/strict');
test('random feeds stay stable within a session and ignore author rank and date',async()=>{
 const {shuffledFeed}=await import('../feed-order.js'),items=Array.from({length:25},(_,i)=>({id:String(i),rank:i,createdAt:i}));
 const order=shuffledFeed(items,'session');assert.deepEqual(shuffledFeed([...items].reverse(),'session'),order);assert.deepEqual(shuffledFeed(items.map(x=>({...x,rank:-x.rank,createdAt:10000})), 'session').map(x=>x.id),order.map(x=>x.id));assert.notDeepEqual(shuffledFeed(items,'another').map(x=>x.id),order.map(x=>x.id));
});
test('Bunny player accepts only configured library GUID URLs, never attacker embeds',async()=>{
 const {bunnyEmbed}=await import('../feed-order.js');assert.match(bunnyEmbed('https://player.mediadelivery.net/play/853352/46024894-1e5d-41af-9ca3-58ec1eda8c56'),/autoplay=false&muted=false/);
 for(const value of ['javascript:alert(1)','https://evil.example/play/853352/test','https://player.mediadelivery.net/play/999/46024894-1e5d-41af-9ca3-58ec1eda8c56'])assert.equal(bunnyEmbed(value),'');
});
test('media worker rejects arbitrary content types and enforces actual byte limit',async()=>{
 const {boundedBody,acceptedType}=await import('../worker/index.mjs');assert.equal(acceptedType('images','text/html'),false);assert.equal(acceptedType('videos','video/mp4'),true);
 const stream=n=>new ReadableStream({start(c){c.enqueue(new Uint8Array(n));c.close();}});assert.equal((await boundedBody(stream(5),5)).length,5);await assert.rejects(boundedBody(stream(6),5));
});
test('upload budget caps five daily uploads per member and fifty globally',async()=>{
 const {UploadBudget}=await import('../worker/index.mjs');const values=new Map(),tx={get:async k=>values.get(k),put:async(k,v)=>values.set(k,v)},budget=new UploadBudget({storage:{transaction:f=>f(tx)}}),request=uid=>new Request('https://budget',{method:'POST',body:JSON.stringify({uid})});
 for(let i=0;i<5;i++)assert.equal((await budget.fetch(request('one'))).status,200);assert.equal((await budget.fetch(request('one'))).status,429);
 for(let i=0;i<45;i++)assert.equal((await budget.fetch(request('member-'+i))).status,200);assert.equal((await budget.fetch(request('last'))).status,429);
});
