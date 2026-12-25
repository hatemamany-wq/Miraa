const {chromium}=require('playwright');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fake=`
export function initializeApp(){return {}}
export function getAuth(){return {}}
export function getFirestore(){return {}}
export function getStorage(){return {}}
export function getFunctions(){return {}}
export function httpsCallable(){return async()=>({data:{}})}
export function onAuthStateChanged(a,cb){window.testAuth=cb;cb(null)}
export async function createUserWithEmailAndPassword(){return {user:{uid:'member',displayName:'عضو',email:'test@example.invalid'}}}
export async function signInWithEmailAndPassword(){return createUserWithEmailAndPassword()}
export async function signOut(){window.testAuth(null)}
export async function updateProfile(){}
export function collection(f,name){return {name}}
export function doc(f,name,id){return {name,id}}
export function query(c){return c}
export function orderBy(){}
export function where(){}
export function serverTimestamp(){return {seconds:1}}
export async function getDoc(){return {}}
export async function setDoc(){}
export async function updateDoc(){}
export async function deleteDoc(){}
export async function addDoc(c,d){window.writes.push({name:c.name,data:d});return {id:'new-id'}}
export function onSnapshot(q,cb){window.snaps[q.name]=cb;cb(q.id?(q.name==='memberProfiles'?{exists:()=>true,data:()=>({status:'active',memberType:'writer',termsVersion:'2026-11-08-v1'})}:{exists:()=>false}):{docs:[]});return ()=>{}}
export function ref(s,name){return {name}}
export async function getDownloadURL(){return 'https://example.invalid/media.mp4'}
export function uploadBytesResumable(r,f,m){window.uploads.push({name:r.name,type:m.contentType});return {snapshot:{ref:r},on(event,progress,error,done){setTimeout(()=>{progress({bytesTransferred:f.size,totalBytes:f.size});done()},100)}}}
`;
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html dir="rtl"><meta charset="utf-8"><button id="back">رجوع</button><nav id="tabs"></nav><main id="app"></main><script>window.MIRAA_FIREBASE_CONFIG={apiKey:"test"};window.snaps={};window.writes=[];window.uploads=[];</script><script type="module" src="/app.js"></script>');return;}
 const file=path.join(root,req.url.split('?')[0]);if(!file.startsWith(root)||!fs.existsSync(file)){res.statusCode=404;res.end();return;}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.dismiss());
 await page.route('https://www.gstatic.com/firebasejs/**',r=>r.fulfill({contentType:'text/javascript',body:fake}));
 await page.goto(`http://127.0.0.1:${server.address().port}`);
 await page.waitForSelector('[data-go="videos"]');
 await page.evaluate(()=>testAuth({uid:'member',displayName:'عضو'}));
 await page.click('[data-go="videos"]');await page.click('[data-action="uploadVideo"]');
 await page.fill('#mediaTitle','فيديو التجربة');
 await page.setInputFiles('#mediaFile',path.join(__dirname,'sample.mp4'));
 await page.evaluate(()=>snaps.stories({docs:[]}));
 assert.equal(await page.inputValue('#mediaTitle'),'فيديو التجربة');
 assert.equal(await page.$eval('#mediaFile',e=>e.files.length),1);
 await page.click('[data-action="publishVideo"]');
 await page.waitForFunction(()=>window.writes.some(w=>w.name==='videos'));
 await page.waitForSelector('[data-action="uploadVideo"]');
 assert.equal(await page.evaluate(()=>uploads.length),1);
 assert.equal(await page.evaluate(()=>uploads[0].type),'video/mp4');
 console.log('PASS: video metadata, upload, publish, return; file and title survive snapshots');
 await page.evaluate(()=>snaps.stories({docs:[{id:'a',data:()=>({type:'short',title:'أمل',body:'قصة للاختبار',createdAt:{seconds:1}})},{id:'b',data:()=>({type:'short',title:'بحر',body:'قصة ثانية',createdAt:{seconds:2}})}]}));
 await page.click('[data-go="stories"]');
 await page.selectOption('#storyOrder','oldest');
 assert.match(await page.locator('#storyResults b').first().innerText(),/أمل/);
 await page.fill('#storySearch','بحر');assert.equal(await page.locator('#storyResults b').count(),1);
 await page.click('[data-go="home"]');await page.click('[data-go="stories"]');
 assert.equal(await page.inputValue('#storyOrder'),'oldest');
 console.log('PASS: search and persistent sorting');
 await page.fill('#storySearch','');await page.click('[data-action="read:a"]');await page.click('[data-action="comments:story:a"]');
 await page.fill('#comment','تعليق ما زال تحت الكتابة');await page.evaluate(()=>snaps.comments({docs:[{id:'c',data:()=>({kind:'story',target:'a',author:'عضو آخر',body:'تعليق جديد'})}]}));
 assert.equal(await page.inputValue('#comment'),'تعليق ما زال تحت الكتابة');assert.match(await page.locator('#commentList').innerText(),/تعليق جديد/);
 await page.evaluate(()=>testAuth(null));assert.equal(await page.locator('#comment').count(),0);assert.equal(await page.locator('[data-action="postComment"]').count(),0);
 console.log('PASS: comments update without losing drafts; guests cannot compose');
 await page.evaluate(()=>testAuth({uid:'member',displayName:'عضو'}));
 await page.click('[data-go="stories"]');await page.click('[data-action="compose"]');
 await page.fill('#title','عمل بلا غلاف');await page.fill('#body','نص قصة طويلة بما يكفي لاختبار منع النشر بلا غلاف.');
 await page.click('[data-action="publishStory"]');assert.equal(await page.evaluate(()=>writes.filter(w=>w.name==='stories').length),0);
 console.log('PASS: cover required before publishing');
 await page.click('[data-go="videos"]');await page.click('[data-action="uploadVideo"]');await page.fill('#mediaTitle','ملف غير صالح');
 await page.setInputFiles('#mediaFile',{name:'broken.mov',mimeType:'video/quicktime',buffer:Buffer.from('not a video')});
 await page.click('[data-action="publishVideo"]');
 await page.waitForFunction(()=>document.querySelector('#uploadStatus')?.textContent.includes('لم يستطع'));
 assert.equal(await page.$eval('[data-action="publishVideo"]',e=>e.disabled),false);
 assert.equal(await page.evaluate(()=>writes.filter(w=>w.name==='videos').length),1);
 console.log('PASS: unreadable video fails visibly and unlocks retry');
 assert.deepEqual(errors,[]);console.log('PASS: no browser JavaScript errors');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
