const {test}=require('node:test');const assert=require('node:assert/strict');
test('ads at natural boundaries: four completed clips or four minutes, shared cooldown',async()=>{
 const {createAdPolicy}=await import('../ad-policy.js');let now=0;const p=createAdPolicy(()=>now);
 assert(!p.due('video'));for(let i=0;i<3;i++)p.complete();assert(!p.due('video'));p.complete();assert(p.due('video'));p.displayed();assert(!p.due('story'));now=60000;assert(p.due('story'));assert(!p.due('video'));
 for(let i=0;i<=240;i++)p.progress('one',i);assert(p.due('video'));p.displayed();assert.deepEqual(p.snapshot(),{videos:0,seconds:0});
});
test('seeking and changing videos do not create fake four-minute watching time',async()=>{
 const {createAdPolicy}=await import('../ad-policy.js');const p=createAdPolicy();p.progress('a',0);p.progress('a',180);p.progress('a',0);p.progress('b',200);assert.equal(p.snapshot().seconds,0);
});

test('Android ad bridge is initialized exactly once per application startup',()=>{
 const {readFileSync}=require('node:fs');
 const source=readFileSync(require('node:path').join(__dirname,'../scripts/mobile-entry.js'),'utf8');
 assert.equal((source.match(/startNativeAds\(registerPlugin\('MiraaAds'\)\)/g)||[]).length,1);
});
