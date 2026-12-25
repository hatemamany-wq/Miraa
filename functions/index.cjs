'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const {createHash}=require('node:crypto');
const {cents,readingIncrement,settle}=require('./domain.cjs');
const {install,allowed,TERMS_VERSION}=require('./community.cjs');
initializeApp();const db=getFirestore();
const options={region:'us-central1',maxInstances:5};
const timestamp=()=>FieldValue.serverTimestamp();
function uid(r){if(!r.auth)throw new HttpsError('unauthenticated','سجّل الدخول');return r.auth.uid;}
async function admin(r,permission='finance'){
 const id=uid(r);const [s,p]=await Promise.all([db.doc(`admins/${id}`).get(),db.doc(`memberProfiles/${id}`).get()]);
 const role=s.data()?.role||'owner';
 if(s.data()?.enabled!==true||p.data()?.status==='banned'||!allowed(role,permission))throw new HttpsError('permission-denied','صلاحية الموظف لا تسمح بهذا الإجراء');return id;
}
function text(v,n=250){if(typeof v!=='string'||!v.trim()||v.length>n)throw new HttpsError('invalid-argument','راجع البيانات المطلوبة');return v.trim();}
function key(v){v=text(v,128);if(!/^[A-Za-z0-9_-]+$/.test(v))throw new HttpsError('invalid-argument','المعرّف غير صالح');return v;}
function money(v){try{return cents(v);}catch(e){throw new HttpsError('invalid-argument',e.message);}}
function wrap(fn,extra={}){return onCall({...options,...extra},async r=>{try{return await fn(r);}catch(e){if(e instanceof HttpsError)throw e;console.error(e);throw new HttpsError('failed-precondition',e.message||'تعذر إكمال العملية');}});}
exports.listMembers=wrap(async r=>{
  const actor=await admin(r,'review'),staff=(await db.doc(`admins/${actor}`).get()).data(),showEmail=allowed(staff.role||'owner','finance');const page=await getAuth().listUsers(200,r.data?.pageToken||undefined);
  return {members:page.users.map(u=>({uid:u.uid,email:showEmail?(u.email||''):'',displayName:u.displayName||'عضو',disabled:u.disabled,createdAt:u.metadata.creationTime,lastSignIn:u.metadata.lastSignInTime||''})),nextPageToken:page.pageToken||null};
});
exports.fundReserve=wrap(async r=>{
  const actor=await admin(r),amountCents=money(r.data?.amountCents),note=text(r.data?.note),operationId=key(r.data?.operationId);
  const ledger=db.doc(`rewardLedger/fund_${operationId}`),reserve=db.doc('rewardFinance/reserve');
  await db.runTransaction(async tx=>{
    const [entry,balance]=await Promise.all([tx.get(ledger),tx.get(reserve)]);if(entry.exists)return;
    const next=(balance.data()?.balanceCents||0)+amountCents;if(!Number.isSafeInteger(next))throw Error('الرصيد أكبر من الحد المسموح');
    tx.set(reserve,{balanceCents:next,updatedAt:timestamp()});
    tx.create(ledger,{kind:'fund',amountCents,note,actor,createdAt:timestamp()});
  });return {ok:true};
});
exports.approveReward=wrap(async r=>{
 const actor=await admin(r),memberId=key(r.data?.memberId),cycle=key(r.data?.cycle),kind=text(r.data?.kind,20),amountCents=1000,note=text(r.data?.note,1500);
 if(!['reader','writer','influencer'].includes(kind))throw new HttpsError('invalid-argument','نوع المكافأة غير صالح');
 await getAuth().getUser(memberId);const {summarizeMembers,rewardCounters,POLICY_VERSION}=await import('./reward-metrics.mjs');
 const rewardId=createHash('sha256').update(JSON.stringify([memberId,kind,cycle])).digest('hex'),ref=db.doc(`rewards/${rewardId}`),values=s=>s.docs.map(d=>({id:d.id,...d.data()}));
 await db.runTransaction(async tx=>{
  const [profileDoc,previous,awards,stories,chapters,comments,activity]=await Promise.all([tx.get(db.doc(`memberProfiles/${memberId}`)),tx.get(ref),tx.get(db.collection('rewards').where('memberId','==',memberId)),...['stories','chapters','comments'].map(n=>tx.get(db.collection(n))),tx.get(db.doc(`activity/${memberId}`))]);
  const profile=profileDoc.data();if(profile?.status!=='active'||profile.termsVersion!==TERMS_VERSION||profile.memberType!==kind)throw Error('حالة العضو أو نوعه لا يسمح باعتماد المكافأة');if(previous.exists)throw Error('هذه الدورة مسجلة بالفعل');
  const allStories=values(stories),m=summarizeMembers([{uid:memberId,memberType:kind}],allStories,values(chapters),values(comments),[{id:memberId,...activity.data()}])[0],counters=rewardCounters(m,allStories,activity.data(),values(awards));
  if(!counters.candidates.some(c=>c.kind===kind&&c.cycle===cycle))throw Error('شروط المكافأة النهائية غير مكتملة أو تجاوزت حد العدادات الأربعة');
  tx.create(ref,{memberId,cycle,kind,amountCents,note,status:'approved',actor,policyVersion:POLICY_VERSION,createdAt:timestamp()});
 });return {rewardId};
});
exports.markRewardPaid=wrap(async r=>{await admin(r);throw Error('الصرف لرصيد العضو المجمع عند ١٠٠ دولار؛ استخدم تم التسليم من صفحة العضو');});
exports.payMemberBalance=wrap(async r=>{
 const actor=await admin(r),memberId=key(r.data?.memberId),reference=text(r.data?.reference),method=text(r.data?.method,80),operationId=key(r.data?.operationId),record=db.doc(`withdrawals/${operationId}`),reserve=db.doc('rewardFinance/reserve'),site=db.doc('siteSettings/public'),u=await getAuth().getUser(memberId);
 await db.runTransaction(async tx=>{
  const [prior,profile,awards,balance,settings]=await Promise.all([tx.get(record),tx.get(db.doc(`memberProfiles/${memberId}`)),tx.get(db.collection('rewards').where('memberId','==',memberId)),tx.get(reserve),tx.get(site)]);if(prior.exists){if(prior.data().memberId!==memberId)throw Error('مرجع العملية مستخدم لعضو آخر');return;}
  if(profile.data()?.status!=='active')throw Error('راجع حالة العضو قبل الصرف؛ مستحقاته محفوظة');const pending=awards.docs.filter(d=>d.data().status==='approved');if(pending.length>400)throw Error('عدد المكافآت يتطلب صرفًا على دفعات قبل استكمال هذه العملية');const amountCents=pending.reduce((n,d)=>n+d.data().amountCents,0);if(amountCents<10000)throw Error('لم يبلغ الرصيد المعتمد ١٠٠ دولار');const remaining=settle({status:'approved',amountCents},balance.data()?.balanceCents||0);
  for(const d of pending)tx.update(db.doc(`rewards/${d.id}`),{status:'paid',reference,method,paidBy:actor,paidAt:timestamp(),withdrawalId:operationId});
  tx.set(reserve,{balanceCents:remaining,updatedAt:timestamp()});tx.create(record,{memberId,amountCents,reference,method,actor,createdAt:timestamp()});tx.create(db.doc(`rewardLedger/paid_${operationId}`),{kind:'paid',memberId,amountCents,reference,method,actor,createdAt:timestamp()});tx.set(site,{...(settings.data()||{theme:'default'}),announcement:`تم صرف مكافأة للعضو ${u.displayName||'عضو مرآة'} — ${(amountCents/100).toFixed(2)} دولار`,updatedAt:timestamp()});
 });return {ok:true};
});
exports.cancelReward=wrap(async r=>{
  const actor=await admin(r),rewardId=key(r.data?.rewardId),note=text(r.data?.note,1500),ref=db.doc(`rewards/${rewardId}`);
  await db.runTransaction(async tx=>{
    const s=await tx.get(ref);if(s.data()?.status!=='approved')throw Error('يمكن إلغاء مكافأة معتمدة وغير مدفوعة فقط');
    tx.update(ref,{status:'cancelled',cancelNote:note,cancelledBy:actor,cancelledAt:timestamp()});
  });return {ok:true};
});

let rewardService;
const community=install({exports,wrap,db,getAuth,admin,uid,key,text,timestamp,HttpsError,afterReview:(kind,target)=>rewardService?.afterReview(kind,target)});
rewardService=require('./reward-service.cjs').installRewardService({exports,wrap,db,member:community.member,key,timestamp,HttpsError});
exports.recordReading=exports.recordActivity;

exports.deleteOwnAccount=onCall({...options,timeoutSeconds:540},async request=>{
 const {eraseAccount}=require('./delete-account.cjs');
 const {getStorage}=require('firebase-admin/storage');
 try{return await eraseAccount({request,db,auth:getAuth(),bucket:getStorage().bucket(),HttpsError});}
 catch(e){if(e instanceof HttpsError)throw e;console.error('Account deletion failed',e);throw new HttpsError('internal','لم يكتمل الحذف؛ أعد المحاولة. لا تظهر رسالة نجاح إلا بعد اكتماله.');}
});

require('./site.cjs').installSite({exports,wrap,db,admin,timestamp,member:community.member,key});
const competitionsService=require('./competitions.cjs').installCompetitions({exports,wrap,db,admin,member:community.member,key,text,timestamp,HttpsError,admin});
require('./messages.cjs').installMessages({exports,wrap,db,member:community.member,key,text,timestamp,HttpsError,admin});
const dailyGames=require('./games.cjs').installGames({exports,wrap,db,member:community.member,key,timestamp,getAuth,HttpsError});
const {onSchedule}=require('firebase-functions/v2/scheduler');
exports.archiveDailyHonours=onSchedule({schedule:'0 0 * * *',timeZone:'Africa/Tripoli',region:'us-central1',maxInstances:1},async event=>{const {tripoliDay}=require('./games.cjs'),scheduled=Date.parse(event?.scheduleTime||'');await dailyGames.archiveDay(tripoliDay((Number.isFinite(scheduled)?scheduled:Date.now())-86400000));});

exports.updateCompetitionCalendar=onSchedule({schedule:'every 5 minutes',timeZone:'Africa/Tripoli',region:'us-central1',maxInstances:1},()=>competitionsService.tickAll());

exports.syncMemberQualification=wrap(async r=>{await admin(r);const memberId=key(r.data?.memberId),profile=(await db.doc(`memberProfiles/${memberId}`).get()).data();if(profile?.status!=='active')throw Error('الحساب غير نشط');return {qualification:await rewardService.sync(memberId,profile,true)};});
const chessService=require('./chess-tournament.cjs').installChess({exports,wrap,db,admin,member:community.member,key,timestamp,getAuth,HttpsError});
exports.updateChessTournament=onSchedule({schedule:'* * * * *',timeZone:'Africa/Tripoli',region:'us-central1',maxInstances:1},()=>chessService.tickAll());
