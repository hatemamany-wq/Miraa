const fs=require('node:fs');const vm=require('node:vm');const assert=require('node:assert/strict');
const nodes=new Map(),handlers={};let renders=0,writes=0,resolveWrite,alerts=[];
function element(){return {value:'',files:[],innerHTML:'',disabled:false,classList:{toggle(){}},querySelector(){return null},querySelectorAll(){return []},setAttribute(){},removeAttribute(){}}}
const app=element();Object.defineProperty(app,'innerHTML',{get(){return this.html||''},set(x){this.html=x;renders++}});nodes.set('#app',app);nodes.set('#tabs',element());nodes.set('#back',element());
const source=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8').split('\n').filter(l=>!l.startsWith('import ')).join('\n');
const context=vm.createContext({window:{addEventListener(){},MIRAA_FIREBASE_CONFIG:{apiKey:'test'}},document:{querySelector:s=>nodes.get(s)||null,activeElement:null,addEventListener:(name,fn)=>handlers[name]=fn},localStorage:{getItem(){return null},setItem(){}},alert:s=>alerts.push(s),scrollTo(){},console,crypto:require('node:crypto').webcrypto,URL,Blob,setTimeout,clearTimeout,
 ageLabel:v=>v||'unrated',ageSelector:()=>'',startReadingTracker(){},linkedStory:()=>null,openStoryShare(){},summarizeMembers:()=>[],defaultPolicy:{},rewardCounters:()=>({}),TERMS_VERSION:'2026-11-08-v2-16plus',communityRules:()=>'',enrollmentForm:()=>'',
 initializeApp:()=>({}),getAuth:()=>({}),getFirestore:()=>({}),getStorage:()=>({}),onAuthStateChanged(){},onSnapshot(){},collection:(f,name)=>name,query:x=>x,orderBy(){},where(){},serverTimestamp:()=>({seconds:1}),
 mediaType:f=>f.type,validateFileSize:f=>{if(f.size<=0)throw Error('empty')},validateVideoDuration:d=>{if(!Number.isFinite(d)||d<5||d>180)throw Error('duration')},readVideoDuration:async()=>5,
 ref:(s,n)=>({name:n}),uploadBytesResumable:(r,f)=>({snapshot:{ref:r},on:(evt,progress,error,done)=>{progress({bytesTransferred:1,totalBytes:1});done()}}),getDownloadURL:async()=> 'https://example.invalid/test',addDoc:async()=>{writes++;await new Promise(r=>resolveWrite=r);return {id:'new'}}});
const run=s=>vm.runInContext(s,context);
(async()=>{
 run(source);run("user={uid:'test',displayName:'عضو'};profileReady=true;memberProfile={status:'active',termsVersion:TERMS_VERSION,memberType:'writer'};section='videos';page='uploadVideo'");
 nodes.set('#ageRating',{value:'general'});nodes.set('#mediaTitle',{value:'تجربة فيديو'});const file={size:100,type:'video/mp4',name:'sample.mp4'};nodes.set('#mediaFile',{files:[file]});
 let before=renders;run('autoRender()');assert.equal(renders,before);assert.equal(nodes.get('#mediaFile').files[0],file);
 console.log('PASS: background snapshots do not replace upload form');
 const button=element();button.dataset={action:'publishVideo'};const event={target:{closest:()=>button}};
 const first=handlers.click(event);await new Promise(r=>setImmediate(r));assert.equal(button.disabled,true);
 await handlers.click(event);assert.equal(writes,1);resolveWrite();await first;assert.equal(button.disabled,false);assert.equal(run('page'),'');
 console.log('PASS: video upload/publish, duplicate click lock, release and return navigation');
 run("data.stories=[{id:'a',type:'short',title:'أمل',createdAt:{seconds:1}},{id:'b',type:'short',title:'بحر',createdAt:{seconds:2}}];storyOrder='oldest';storySearch='';");assert.equal(run('sortedStories()[0].id'),'a');run("storySearch='بحر'");assert.equal(run('sortedStories().length'),1);assert.equal(run('sortedStories()[0].id'),'b');
 console.log('PASS: filtering and sort use actual story data');
 run("page='comments';arg='story:a';user=null");const html=run('detail()');assert.equal(html.includes('id="comment"'),false);assert.equal(html.includes('postComment'),false);
 run("user={uid:'test'}");assert.equal(run('detail()').includes('id="comment"'),true);
 nodes.set('#comment',{value:'تعليق تحت الكتابة'});nodes.set('#commentList',element());run("data.comments=[{kind:'story',target:'a',body:'تعليق جديد',author:'كاتب'}];autoRender()");assert.equal(nodes.get('#comment').value,'تعليق تحت الكتابة');assert.match(nodes.get('#commentList').innerHTML,/تعليق جديد/);
 console.log('PASS: guest restriction and live comments preserve drafts');
 run("page='compose'");nodes.set('#title',{value:'عنوان قصة'});nodes.set('#body',{value:'هذا النص مناسب للاختبار ولا بد أن يستمر دون نشر.'});nodes.set('#cover',{files:[]});const n=writes;await run('publishStory()');assert.equal(writes,n);assert.match(alerts.at(-1),/غلاف/);
 console.log('PASS: missing cover cannot publish');
 console.log('5 application regression checks passed (mock Firebase/DOM, no cloud writes).');
})().catch(e=>{console.error(e);process.exitCode=1});
