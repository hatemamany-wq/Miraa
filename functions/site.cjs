"use strict";
const {randomUUID}=require('node:crypto');
const THEMES=['default','ramadan','eid','winter'];
function validateSettings(input){
 if(!input||typeof input!=='object'||!THEMES.includes(input.theme))throw Error('اختر مظهرًا صالحًا');
 if(typeof input.announcement!=='string'||input.announcement.length>600)throw Error('الشريط بحد أقصى ٦٠٠ حرف');
 return {theme:input.theme,announcement:input.announcement.trim()};
}
function installSite({exports,wrap,db,admin,timestamp,member,key}){
 exports.toggleVideoLike=wrap(async r=>{
  const {id}=await member(r),videoId=key(r.data?.videoId),ref=db.doc(`videos/${videoId}`),like=db.doc(`videoLikes/${videoId}_${id}`);
  await db.runTransaction(async tx=>{const video=(await tx.get(ref)).data(),old=(await tx.get(like)).data();if(video?.moderationStatus!=='published')throw Error('الفيديو غير متاح');const active=old?.active!==true;tx.set(like,{memberId:id,videoId,active,updatedAt:timestamp()});tx.update(ref,{likeCount:Math.max(0,(video.likeCount||0)+(active?1:-1))});});return {ok:true};
 });
 exports.saveSiteSettings=wrap(async r=>{
  const actor=await admin(r,'staff'),settings=validateSettings(r.data);
  await db.runTransaction(async tx=>{
   tx.set(db.doc('siteSettings/public'),{...settings,updatedAt:timestamp()});
   tx.create(db.doc(`moderationAudit/${randomUUID()}`),{actor,action:'site-settings',target:'public',createdAt:timestamp()});
  });return {ok:true};
 });
}
module.exports={installSite,validateSettings};
