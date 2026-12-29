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

test('audio library preloads metadata for first item only; retry controls stay hidden until a media error',()=>{
 const rows=[{id:'a',title:'الأول',url:'https://example.invalid/a.mp3',authorId:'writer'},{id:'b',title:'الثاني',url:'https://example.invalid/b.mp3',authorId:'writer'}];
 const context=vm.createContext({data:{audios:rows},audioFilter:'story',audioTypes:[['story','القصص الصوتية']],user:{uid:'reader'},safe:String,empty:String,btn:(label,action)=>'<button data-action="'+action+'">'+label+'</button>',memberTools:()=>''});
 vm.runInContext(source.split('\n').find(x=>x.startsWith('function audio(')),context);
 const html=context.audio();
 assert.deepEqual([...html.matchAll(/preload="([^"]+)"/g)].map(x=>x[1]),['metadata','none']);
 assert.equal((html.match(/data-audio-error hidden/g)||[]).length,2);
 assert.equal((html.match(/data-action="retryAudio"/g)||[]).length,2);
 const status={hidden:true},media={matches:()=>true,parentElement:{querySelector:()=>status}};
 vm.runInContext(source.match(/function audioPlaybackStatus\(event\)\{[\s\S]*?\n\}/)[0],context);
 context.audioPlaybackStatus({target:media,type:'error'});assert.equal(status.hidden,false);
 context.audioPlaybackStatus({target:media,type:'canplay'});assert.equal(status.hidden,true);
 assert.doesNotMatch(source,/الصق كود العضو هنا أو استخدم زر مراسلة/);
 assert.doesNotMatch(source,/مساحة إعلان<\/div>/);
});
