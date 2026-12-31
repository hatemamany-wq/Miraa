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
