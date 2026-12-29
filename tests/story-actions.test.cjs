const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
test('published story cards offer only open and share; reporting remains inside with no direct messaging',()=>{
 const storyCard=source.split('\n').find(x=>x.startsWith('function storyCard('));
 const memberTools=source.split('\n').find(x=>x.startsWith('function memberTools('));
 const context={safe:x=>String(x??''),ageLabel:()=>'',date:()=>'',logo:'logo.png',user:{uid:'reader'},btn:(label,action)=>'<button data-action="'+action+'">'+label+'</button>'};
 vm.createContext(context);vm.runInContext(storyCard+'\n'+memberTools,context);
 const work={id:'one',authorId:'writer',moderationStatus:'published',title:'قصة'};
 const card=context.storyCard(work);
 assert.deepEqual([...card.matchAll(/data-action="([^"]+)"/g)].map(x=>x[1]),['read:one','share:one']);
 const inside=context.memberTools('stories',work,false);
 assert.match(inside,/report:stories:one/);assert.match(inside,/block:writer/);assert.doesNotMatch(inside,/messageAuthor/);
 assert.match(source,/memberTools\('stories',s,false\)/);assert.match(source,/memberTools\('chapters',c,false\)/);
 assert.doesNotMatch(context.memberTools('audios',work,false),/messageAuthor/);
 assert.match(source,/memberTools\('audios',a,false\)/);
 assert.match(source,/audio-options/);
});
