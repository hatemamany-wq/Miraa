const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
test('incoming publishing creates without reading missing documents and verifies retries without duplicates',async()=>{
const source=fs.readFileSync(require('path').join(__dirname,'../app.js'),'utf8'),start=source.indexOf('async function publishIncomingVideo('),end=source.indexOf('\nfunction videos()',start);
let allowed=true,writes=0,reads=0,stored=null;
const ctx={mediaNeed:()=>allowed,incomingPlayer:()=>({provider:'test'}),user:{uid:'member',displayName:'Member'},fire:{},doc:(_,kind,id)=>({kind,id}),publicationFields:()=>({moderationStatus:'published',ageRating:'general'}),serverTimestamp:()=>42,setDoc:async(_,item)=>{writes++;if(stored)throw Error('update denied');stored=item;},getDoc:async()=>{reads++;return {exists:()=>!!stored,data:()=>stored}},data:{videos:[]},location:{},render:()=>{},encodeURIComponent};vm.createContext(ctx);vm.runInContext(source.slice(start,end)+';this.publish=publishIncomingVideo',ctx);
const item={url:'https://www.facebook.com/reel/123',operationId:'12345678-1234-1234-1234-123456789012'};
allowed=false;assert.equal((await ctx.publish(item)).needsAccount,true);assert.equal(writes,0);
allowed=true;assert.equal((await ctx.publish(item)).published,true);assert.equal(reads,0);assert.equal(ctx.data.videos.length,1);assert.equal(ctx.location.hash,'video='+item.operationId);
assert.equal((await ctx.publish(item)).published,true);assert.equal(reads,1);assert.equal(ctx.data.videos.length,1);
stored={...stored,moderationStatus:'hidden'};await assert.rejects(ctx.publish(item),/update denied/);
});
