import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,getDoc,getDocs,collection,query,orderBy,limit} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {getFunctions,httpsCallable} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js';
import {summarizeMembers,defaultPolicy,rewardCounters} from './reward-metrics.mjs';
const $=s=>document.querySelector(s),escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=c=>new Intl.NumberFormat('ar',{style:'currency',currency:'USD'}).format((c||0)/100);
const when=v=>v?.seconds?new Date(v.seconds*1000).toLocaleString('ar'):v?new Date(v).toLocaleString('ar'):'غير مسجل';
let auth,db,functions,allowed=false,members=[],nextPageToken=null,cache={},selected='',busy=false,authEpoch=0,staffRole='';
const can=permission=>({owner:['review','moderate','finance','staff','ban','suspend'],moderator:['review','moderate','suspend']}[staffRole]||[]).includes(permission);
const kinds=['stories','chapters','comments','audios','videos','listings'];
const kindLabel={conversation:'بلاغ محادثة',stories:'قصص',chapters:'فصول',comments:'تعليقات',audios:'صوتيات',videos:'فيديوهات',listings:'عروض'};
const button=(label,action)=>`<button class="btn alt" data-action="${action}">${label}</button>`;
function message(text){$('#status').textContent=text;}
function error(e){message(e.code==='permission-denied'?'الحساب غير مخوّل لفتح لوحة الإدارة.':`تعذر إكمال الطلب: ${e.message}. إن كانت هذه أول مرة، راجع خطوات تفعيل الإدارة ونشر الدوال.`);}
async function call(name,data={}){return (await httpsCallable(functions,name)(data)).data;}
function dollars(id){const s=$('#'+id).value.trim();if(!/^\d+(\.\d{1,2})?$/.test(s))throw Error('اكتب مبلغًا موجبًا بحد أقصى منزلتين عشريتين');const [a,b='']=s.split('.');const cents=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(cents)||cents<=0)throw Error('المبلغ غير صالح');return cents;}
function rows(){return summarizeMembers(members.map(m=>({...m,...(cache.memberProfiles||[]).find(p=>p.id===m.uid)})),cache.stories||[],cache.chapters||[],cache.comments||[],cache.activity||[],defaultPolicy).map(m=>({...m,counters:rewardCounters(m,cache.stories||[],cache.activity?.find(a=>a.id===m.uid),cache.rewards||[])}));}
function render(){
 const search=$('#search').value.trim().toLowerCase(),all=can('finance')?rows():members.map(m=>({...m,...(cache.memberProfiles||[]).find(p=>p.id===m.uid)}));
 const filtered=all.filter(m=>`${m.displayName} ${m.email||''} ${m.uid}`.toLowerCase().includes(search)&&(!can('finance')||!$('#near').checked||Math.max(m.readerProgress,m.writerProgress,m.influencerProgress)>=.8||m.counters.candidates.length));
 $('#memberTableHeader').innerHTML=can('finance')?'<th>العضو</th><th>التأهيل</th><th>الاستحقاق</th>':'<th>العضو</th><th>الحالة</th>';
 $('#members').innerHTML=filtered.map(m=>`<tr><td>${button(escape(m.displayName),`member:${escape(m.uid)}`)}</td>${can('finance')?`<td>${escape(m.memberType)} — ${(100*({writer:m.writerProgress,reader:m.readerProgress,influencer:m.influencerProgress}[m.memberType]||0)).toFixed(0)}٪</td><td>${m.counters.candidates.length} دورات مستوفية للمراجعة</td>`:`<td>${escape(m.status||'غير مفعّل')}</td>`}</tr>`).join('')||'<tr><td colspan="3">لا توجد نتائج.</td></tr>';
 $('#more').hidden=!nextPageToken;
 if(can('finance')){
  const reserve=cache.reserve?.balanceCents||0,pending=(cache.rewards||[]).filter(r=>r.status==='approved').reduce((n,r)=>n+r.amountCents,0);
  $('#totals').innerHTML=`<div class="card"><b>${money(reserve)}</b><p>الصندوق المسجل</p></div><div class="card"><b>${money(pending)}</b><p>مكافآت معتمدة</p></div><div class="card"><b>${money(reserve-pending)}</b><p>المتاح بعد المعتمد</p></div>`;
  $('#rewards').innerHTML=(cache.rewards||[]).map(r=>`<tr><td>${escape(members.find(m=>m.uid===r.memberId)?.displayName||r.memberId)}<br>${escape(r.kind)} / ${escape(r.cycle)}</td><td>${money(r.amountCents)}</td><td>${escape(({approved:'معتمدة',paid:'تم التسليم',cancelled:'ملغاة'})[r.status]||r.status)}</td><td>${r.status==='approved'?button('افتح رصيد العضو',`member:${r.memberId}`)+button('إلغاء مسبب',`cancel:${r.id}`):escape(r.reference||'')}<p>${escape(r.note)}</p></td></tr>`).join('');
  $('#ledger').innerHTML=(cache.ledger||[]).map(l=>`<tr><td>${when(l.createdAt)}</td><td>${l.kind==='fund'?'احتياطي':'صرف'}</td><td>${money(l.amountCents)}</td><td>${escape(l.note||l.reference||'')}</td></tr>`).join('');
 }
 renderModeration();if(selected)showMember(selected);
}
function showMember(uid){
 selected=uid;const m=(can('finance')?rows():members.map(m=>({...m,...(cache.memberProfiles||[]).find(p=>p.id===m.uid)}))).find(m=>m.uid===uid);if(!m)return;
 const common=`<h3>${escape(m.displayName)}</h3><p dir="ltr">${escape(uid)}</p><p>الحالة: ${escape(m.status||'غير مفعّل')}</p>${can('suspend')?button('إيقاف مؤقت مع السبب',`suspend:${uid}`):''}${can('ban')?button('حظر نهائي — للمالك',`ban:${uid}`):''}`;
 if(!can('finance')){$('#memberDetail').innerHTML=common;$('#approveReward').disabled=true;$('#memberCard').hidden=false;return;}
 const c=m.counters,balance=(cache.rewards||[]).filter(r=>r.memberId===uid&&r.status==='approved').reduce((n,r)=>n+r.amountCents,0);
 $('#memberDetail').innerHTML=common+`<p>نوع الحساب: ${escape(m.memberType)} — ${escape(m.email)}</p><h3>عدادات الكاتب</h3><p>${m.storyCount}/٢٠ قصة، ${m.writerComments}/١٠٠٠ عضو مختلف بتعليق مؤهل، ${m.writerReplies}/١٠٠٠ رد من الكاتب.</p>${c.writerQualifiedAt?c.writerSlots.map(w=>`<p>${escape(w.title)} — ${w.count}/٥٠٠ تعليق، ${w.replies}/٥٠٠ رد</p>`).join(''):''}<h3>عداد القارئ</h3><p>${(m.seconds/3600).toFixed(2)}/٩٠ ساعة، ${m.readerComments}/٢٠٠٠ تعليق.</p>${c.readerQualifiedAt?`<p>بعد التأهيل: ${c.readerHoursNext.toFixed(2)}/٣٠ ساعة جديدة و${c.readerNext}/٥٠٠ تعليق جديد للدورة.</p>`:''}<h3>عداد المؤثر</h3><p>${(m.watchSeconds/3600).toFixed(2)}/١٤٠ ساعة جمهور. بعد التأهيل كل ٧٠ ساعة جديدة مكافأة.</p><p>الرصيد المعتمد غير المصروف: ${money(balance)}</p>${balance>=10000?button('تم التسليم — تسجيل تحويل فعلي',`payMember:${uid}`):'<p class="muted">الصرف يبدأ عند ١٠٠ دولار.</p>'}${button('تحقق من تأهيل العضو','syncQualification:'+uid)}`;
 $('#memberId').value=uid;$('#rewardCandidate').innerHTML=c.candidates.map(c=>`<option value="${escape(c.kind+'|'+c.cycle)}">${escape(c.kind)} — ${escape(c.title||c.cycle)} — ١٠ دولارات</option>`).join('');$('#approveReward').disabled=!c.candidates.length;$('#memberCard').hidden=false;
}
async function load(append=false){
  const epoch=authEpoch;
  message('جارٍ تحميل الأعضاء والنشاط…');
  const page=await call('listMembers',append?{pageToken:nextPageToken}:{});
  if(epoch!==authEpoch)return;
  members=append?[...members,...page.members]:page.members;nextPageToken=page.nextPageToken;
  if(!append){
    const names=[...kinds,'memberProfiles',...(can('finance')?['activity','rewards']:[]),...(can('moderate')?['reports','contentReviews','moderationArchive']:[]),...(can('staff')?['admins']:[])];
    const docs=await Promise.all(names.map(n=>getDocs(collection(db,n))));
    if(epoch!==authEpoch)return;
    names.forEach((n,i)=>{cache[n]=docs[i].docs.map(d=>({id:d.id,...d.data()}));});
    if(can('staff')){const [seasons,entries]=await Promise.all([getDocs(collection(db,'competitions')),getDocs(collection(db,'competitionEntries'))]);const list=entries.docs.map(d=>({id:d.id,...d.data()}));$('#competitionList').innerHTML=seasons.docs.map(d=>{const c=d.data(),rows=list.filter(e=>e.competitionId===d.id);return `<section class="card"><h3>${escape(c.title)} — ${c.year}</h3><p>المختارون: ${rows.filter(e=>e.approved).length}/١٠٠</p>${rows.map(e=>`<p>${escape(e.title)} — ${escape(e.author)} ${button('عرض العمل',`inspect:${e.kind}~${e.workId}`)} ${button(e.approved?'إلغاء الاختيار':'اختيار ضمن المائة',`selectEntry:${e.id}~${e.approved?'no':'yes'}`)}</p>`).join('')}${button('مزامنة الجدول المعتمد',`advanceCompetition:${d.id}`)}</section>`;}).join('');const settings=(await getDoc(doc(db,'siteSettings','public'))).data()||{};$('#siteTheme').value=settings.theme||'default';$('#siteAnnouncement').value=settings.announcement||'';}
    if(can('finance')){const [reserve,ledger]=await Promise.all([getDoc(doc(db,'rewardFinance','reserve')),getDocs(query(collection(db,'rewardLedger'),orderBy('createdAt','desc'),limit(100)))]);
    if(epoch!==authEpoch)return;
    cache.reserve=reserve.data();cache.ledger=ledger.docs.map(d=>({id:d.id,...d.data()}));}
    if(can('staff')){const audit=await getDocs(query(collection(db,'moderationAudit'),orderBy('createdAt','desc'),limit(100)));cache.audit=audit.docs.map(d=>({id:d.id,...d.data()}));}
  }
  render();message('تم التحديث. البيانات مؤشرات للمراجعة، وليست وعدًا تلقائيًا بمكافأة.');
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');if(!b||busy)return;const [action,id]=b.dataset.action.split(':');
  busy=true;b.disabled=true;
  try{
    if(action==='login')await signInWithEmailAndPassword(auth,$('#email').value.trim(),$('#password').value);
    else if(action==='logout')await signOut(auth);
    else if(allowed){
      if(action==='createCompetition'){await call('createCompetition',{title:$('#competitionTitle').value,year:Number($('#competitionYear').value),category:$('#competitionCategory').value});await load();}
      if(action==='advanceCompetition'){await call('advanceCompetition',{competitionId:id});await load();}
      if(action==='selectEntry'){const [entryId,approved]=id.split('~');await call('reviewCompetitionEntry',{entryId,approved:approved==='yes'});await load();}
      if(action==='prepareChess'){await call('prepareChessTournament',{year:Number($('#competitionYear').value)});message('تم التحقق من تجهيز بطولة الشطرنج؛ يشترط اكتمال ١٢٨ لاعبًا وانتهاء التقديم');}
      if(action==='syncQualification'){await call('syncMemberQualification',{memberId:id});await load();}
      if(action==='suspend'){const reason=prompt('سبب الإيقاف المؤقت ومرجع المخالفة:');if(!reason?.trim())return;const hours=Number(prompt('مدة الإيقاف بالساعات، من ١ إلى ١٦٨:','24'));if(!Number.isInteger(hours))return;await call('suspendMember',{memberId:id,reason,hours});await load();}
      if(action==='privateEvidence'){const [reportId,index]=id.split('~');await showPrivateEvidence(reportId,Number(index||0));}
      if(action==='saveSite'){await call('saveSiteSettings',{theme:$('#siteTheme').value,announcement:$('#siteAnnouncement').value});message('تم حفظ المظهر وشريط الأخبار');}
      if(action==='inspect')await inspectContent(id);
      if(action==='review')await reviewSelected();
      if(action==='cleanup'){const [kind,target]=id.split('~');await call('cleanupHiddenMedia',{kind,target});message('تم تنظيف الوسائط المحجوبة');}
      if(action==='resolve'){const note=prompt('نتيجة مراجعة البلاغ والإجراء المتخذ:');if(note?.trim()){await call('resolveReport',{reportId:id,note});await load();}}
      if(action==='ban'){const reason=prompt('دوّن المخالفة المثبتة ومرجع البلاغ. الحظر نهائي:');if(reason?.trim()&&confirm('تأكيد الحظر النهائي وتعطيل الحساب؟')){await call('banMember',{memberId:id,reason});await load();}}
      if(action==='saveStaff'){const memberId=$('#staffUid').value.trim(),role=$('#staffRole').value,enabled=$('#staffEnabled').checked;if(!memberId)throw Error('أدخل UID حساب الموظف');if(confirm('تأكيد حفظ صلاحية الموظف؟')){await call('manageStaff',{memberId,role,enabled});await load();}}
      if(action==='refresh')await load();
      if(action==='more')await load(true);
      if(action==='member')showMember(id);
      if(action==='fund'){
        const amountCents=dollars('fundAmount'),note=$('#fundNote').value.trim();if(!note)throw Error('اكتب الشهر ومصدر الاحتياطي');
        if(!confirm(`تسجيل ${money(amountCents)} ضمن احتياطي المكافآت؟ هذا سجل محاسبي ولا ينقل أموالًا.`))return;
        // Preserve request ID on network failure so retries are idempotent.
        const fingerprint=JSON.stringify([auth.currentUser.uid,amountCents,note]);
        let op=JSON.parse(sessionStorage.getItem('miraa.reserveOperation')||'null');
        if(!op||op.fingerprint!==fingerprint){op={fingerprint,id:crypto.randomUUID()};sessionStorage.setItem('miraa.reserveOperation',JSON.stringify(op));}
        await call('fundReserve',{amountCents,note,operationId:op.id});sessionStorage.removeItem('miraa.reserveOperation');$('#fundAmount').value='';$('#fundNote').value='';await load();
      }
      if(action==='approve'){
        const [kind,cycle]=($('#rewardCandidate').value||'').split('|');const payload={memberId:$('#memberId').value.trim(),kind,cycle,note:$('#reviewNote').value.trim()};
        if(!payload.memberId||!payload.cycle||!payload.note)throw Error('اختر عضوًا واكتب دورة الاستحقاق وأدلة المراجعة');
        if(!confirm(`اعتماد ${money(defaultPolicy.rewardCents)} بعد مراجعة العضو والدورة؟`))return;
        await call('approveReward',payload);$('#reviewNote').value='';await load();
      }
      if(action==='payMember'){
        $('#payId').value=id;$('#payCard').hidden=false;$('#paymentReference').value='';$('#paymentMethod').value='';$('#payCard').scrollIntoView({behavior:'smooth'});
      }
      if(action==='cancel'){
        const note=prompt('سبب إلغاء المكافأة غير المدفوعة:');if(!note?.trim())return;
        await call('cancelReward',{rewardId:id,note});await load();
      }
      if(action==='confirmPay'){
        const memberId=$('#payId').value,reference=$('#paymentReference').value.trim(),method=$('#paymentMethod').value.trim();
        if(!reference||!method)throw Error('أدخل طريقة الدفع ومرجع التحويل المنفذ فعلًا');
        if(!confirm('هل نفّذت التحويل بالفعل؟ سيُخصم المبلغ مرة واحدة من الاحتياطي ولن يُرسل تحويل من التطبيق.'))return;
        const fingerprint=JSON.stringify([memberId,reference,method]);let op=JSON.parse(sessionStorage.getItem('miraa.payoutOperation')||'null');if(!op||op.fingerprint!==fingerprint){op={fingerprint,id:crypto.randomUUID()};sessionStorage.setItem('miraa.payoutOperation',JSON.stringify(op));}await call('payMemberBalance',{memberId,reference,method,operationId:op.id});sessionStorage.removeItem('miraa.payoutOperation');$('#payCard').hidden=true;await load();
      }
    }
  }catch(e){error(e);}finally{busy=false;b.disabled=b.id==='approveReward'?(!can('finance')||!rows().find(m=>m.uid===selected)?.counters.candidates.length):false;}
});
$('#search').addEventListener('input',render);$('#near').addEventListener('change',render);
if(!window.MIRAA_FIREBASE_CONFIG?.apiKey)message('يلزم إعداد Firebase أولًا.');
else{
  const app=initializeApp(window.MIRAA_FIREBASE_CONFIG);auth=getAuth(app);db=getFirestore(app);functions=getFunctions(app,'us-central1');
  onAuthStateChanged(auth,async user=>{
    const epoch=++authEpoch;
    allowed=false;staffRole='';members=[];cache={};selected='';$('#memberCard').hidden=true;$('#payCard').hidden=true;$('#private').hidden=true;$('#login').hidden=!!user;$('#logout').hidden=!user;
    $('#identity').textContent=user?user.email||user.uid:'';
    if(!user){message('سجّل الدخول بحساب الإدارة.');return;}
    try{const role=await getDoc(doc(db,'admins',user.uid));if(epoch!==authEpoch)return;if(role.data()?.enabled!==true){message('هذا الحساب ليس مديرًا. راجع ملف تفعيل الإدارة.');return;}staffRole=role.data().role||'owner';allowed=['owner','moderator'].includes(staffRole);if(!allowed){message('صلاحية الموظف غير معروفة');return;}$('#private').hidden=false;for(const el of document.querySelectorAll('[data-permission]'))el.hidden=!can(el.dataset.permission)||['reviewCard','payCard','privateEvidence'].includes(el.id);await load();}catch(e){if(epoch===authEpoch)error(e);}
  });
}

function renderModeration(){
 if(can('moderate')){
  const all=kinds.flatMap(kind=>(cache[kind]||[]).map(c=>({...c,kind}))),pending=all.filter(c=>c.moderationStatus!=='published'&&c.moderationStatus!=='hidden');
  $('#contentList').innerHTML=all.filter(c=>$('#contentFilter').value==='all'||($('#contentFilter').value==='pending'?c.moderationStatus!=='published'&&c.moderationStatus!=='hidden':c.moderationStatus==='published')).map(c=>`<tr><td>${kindLabel[c.kind]}</td><td>${escape(c.title||c.body?.slice(0,100)||'محتوى محجوب')}</td><td>${escape(c.author||c.authorId)}</td><td>${escape(c.moderationStatus||'قديم ينتظر المراجعة')}</td><td>${c.moderationStatus!=='hidden'?button('افتح وقيّم',`inspect:${c.kind}~${c.id}`):button('إعادة تنظيف الوسائط',`cleanup:${c.kind}~${c.id}`)}</td></tr>`).join('')||'<tr><td colspan="5">لا يوجد محتوى.</td></tr>';
  $('#queueCount').textContent=`${pending.length} عنصرًا ينتظر المراجعة`;
  $('#reports').innerHTML=(cache.reports||[]).map(r=>`<tr><td>${escape(kindLabel[r.kind]||r.kind)}<br>${escape(r.target)}</td><td>${escape(r.reason)}</td><td>${escape(r.status)}</td><td>${button('عرض المحتوى',`inspect:${r.kind}~${r.target}`)}${button('عرض العضو',`member:${r.authorId}`)}${r.status==='open'?button('إغلاق مع نتيجة',`resolve:${r.id}`):escape(r.note||'')}</td></tr>`).join('')||'<tr><td colspan="4">لا توجد بلاغات.</td></tr>';
 }
 if(can('staff')){
  $('#staffList').innerHTML=(cache.admins||[]).map(a=>`<p dir="ltr">${escape(a.id)} — ${escape(a.role||'owner')} — ${a.enabled?'نشط':'ملغى'}</p>`).join('');
  $('#audit').innerHTML=(cache.audit||[]).map(a=>`<tr><td>${when(a.createdAt)}</td><td>${escape(a.actor)}</td><td>${escape(a.action)}</td><td>${escape(a.target)}</td><td>${escape(a.note||a.role||'')}</td></tr>`).join('');
 }
}
async function showPrivateEvidence(reportId,index=0){const evidence=await call('readConversationReport',{reportId,index});$('#privateEvidence').hidden=false;$('#privateEvidenceText').textContent=`${evidence.reason}\n${evidence.members.join(' / ')}\n`+evidence.messages.map(m=>`${m.senderId} — ${when(m.createdAt)}\n${m.body}`).join('\n\n');$('#privateEvidenceNext').innerHTML=evidence.next===null?'':button('الصفحة التالية',`privateEvidence:${reportId}~${evidence.next}`);}
async function inspectContent(key){
 if(key.startsWith('conversation~')){await showPrivateEvidence(key.slice('conversation~'.length));return;}
 const [kind,id]=key.split('~'),item=(cache[kind]||[]).find(c=>c.id===id);if(!item){message('المحتوى غير موجود؛ راجع السجل أو حدّث البيانات');return;}
 const archive=(cache.moderationArchive||[]).find(a=>a.kind===kind&&a.target===id),c=archive?.content||item;
 $('#reviewTarget').value=key;$('#reviewPreview').textContent=`${c.title||''}\n${c.author||c.authorId||''}\n${c.body||c.description||''}`;
 $('#reviewMedia').replaceChildren();
 const url=c.url||c.cover;
 if(url&&/^https:\/\//.test(url)&&item.moderationStatus!=='hidden'){
  const media=document.createElement(kind==='videos'?'video':kind==='audios'?'audio':'img');media.src=url;media.controls=true;media.style.maxWidth='100%';$('#reviewMedia').append(media);
 }
 const last=(cache.contentReviews||[]).find(r=>r.kind===kind&&r.target===id);
 $('#reviewAge').value=c.ageRating||c.proposedAgeRating||'';$('#reviewSafety').checked=false;$('#reviewDecision').value='hold';$('#reviewNoteContent').value=last?.note||'';$('#reviewRating').value=String(last?.rating||3);$('#reviewCard').hidden=false;$('#reviewCard').scrollIntoView({behavior:'smooth'});
}
async function reviewSelected(){
 const [kind,target]=($('#reviewTarget').value||'').split('~'),decision=$('#reviewDecision').value,rating=Number($('#reviewRating').value),note=$('#reviewNoteContent').value.trim();
 if(!kind||!target||!note)throw Error('اختر المحتوى واكتب نتيجة المراجعة');
 if(!confirm(decision==='hide'?'حجب المحتوى وحفظ أدلته وتنظيف الوسائط؟':decision==='hold'?'حفظ التصنيف دون نشر؟':'اعتماد المحتوى وظهوره للجميع؟'))return;
 await call('reviewContent',{kind,target,decision,rating,note,ageRating:$('#reviewAge').value,safetyConfirmed:$('#reviewSafety').checked});$('#reviewCard').hidden=true;await load();
}
$('#contentFilter').addEventListener('change',renderModeration);
