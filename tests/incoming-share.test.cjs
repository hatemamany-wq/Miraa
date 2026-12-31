const {test}=require('node:test'),assert=require('node:assert/strict');
test('incoming links survive URL encoding with query, fragment and surrounding Arabic text',async()=>{
 const {sharedUrl,incomingFromLocation}=await import('../incoming-share.js');
 const link='https://www.facebook.com/reel/123/?a=1&b=two#part';
 for(const field of ['url','text','share'])for(const separator of ['?','#']){const result=incomingFromLocation('https://hatemamany-wq.github.io/Miraa/'+separator+field+'='+encodeURIComponent('شاهد الفيديو '+link)+'&title='+encodeURIComponent('عنوان العمل'));assert.equal(result.url,link);assert.equal(result.title,'عنوان العمل');}
 assert.equal(sharedUrl('شاهد https://example.com/video.mp4،'),'https://example.com/video.mp4');
});
test('incoming share rejects executable URLs, credentials, malformed data and excessive payloads',async()=>{
 const {sharedUrl,incomingFromLocation}=await import('../incoming-share.js');
 for(const value of ['javascript:alert(1)','file:///tmp/video.mp4','data:text/html,test','https://user:pass@example.com/','https://','x'.repeat(12001)])assert.equal(sharedUrl(value),null);
 assert.equal(incomingFromLocation('not a url'),null);assert.equal(incomingFromLocation('https://example.com/#video=123'),null);
});

test('received video links use official embedded players without downloading files',async()=>{
 const {incomingPlayer}=await import('../incoming-share.js');
 const facebook='https://www.facebook.com/share/r/AbC123/?mibextid=test';
 const fb=incomingPlayer(facebook);assert.equal(fb.type,'iframe');const u=new URL(fb.src);assert.equal(u.origin,'https://www.facebook.com');assert.equal(u.pathname,'/plugins/video.php');assert.equal(u.searchParams.get('href'),facebook);
 const id='Abcdef123_-';assert.match(incomingPlayer('https://youtu.be/'+id).src,new RegExp('/embed/'+id));assert.match(incomingPlayer('https://www.youtube.com/shorts/'+id).src,/youtube.com\/embed\//);
 assert.match(incomingPlayer('https://www.tiktok.com/@author/video/1234567890123456789').src,/tiktok.com\/player\/v1\/1234567890123456789/);
 assert.equal(incomingPlayer('https://example.com/video.mp4').type,'video');
 for(const value of ['https://facebook.com.attacker.test/reel/123','javascript:alert(1)','https://example.com/page','https://vm.tiktok.com/short/','https://www.youtube.com/watch?v=invalid','http://example.com/video.mp4'])assert.equal(incomingPlayer(value),null);
});
