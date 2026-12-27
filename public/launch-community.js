import {doc,getDoc,setDoc,updateDoc,collection,addDoc,serverTimestamp,writeBatch} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {TERMS_VERSION} from './community-ui.js';
export async function launchCall(fire,user,name,p={}) {
 if(!user)throw Error('سجّل الدخول أولًا');
 const uid=user.uid;
 if(name==='completeEnrollment'){
  const location=doc(fire,'memberProfiles',uid),old=await getDoc(location);
  if(old.exists()){
   if(old.data().memberType!==p.memberType)throw Error('نوع الحساب ثابت');
   if(old.data().status!=='active')throw Error('الحساب غير نشط');
   return;
  }
  if(!p.accepted||!p.age16Confirmed||p.termsVersion!==TERMS_VERSION||!['reader','writer','influencer'].includes(p.memberType))throw Error('أكمل الموافقة ونوع العضوية');
  await setDoc(location,{memberType:p.memberType,status:'active',termsVersion:TERMS_VERSION,age16Confirmed:true,createdAt:serverTimestamp()});return;
 }
 if(name==='deleteOwnAccount'){if(p.confirm!==true)throw Error('أكّد طلب الحذف');const ref=doc(fire,'deletionRequests',uid),old=await getDoc(ref);if(!old.exists())await setDoc(ref,{memberId:uid,email:user.email||'',status:'pending',createdAt:serverTimestamp()});return {requested:true};}
 if(name==='setMessagePreferences')return setDoc(doc(fire,'messagePreferences',uid),{receive:p.receive===true});
 if(name==='requestConversation'){
  const to=String(p.to||'').trim(),body=String(p.body||'').trim();
  if(!to||to===uid||body.length<1||body.length>1500)throw Error('أدخل معرّف عضو آخر ورسالة حتى 1500 حرف');
  const pair=[uid,to].sort(),bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(pair))),id=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  const ref=doc(fire,'conversations',id),old=await getDoc(ref);
  if(old.exists())throw Error('لديك محادثة أو طلب سابق لهذا العضو');
  await setDoc(ref,{members:pair,senderId:uid,recipientId:to,status:'pending',body,names:{[uid]:user.displayName||'عضو مرآة'},createdAt:serverTimestamp()});return;
 }
 if(name==='answerConversation')return updateDoc(doc(fire,'conversations',p.conversationId),{status:p.accept?'accepted':'declined'});
 if(name==='sendPrivateMessage'){
  const body=String(p.body||'').trim();if(!body||body.length>3000)throw Error('الرسالة من حرف إلى 3000 حرف');
  return addDoc(collection(fire,'conversations',p.conversationId,'messages'),{senderId:uid,body,createdAt:serverTimestamp()});
 }
 if(name==='toggleVideoLike'){
  await setDoc(doc(fire,'videos',p.videoId,'likes',uid),{memberId:uid,createdAt:serverTimestamp()});return;
 }
 if(name==='submitReport'||name==='reportConversation'){
  await addDoc(collection(fire,'launchReports'),{reporterId:uid,kind:name==='reportConversation'?'conversation':String(p.kind),target:String(p.conversationId||p.target),reason:String(p.reason).slice(0,2000),createdAt:serverTimestamp()});return;
 }
 throw Error('هذه العملية متوقفة مؤقتًا في نسخة الإطلاق');
}
