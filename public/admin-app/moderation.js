import {mountThemes} from './themes.js';
import {communityRequest} from '../community-gateway.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,getDocs,collection,query,orderBy,documentId,limit,startAfter,updateDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {bunnyEmbed} from '../feed-order.js';
const app=initializeApp(window.MIRAA_FIREBASE_CONFIG),auth=getAuth(app),db=getFirestore(app),$=s=>document.querySelector(s),kinds=['stories','chapters','videos','audios','comments','listings'];
let allowed=false,rows=[],cursor=null,selected=null,busy=false,epoch=0,reportCursor=null,ownerAccess=false,privateCursor=null,privateEpoch=0,privateBusy=false;
const labels={pending:'بانتظار المراجعة',published:'منشور',hidden:'مخفي',hold:'موقوف للمراجعة'};
function status(t){$('#status').textContent=t;}
function element(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
function mediaUrl(url){try{const u=new URL(url);return u.protocol==='https:'?u.href:null;}catch{return null;}}
async function load(more=false){if(!allowed||busy)return;busy=true;const run=epoch,kind=$('#kind').value;try{const constraints=[orderBy(documentId()),limit(50)];if(more&&cursor)constraints.push(startAfter(cursor));const snap=await getDocs(query(collection(db,kind),...constraints));if(run!==epoch)return;rows=more?[...rows,...snap.docs.map(d=>({id:d.id,...d.data()}))]:snap.docs.map(d=>({id:d.id,...d.data()}));cursor=snap.docs.at(-1)||null;$('#more').hidden=snap.size<50;render();status('تم تحميل '+rows.length+' سجلًا من القسم.');}catch(e){status('تعذر التحميل: '+e.message);}finally{busy=false;}}
function render(){const list=$('#list');list.replaceChildren();const filter=$('#filter').value;for(const item of rows.filter(x=>filter==='all'||(x.moderationStatus||'pending')===filter)){const card=element('article');card.append(element('h3',item.title||item.body?.slice(0,80)||item.id),element('p',(item.author||item.authorId||'')+' — '+(labels[item.moderationStatus]||item.moderationStatus||'بانتظار المراجعة')+(item.type==='children'?' — قصة أطفال':'')));const b=element('button','فتح ومراجعة');b.onclick=()=>inspect($('#kind').value,item);card.append(b);list.append(card);}if(!list.children.length)list.append(element('p','لا توجد أعمال بهذه الحالة ضمن السجلات المحملة.'));}
function inspect(kind,item){selected={kind,id:item.id};$('#review').hidden=false;$('#title').textContent=item.title||item.id;$('#by').textContent=(item.author||item.authorId||'')+' — '+kind+'/'+item.id;$('#note').value='';$('#safe').checked=false;const preview=$('#preview');preview.replaceChildren();if(item.cover){const url=mediaUrl(item.cover);if(url){const img=element('img');img.src=url;img.alt='غلاف العمل';preview.append(img);}}if(item.body||item.description)preview.append(element('pre',item.body||item.description));const url=mediaUrl(item.url);if(url){const embed=bunnyEmbed(url);if(embed){const frame=element('iframe');frame.src=embed;frame.title=item.title||'معاينة الفيديو';frame.allow='fullscreen; picture-in-picture';frame.allowFullscreen=true;preview.append(frame);}else if(kind==='audios'||kind==='videos'){const player=element(kind==='audios'?'audio':'video');player.src=url;player.controls=true;player.preload='metadata';preview.append(player);}const link=element('a','فتح الوسائط');link.href=url;link.target='_blank';link.rel='noopener noreferrer';preview.append(link);}$('#review').scrollIntoView({behavior:'smooth'});}
async function decide(decision){if(!allowed||!selected||busy)return;const note=$('#note').value.trim();if(!note)return status('اكتب سبب القرار.');if(decision==='published'&&!$('#safe').checked)return status('راجع العمل وأكد مناسبته للجميع قبل اعتماده.');busy=true;document.querySelectorAll('[data-decision]').forEach(b=>b.disabled=true);const target={...selected};try{await updateDoc(doc(db,target.kind,target.id),{moderationStatus:decision,ageRating:'general',reviewedAt:serverTimestamp(),reviewerId:auth.currentUser.uid,reviewNote:note});const row=rows.find(x=>x.id===target.id&&$('#kind').value===target.kind);if(row)row.moderationStatus=decision;$('#review').hidden=true;selected=null;render();status('تم حفظ القرار: '+labels[decision]);}catch(e){status('لم يُحفظ القرار: '+e.message);}finally{busy=false;document.querySelectorAll('[data-decision]').forEach(b=>b.disabled=false);}}
async function reports(more=false){if(!allowed)return;const run=epoch;try{const constraints=[orderBy(documentId()),limit(50)];if(more&&reportCursor)constraints.push(startAfter(reportCursor));const snap=await getDocs(query(collection(db,'launchReports'),...constraints));if(run!==epoch)return;const list=$('#reports');if(!more)list.replaceChildren();for(const d of snap.docs){const r=d.data(),card=element('article');card.append(element('p',r.reason),element('p',r.kind+'/'+r.target));if(kinds.includes(r.kind)&&typeof r.target==='string'&&!r.target.includes('/')){const b=element('button','فتح العمل المبلّغ عنه');b.onclick=async()=>{try{const work=await getDoc(doc(db,r.kind,r.target));if(work.exists())inspect(r.kind,{id:work.id,...work.data()});else status('العمل غير موجود.');}catch(e){status(e.message);}};card.append(b);}list.append(card);}if(!list.children.length)list.append(element('p','لا توجد بلاغات.'));reportCursor=snap.docs.at(-1)||null;$('#reportsMore').hidden=snap.size<50;}catch(e){status('تعذر تحميل البلاغات: '+e.message);}}

const reportDate=t=>{const d=new Date(t);return t&&!Number.isNaN(d.getTime())?d.toLocaleString('ar',{timeZone:'Africa/Tripoli'}):'غير متاح';};
function clearPrivateReports(){privateEpoch++;privateCursor=null;privateBusy=false;$('#privateReports').replaceChildren();$('#privateReportsStatus').textContent='';$('#privateReportsMore').hidden=true;$('#evidenceBody').replaceChildren();$('#evidencePanel').hidden=true;}
async function privateReports(more=false){
 if(!allowed||!ownerAccess||privateBusy)return;
 if(!more)clearPrivateReports();
 privateBusy=true;const run=privateEpoch;
 try{
  const result=await communityRequest('listConversationReports',{cursor:more?privateCursor:null},auth.currentUser);
  if(run!==privateEpoch||!ownerAccess)return;
  const list=$('#privateReports');const entries=Array.isArray(result?.entries)?result.entries:[];
  for(const r of entries){
   const card=element('article');card.append(element('p',r.reason||'بلا سبب مسجل'),element('p','المبلّغ: '+(r.reporterId||'غير متاح')),element('p','وقت الحفظ: '+reportDate(r.capturedAt)+' — الرسائل: '+(r.messageCount??0)));
   const b=element('button','عرض دليل المحادثة');b.onclick=()=>openEvidence(r.reportId,b);card.append(b);list.append(card);
  }
  if(!list.children.length)list.append(element('p','لا توجد بلاغات محادثات.'));
  privateCursor=result?.nextCursor||null;$('#privateReportsMore').hidden=!privateCursor;$('#privateReportsStatus').textContent='';
 }catch(e){if(run===privateEpoch)$('#privateReportsStatus').textContent='تعذر تحميل بلاغات المحادثات: '+e.message;}
 finally{if(run===privateEpoch)privateBusy=false;}
}
function messageFields(doc){const f=doc?.fields||{};return {sender:f.senderId?.stringValue||doc?.senderId||'',body:f.body?.stringValue??doc?.body??'',time:f.createdAt?.timestampValue||doc?.createdAt||null};}
async function openEvidence(reportId,button){
 if(!allowed||!ownerAccess)return;const run=privateEpoch;button.disabled=true;
 try{
  const r=await communityRequest('readConversationEvidence',{reportId},auth.currentUser);
  if(run!==privateEpoch||!ownerAccess)return;
  if(!r)throw Error('لم يُعثر على الدليل');
  const dest=$('#evidenceBody');dest.replaceChildren();
  const cf=r.conversation?.fields||{},initial=messageFields({fields:cf});
  const members=(cf.members?.arrayValue?.values||[]).map(x=>x.stringValue).filter(Boolean);
  dest.append(element('p','المحادثة: '+(r.conversationId||'')),element('p','الأطراف: '+members.join(' — ')),element('p','المبلّغ: '+(r.reporterId||'')),element('p','السبب: '+(r.reason||'')),element('p','حفظت: '+reportDate(r.capturedAt)));
  const all=(r.messages||[]).map(messageFields).sort((a,b)=>(new Date(a.time).getTime()||0)-(new Date(b.time).getTime()||0));if(initial.body)all.unshift(initial);
  for(const m of all){const card=element('article');card.append(element('p',(m.sender||'عضو')+' — '+reportDate(m.time)),element('pre',m.body));dest.append(card);}
  $('#evidencePanel').hidden=false;$('#evidencePanel').scrollIntoView({behavior:'smooth'});
 }catch(e){if(run===privateEpoch)$('#privateReportsStatus').textContent='تعذر عرض الدليل: '+e.message;}
 finally{button.disabled=false;}
}
$('#privateReportsRefresh').onclick=()=>privateReports();
$('#privateReportsMore').onclick=()=>privateReports(true);
$('#closeEvidence').onclick=()=>{$('#evidenceBody').replaceChildren();$('#evidencePanel').hidden=true;};

$('#login').onsubmit=async e=>{e.preventDefault();try{await signInWithEmailAndPassword(auth,$('#email').value.trim(),$('#password').value);$('#password').value='';}catch(e){status('تعذر الدخول: '+e.message);}};
$('#logout').onclick=()=>signOut(auth);$('#refresh').onclick=()=>load();$('#more').onclick=()=>load(true);$('#kind').onchange=()=>{epoch++;rows=[];cursor=null;selected=null;$('#review').hidden=true;$('#list').replaceChildren();load();};$('#filter').onchange=render;$('#reportsRefresh').onclick=()=>reports();$('#reportsMore').onclick=()=>reports(true);document.querySelectorAll('[data-decision]').forEach(b=>b.onclick=()=>decide(b.dataset.decision));
onAuthStateChanged(auth,async user=>{const run=++epoch;allowed=false;ownerAccess=false;clearPrivateReports();$('#privateReportsPanel').hidden=true;mountThemes({db,auth,owner:false});rows=[];cursor=null;selected=null;$('#review').hidden=true;$('#list').replaceChildren();$('#reports').replaceChildren();$('#panel').hidden=true;$('#login').hidden=!!user;if(!user){status('ادخل بحساب الإدارة.');return;}try{const snap=await getDoc(doc(db,'admins',user.uid));if(run!==epoch)return;const role=snap.data();if(!snap.exists()||role.enabled!==true||!['owner','moderator'].includes(role.role)){status('الحساب ليست له صلاحية إدارة مفعلة.');$('#login').hidden=false;return;}allowed=true;ownerAccess=role.role==='owner';$('#privateReportsPanel').hidden=!ownerAccess;$('#panel').hidden=false;await mountThemes({db,auth,owner:role.role==='owner'});if(run!==epoch)return;status('مرحبًا بك في الإدارة.');await load();await reports();if(ownerAccess)await privateReports();}catch(e){status('تعذر التحقق من الصلاحية: '+e.message);$('#login').hidden=false;}});

