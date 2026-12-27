const {test}=require('node:test'),assert=require('node:assert/strict');
const guid='a758e8f7-a26e-4951-ad6b-cf2f54a527cf';
test('video export accepts only published library video derivatives, never arbitrary URLs or originals',async()=>{
 const {streamGuid,shareVideo}=await import('../worker/video-share.mjs');
 const env={FIREBASE_PROJECT_ID:'test',BUNNY_LIBRARY_ID:'853352'},calls=[];
 assert.equal(streamGuid(`https://player.mediadelivery.net/play/853352/${guid}`,'853352'),guid);
 for(const u of [`https://evil.example/play/853352/${guid}`,`https://player.mediadelivery.net/play/999/${guid}`,`http://player.mediadelivery.net/play/853352/${guid}`])assert.equal(streamGuid(u,'853352'),null);
 const request=()=>new Request('https://gateway/share/video',{method:'POST',body:JSON.stringify({id:'public-one'})});
 let published=true;
 const fake=async(url,options)=>{calls.push({url,options});if(url.includes('firestore.googleapis.com'))return Response.json({fields:{moderationStatus:{stringValue:published?'published':'hidden'},ageRating:{stringValue:'general'},url:{stringValue:`https://player.mediadelivery.net/play/853352/${guid}`}}});return new Response(new Uint8Array([0,0,0,24]),{headers:{'Content-Type':'video/mp4'}});};
 const result=await shareVideo(request(),env,'member-token',{'Access-Control-Allow-Origin':'https://app.example'},fake);
 assert.equal(result.status,200);assert.equal(result.headers.get('Content-Type'),'video/mp4');assert.equal((await result.arrayBuffer()).byteLength,4);
 assert.ok(calls[1].url.endsWith('/play_480p.mp4'));assert.equal(calls[1].options.headers.Referer,'https://hatemamany-wq.github.io/Miraa/');
 assert.equal(calls[1].options.redirect,'error');assert.equal(calls[1].options.headers.Authorization,undefined);
 published=false;calls.length=0;
 assert.equal((await shareVideo(request(),env,'member-token',{},fake)).status,404);assert.equal(calls.length,1);
});
test('video permalink targets the video and stays public when shared from a native origin',async()=>{
 global.window={};const {videoLink,linkedVideo}=await import('../video-share.js');
 assert.equal(new URL(videoLink('one','https://hatemamany-wq.github.io/Miraa/?old=1')).hash,'#video=one');
 assert.equal(linkedVideo('#video=one'),'one');assert.match(videoLink('one','capacitor://localhost'),/^https:/);
});
