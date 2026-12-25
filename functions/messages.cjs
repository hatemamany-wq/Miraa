'use strict';
const {createHash}=require('node:crypto');
function threadId(a,b){return createHash('sha256').update(JSON.stringify([a,b].sort())).digest('hex');}
function installMessages({exports,wrap,db,member,key,text,timestamp,HttpsError,admin}){
 const fail=m=>{throw new HttpsError('failed-precondition',m);};
 exports.setMessagePreferences=wrap(async r=>{
  const {id}=await member(r);if(typeof r.data?.receive!=='boolean')fail('اختر إعداد المراسلة');
  await db.doc(`messagePreferences/${id}`).set({receive:r.data.receive,updatedAt:timestamp()});return {ok:true};
 });
 exports.reportConversation=wrap(async r=>{
  const {id}=await member(r),conversationId=key(r.data?.conversationId),reason=text(r.data?.reason,1500),operationId=key(r.data?.operationId),reportId=createHash('sha256').update(JSON.stringify([id,conversationId,operationId])).digest('hex'),ref=db.doc(`conversations/${conversationId}`),manifest=db.doc(`privateReports/${reportId}`);
  let already=false,cutoff;
  await db.runTransaction(async tx=>{const c=(await tx.get(ref)).data(),old=(await tx.get(manifest)).data();if(!c?.members?.includes(id))fail('هذه المحادثة ليست لك');if(old?.status==='complete'){already=true;return;}cutoff=old?.cutoff||Date.now();tx.set(manifest,{reporterId:id,conversationId,reason,cutoff,status:'capturing',members:c.members});tx.update(ref,{reportCaptureUntil:Date.now()+600000});});
  if(already)return {reportId};
  let last=null,index=0,count=0;
  for(;;){let q=db.collection(`conversations/${conversationId}/messages`).where('createdAt','<=',new Date(cutoff)).orderBy('createdAt').limit(100);if(last)q=q.startAfter(last);const page=await q.get();if(!page.docs.length)break;
   const messages=page.docs.map(d=>({id:d.id,...d.data()}));await db.doc(`privateReportEvidence/${reportId}/chunks/${index}`).set({index,messages});count+=messages.length;index++;last=page.docs.at(-1);if(page.docs.length<100)break;
  }
  await db.runTransaction(async tx=>{const m=(await tx.get(manifest)).data(),c=(await tx.get(ref)).data();tx.set(manifest,{...m,status:'complete',count,chunks:index,capturedAt:timestamp()});tx.set(db.doc(`reports/${reportId}`),{reporterId:id,kind:'conversation',target:reportId,authorId:c.members.find(x=>x!==id),reason,status:'open',createdAt:timestamp()});tx.update(ref,{reportCaptureUntil:0});});return {reportId};
 },{timeoutSeconds:540});
 exports.readConversationReport=wrap(async r=>{
  await admin(r,'moderate');const reportId=key(r.data?.reportId),index=Number(r.data?.index||0);if(!Number.isInteger(index)||index<0)fail('صفحة غير صالحة');const m=(await db.doc(`privateReports/${reportId}`).get()).data();if(m?.status!=='complete')fail('لم يكتمل حفظ البلاغ');const chunk=(await db.doc(`privateReportEvidence/${reportId}/chunks/${index}`).get()).data();return {reason:m.reason,members:m.members,count:m.count,messages:chunk?.messages||[],next:index+1<m.chunks?index+1:null};
 });
 exports.requestConversation=wrap(async r=>{
  const {id}=await member(r),to=key(r.data?.to),body=text(r.data?.body,1500),operationId=key(r.data?.operationId);
  if(to===id)fail('اختر عضوًا آخر');
  const thread=db.doc(`conversations/${threadId(id,to)}`);
  await db.runTransaction(async tx=>{
   const [target,blockedBy,blockedTo,current,me,recipient,preferences]=await Promise.all([tx.get(db.doc(`memberProfiles/${to}`)),tx.get(db.doc(`users/${to}/blocks/${id}`)),tx.get(db.doc(`users/${id}/blocks/${to}`)),tx.get(thread),tx.get(db.doc(`users/${id}`)),tx.get(db.doc(`users/${to}`)),tx.get(db.doc(`messagePreferences/${to}`))]);
   if(target.data()?.status!=='active'||preferences.data()?.receive===false||blockedBy.exists||blockedTo.exists)fail('المراسلة غير متاحة مع هذا العضو');
   if(current.exists)fail('المحادثة موجودة بالفعل؛ افتحها من الرسائل');
   tx.create(thread,{members:[id,to],requesterId:id,recipientId:to,status:'pending',names:{[id]:me.data()?.displayName||'عضو مرآة',[to]:recipient.data()?.displayName||'عضو مرآة'},createdAt:timestamp(),updatedAt:timestamp()});
   tx.create(db.doc(`conversations/${threadId(id,to)}/messages/${operationId}`),{senderId:id,body,createdAt:timestamp()});
  });return {threadId:threadId(id,to)};
 });
 exports.answerConversation=wrap(async r=>{
  const {id}=await member(r),conversationId=key(r.data?.conversationId),accept=r.data?.accept===true,ref=db.doc(`conversations/${conversationId}`);
  await db.runTransaction(async tx=>{const c=(await tx.get(ref)).data();if(!c||c.recipientId!==id||c.status!=='pending')fail('لا يوجد طلب وارد قابل للرد');tx.update(ref,{status:accept?'accepted':'declined',updatedAt:timestamp()});});return {ok:true};
 });
 exports.sendPrivateMessage=wrap(async r=>{
  const {id}=await member(r),conversationId=key(r.data?.conversationId),body=text(r.data?.body,3000),operationId=key(r.data?.operationId),ref=db.doc(`conversations/${conversationId}`),message=db.doc(`conversations/${conversationId}/messages/${operationId}`);
  await db.runTransaction(async tx=>{
   const c=(await tx.get(ref)).data();if(!c?.members?.includes(id)||c.status!=='accepted')fail('يجب قبول طلب المحادثة أولًا');
   const other=c.members.find(x=>x!==id);
   const [a,b,recipient,previous,preferences]=await Promise.all([tx.get(db.doc(`users/${other}/blocks/${id}`)),tx.get(db.doc(`users/${id}/blocks/${other}`)),tx.get(db.doc(`memberProfiles/${other}`)),tx.get(message),tx.get(db.doc(`messagePreferences/${other}`))]);
   if(preferences.data()?.receive===false||a.exists||b.exists||recipient.data()?.status!=='active')fail('المراسلة غير متاحة');if(previous.exists)return;
   tx.create(message,{senderId:id,body,createdAt:timestamp()});tx.update(ref,{updatedAt:timestamp()});
  });return {ok:true};
 });
}
module.exports={installMessages,threadId};
