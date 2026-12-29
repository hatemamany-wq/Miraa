const {test}=require('node:test'),assert=require('node:assert/strict');
test('story image sharing sends a PNG attachment, never a competing URL or text',async()=>{
 global.window={};
 const {sendCard,storyLink}=await import('../story-share.js');
 const file=new File(['test-image'],'miraa-story.png',{type:'image/png'});
 let sent;
 await sendCard(file,null,{canShare:data=>data.files[0]===file,share:async data=>{sent=data;}});
 assert.deepEqual(Object.keys(sent),['files']);assert.equal(sent.files[0],file);
 let native;
 await sendCard(file,async(f,options)=>{native={f,options};},{});
 assert.equal(native.f,file);assert.deepEqual(native.options,{});
 await assert.rejects(sendCard(file,null,{canShare:()=>false}),/IMAGE_SHARE_UNAVAILABLE/);
 const url=new URL(storyLink('story-one','https://hatemamany-wq.github.io/Miraa/?utm_source=old#old'));
 assert.equal(url.search,'');assert.equal(url.hash,'#story=story-one');
 assert.match(storyLink('story-one','capacitor://localhost'),/^https:\/\/hatemamany-wq\.github\.io\/Miraa\//);
});

test('native story sharing opens the system share sheet directly with a minimal browser fallback',()=>{
 const text=require('node:fs').readFileSync(require('node:path').join(__dirname,'../story-share.js'),'utf8');
 assert.match(text,/if\(native\)await send\(\)/);
 for(const old of ['save-image','share-link','retry-share','share-excerpt','share-preview'])assert.ok(!text.includes(old));
 assert.match(text,/story\.shareExcerpt/);
});
