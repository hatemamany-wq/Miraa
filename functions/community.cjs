'use strict';
const {randomUUID,createHash}=require('node:crypto');
const TERMS_VERSION='2026-11-08-v2-16plus';
const permissions={owner:['review','moderate','finance','staff','ban','suspend'],moderator:['review','moderate','suspend']};
function allowed(role,permission){return permissions[role]?.includes(permission)||false;}
function install({exports,wrap,db,getAuth,admin,uid,key,text,timestamp,HttpsError,afterReview=async()=>{}}){
  async function member(r,requiredRole){
    const id=uid(r);let p=(await db.doc(`memberProfiles/${id}`).get()).data();
    if(p?.status==='suspended'&&p.suspendedUntil<=Date.now()){await db.runTransaction(async tx=>{const ref=db.doc(`memberProfiles/${id}`),current=(await tx.get(ref)).data();if(current?.status==='suspended'&&current.suspendedUntil<=Date.now()){p={...current,status:'active'};tx.set(ref,p);}});}
    if(!p||p.status!=='active'||p.termsVersion!==TERMS_VERSION)throw new HttpsError('permission-denied','وافق على قواعد المجتمع واختر نوع الحساب أولًا؛ الحساب المحظور لا يستطيع المشاركة');
    if(requiredRole&&p.memberType!==requiredRole)throw new HttpsError('permission-denied','هذا الإجراء غير متاح لنوع حسابك');
    return {id,profile:p};
  }
  exports.completeEnrollment=wrap(async r=>{
    const id=uid(r),role=r.data?.memberType;
    if(!['reader','writer','influencer'].includes(role)||r.data?.accepted!==true||r.data?.age16Confirmed!==true||r.data?.termsVersion!==TERMS_VERSION)throw new HttpsError('invalid-argument','العضوية لعمر ١٦ سنة فأكثر؛ أكّد أهليتك واختر النوع ووافق على القواعد الحالية');
    const ref=db.doc(`memberProfiles/${id}`);
    await db.runTransaction(async tx=>{
      const old=(await tx.get(ref)).data();
      if(['banned','deleted','deleting'].includes(old?.status)||(old?.status==='suspended'&&old.suspendedUntil>Date.now()))throw new HttpsError('permission-denied','هذا الحساب غير متاح');
      if(old?.memberType&&old.memberType!==role)throw new HttpsError('failed-precondition','نوع الحساب محفوظ ولا يمكن تبديله ذاتيًا');
      tx.set(ref,{...(old||{}),memberType:role,status:'active',minimumAge:16,ageDeclarationAcceptedAt:old?.ageDeclarationAcceptedAt||timestamp(),termsVersion:TERMS_VERSION,termsAcceptedAt:old?.termsVersion===TERMS_VERSION&&old.termsAcceptedAt?old.termsAcceptedAt:timestamp(),joinedAt:old?.joinedAt||timestamp()});
    });return {ok:true};
  });
  exports.submitReport=wrap(async r=>{
    const {id}=await member(r),kind=key(r.data?.kind),target=key(r.data?.target),reason=text(r.data?.reason,1500);
    if(!['stories','chapters','comments','audios','videos','listings'].includes(kind))throw new HttpsError('invalid-argument','نوع المحتوى غير صالح');
    const content=await db.doc(`${kind}/${target}`).get();if(!content.exists)throw new HttpsError('not-found','المحتوى غير موجود');
    const reportId=createHash('sha256').update(JSON.stringify([id,kind,target])).digest('hex'),ref=db.doc(`reports/${reportId}`);
    await db.runTransaction(async tx=>{if((await tx.get(ref)).exists)return;tx.create(ref,{reporterId:id,kind,target,authorId:content.data().authorId||'',reason,status:'open',createdAt:timestamp()});});
    return {ok:true};
  });
  exports.resolveReport=wrap(async r=>{
    const actor=await admin(r,'moderate'),id=key(r.data?.reportId),note=text(r.data?.note,1500),ref=db.doc(`reports/${id}`),audit=db.doc(`moderationAudit/${randomUUID()}`);
    await db.runTransaction(async tx=>{const s=await tx.get(ref);if(!s.exists)throw Error('البلاغ غير موجود');if(s.data().status==='resolved')return;tx.update(ref,{status:'resolved',note,resolvedBy:actor,resolvedAt:timestamp()});tx.create(audit,{actor,action:'resolve-report',target:id,note,createdAt:timestamp()});});return {ok:true};
  });
  exports.reviewContent=wrap(async r=>{
    const actor=await admin(r,'moderate'),kind=key(r.data?.kind),target=key(r.data?.target),decision=r.data?.decision,note=text(r.data?.note,1500),rating=r.data?.rating;
    if(!['stories','chapters','comments','audios','videos','listings'].includes(kind)||!['approve','hold','hide'].includes(decision)||!Number.isInteger(rating)||rating<1||rating>5)throw new HttpsError('invalid-argument','اختر المحتوى والقرار والتقييم من ١ إلى ٥');
    const ageRating=r.data?.ageRating;
    if(decision!=='hide'&&!['general','teen13','teen16','adult18'].includes(ageRating))throw new HttpsError('invalid-argument','حدّد التصنيف العمري بعد مراجعة المحتوى');
    if(decision==='approve'&&(ageRating!=='general'||r.data?.safetyConfirmed!==true))throw new HttpsError('failed-precondition','النشر متاح للمحتوى المناسب للجميع فقط بعد تأكيد مراجعة النص والغلاف والوسائط');
    const children=kind==='stories'&&decision==='hide'?(await db.collection('chapters').where('storyId','==',target).get()).docs:[];
    if(children.length>200)throw Error('الرواية طويلة؛ يلزم حجب الفصول على دفعات من لوحة المراجعة قبل حجب الأصل');
    const ref=db.doc(`${kind}/${target}`),review=db.doc(`contentReviews/${kind}_${target}`),archive=db.doc(`moderationArchive/${kind}_${target}`),audit=db.doc(`moderationAudit/${randomUUID()}`);
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);if(!s.exists)throw Error('المحتوى غير موجود');const item=s.data();
      const owner=await tx.get(db.doc(`memberProfiles/${item.authorId}`));if(decision==='approve'&&owner.data()?.status==='banned')throw Error('لا يمكن نشر محتوى لحساب محظور');
      const childSnapshots=await Promise.all(children.map(c=>tx.get(db.doc(`chapters/${c.id}`))));
      if(decision==='hold'&&item.moderationStatus==='published')throw Error('المحتوى منشور بالفعل؛ استخدم الحجب لحماية القارئ مع حفظ الأدلة');
      if(item.moderationStatus==='hidden')throw Error('المحتوى محجوب بالفعل؛ لا يُعاد نشره من زر الموافقة');
      if(decision==='approve'&&kind==='chapters'){
        const parent=await tx.get(db.doc(`stories/${item.storyId}`));if(parent.data()?.moderationStatus!=='published'||parent.data()?.ageRating!=='general')throw Error('اعتمد الرواية أولًا قبل الفصل');
      }
      if(decision==='hide'){
        tx.set(archive,{kind,target,content:item,actor,note,createdAt:timestamp()});
        for(let i=0;i<children.length;i++){const c=childSnapshots[i].data();if(!c||c.moderationStatus==='hidden')continue;tx.set(db.doc(`moderationArchive/chapters_${children[i].id}`),{kind:'chapters',target:children[i].id,content:c,actor,note,createdAt:timestamp()});tx.set(db.doc(`chapters/${children[i].id}`),{authorId:c.authorId,storyId:target,createdAt:c.createdAt||timestamp(),moderationStatus:'hidden'});}
        // Remove text and URLs from public documents; evidence is staff-only.
        tx.set(ref,{authorId:item.authorId||'',createdAt:item.createdAt||timestamp(),moderationStatus:'hidden',...(item.storyId?{storyId:item.storyId}:{})});
      }else tx.update(ref,{moderationStatus:decision==='approve'?'published':'pending',ageRating,reviewedAt:timestamp()});
      tx.set(review,{kind,target,decision,rating,note,actor,...(decision!=='hide'?{ageRating,safetyConfirmed:r.data?.safetyConfirmed===true}:{}),createdAt:timestamp()});
      tx.create(audit,{actor,action:decision,kind,target,rating,note,createdAt:timestamp()});
    });
    if(decision==='hide')await quarantine(kind,target);else if(decision==='approve'){try{await afterReview(kind,target);}catch(e){console.warn('Qualification sync deferred',e.message);}}
    return {ok:true};
  });
  async function quarantine(kind,target){
    const original=(await db.doc(`moderationArchive/${kind}_${target}`).get()).data()?.content;
    if(!original?.url&&!original?.cover)return;
    const bucket=require('firebase-admin/storage').getStorage().bucket();
    for(const raw of [original?.url,original?.cover]){
      if(!raw)continue;let parsed;try{parsed=new URL(raw);}catch{continue;}
      const match=parsed.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
      if(parsed.hostname!=='firebasestorage.googleapis.com'||!match||decodeURIComponent(match[1])!==bucket.name)continue;
      const filePath=decodeURIComponent(match[2]),parts=filePath.split('/');
      if(parts.length!==3||!['covers','audios','videos'].includes(parts[0]))continue;
      await db.doc(`mediaBlocks/${parts[2]}`).set({blocked:true,actor:'moderation',createdAt:timestamp()});
      // Retain a private evidence copy and delete the public object/token URL.
      const file=bucket.file(filePath),evidence=`moderation-evidence/${kind}_${target}/${parts[2]}`;
      try{await file.copy(bucket.file(evidence));await bucket.file(evidence).setMetadata({metadata:{firebaseStorageDownloadTokens:null}});await file.delete({ignoreNotFound:true});}
      catch(e){if(e.code!==404)throw new HttpsError('internal','المحتوى حُجب، لكن تنظيف الملف تعذر. استخدم زر إعادة تنظيف الوسائط قبل إغلاق البلاغ.');}
    }
  }
  exports.cleanupHiddenMedia=wrap(async r=>{await admin(r,'moderate');await quarantine(key(r.data?.kind),key(r.data?.target));return {ok:true};});
  exports.banMember=wrap(async r=>{
    const actor=await admin(r,'ban'),target=key(r.data?.memberId),reason=text(r.data?.reason,1500);
    if(actor===target)throw Error('لا يمكنك حظر حسابك الإداري');
    if((await db.doc(`admins/${target}`).get()).data()?.enabled)throw Error('ألغ صلاحية الموظف أولًا قبل حظره');
    await getAuth().getUser(target);
    const ref=db.doc(`memberProfiles/${target}`),audit=db.doc(`moderationAudit/ban_${target}`);
    await db.runTransaction(async tx=>{const old=(await tx.get(ref)).data()||{};if(old.status==='banned')return;tx.set(ref,{...old,status:'banned',banReason:reason,bannedBy:actor,bannedAt:timestamp()});tx.set(audit,{actor,action:'permanent-ban',target,note:reason,createdAt:timestamp()});});
    await getAuth().updateUser(target,{disabled:true});await getAuth().revokeRefreshTokens(target);return {ok:true};
  });
  exports.suspendMember=wrap(async r=>{
    const actor=await admin(r,'suspend'),target=key(r.data?.memberId),reason=text(r.data?.reason,1500),hours=Number(r.data?.hours||24);
    if(!Number.isInteger(hours)||hours<1||hours>168)throw Error('الإيقاف المؤقت من ساعة إلى سبعة أيام فقط');
    if(actor===target||(await db.doc(`admins/${target}`).get()).data()?.enabled)throw Error('لا يمكن إيقاف حساب إداري');
    const ref=db.doc(`memberProfiles/${target}`);
    await db.runTransaction(async tx=>{const old=(await tx.get(ref)).data();if(!old||['banned','deleted','deleting'].includes(old.status))throw Error('الحساب غير قابل للإيقاف المؤقت');const until=Date.now()+hours*3600000;if(old.status==='suspended'&&old.suspendedUntil>Date.now())throw Error('الحساب موقوف بالفعل؛ لا يستطيع المشرف تمديد العقوبة الحالية');tx.set(ref,{...old,status:'suspended',suspendedUntil:until,suspensionReason:reason,suspendedBy:actor});tx.create(db.doc(`moderationAudit/${randomUUID()}`),{actor,action:'temporary-suspension',target,note:reason,hours,createdAt:timestamp()});});return {ok:true};
  });
  exports.manageStaff=wrap(async r=>{
    const actor=await admin(r,'staff'),target=key(r.data?.memberId),role=r.data?.role,enabled=r.data?.enabled===true;
    if(actor===target||role!=='moderator')throw Error('صلاحية المشرف للمراجعة والإيقاف المؤقت فقط؛ المالك وحده يدير المال والاستحقاق');
    await getAuth().getUser(target);
    if((await db.doc(`memberProfiles/${target}`).get()).data()?.status==='banned')throw Error('الحساب محظور');
    const ref=db.doc(`admins/${target}`),audit=db.doc(`moderationAudit/${randomUUID()}`);
    await db.runTransaction(async tx=>{const old=(await tx.get(ref)).data();const all=await tx.get(db.collection('admins'));if(enabled&&!old?.enabled&&all.docs.filter(d=>d.data().enabled&&d.data().role==='moderator').length>=4)throw Error('الحد الأقصى أربعة مشرفين');if(old?.role==='owner'||(old?.enabled&&!old.role))throw Error('لا يمكن تعديل مالك من هذه الواجهة');tx.set(ref,{role,enabled,updatedBy:actor,updatedAt:timestamp()});tx.create(audit,{actor,action:enabled?'grant-staff':'revoke-staff',target,role,createdAt:timestamp()});});return {ok:true};
  });
  return {member};
}
module.exports={install,allowed,TERMS_VERSION};
