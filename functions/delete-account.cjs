'use strict';
// The caller UID is taken exclusively from the verified callable token.
// Retry is safe after a partial failure: already removed data is skipped.
async function eraseAccount({request,db,auth,bucket,HttpsError,now=Date.now()}){
 const id=request.auth?.uid,at=request.auth?.token?.auth_time;
 if(!id)throw new HttpsError('unauthenticated','سجّل الدخول أولًا');
 if(!Number.isFinite(at)||now/1000-at>300||at>now/1000+60)throw new HttpsError('unauthenticated','أعد تأكيد كلمة المرور قبل حذف الحساب');
 if(request.data?.confirm!==true)throw new HttpsError('invalid-argument','أكّد الحذف النهائي');
 if((await db.doc(`admins/${id}`).get()).data()?.enabled===true)throw new HttpsError('failed-precondition','انقل صلاحيات الإدارة أولًا ثم احذف حساب الإدارة');
 const profile=db.doc(`memberProfiles/${id}`);
 await profile.set({status:'deleting'},{merge:true});
 async function purge(query){for(;;){const batch=await query.limit(200).get();if(batch.empty)return;const tx=db.batch();for(const d of batch.docs)tx.delete(d.ref);await tx.commit();}}
 for(const kind of ['stories','chapters','comments','audios','videos','listings'])await purge(db.collection(kind).where('authorId','==',id));
 await purge(db.collection('moderationArchive').where('content.authorId','==',id));
 await purge(db.collection('reports').where('reporterId','==',id));
 const conversations=await db.collection('conversations').where('members','array-contains',id).get();
 for(const d of conversations.docs){
  if(d.data().reportCaptureUntil>Date.now())throw new HttpsError('failed-precondition','جارٍ حفظ دليل بلاغ؛ أعد محاولة الحذف بعد اكتماله');
  await purge(db.collection(`conversations/${d.id}/messages`).where('senderId','==',id));
  const conversation=d.data();await db.doc(`conversations/${d.id}`).set({...conversation,status:'declined',names:{...(conversation.names||{}),[id]:'حساب محذوف'}});
 }
 await purge(db.collection('competitionEntries').where('authorId','==',id));
 for(const folder of ['covers','audios','videos'])await bucket.deleteFiles({prefix:`${folder}/${id}/`});
 await db.recursiveDelete(db.doc(`users/${id}`));
 await db.doc(`activity/${id}`).delete();
 // Preserve only restricted moderation/financial evidence pending the owner's
 // documented legal retention review; never represent it as public user data.
 await profile.delete();
 await auth.deleteUser(id);
 return {ok:true};
}
module.exports={eraseAccount};
