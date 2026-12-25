'use strict';
const POLICY_VERSION='2026-12-25-final';
function activityIncrement(old,now,sessionId){const gap=now-(old.lastAt||0);return old.sessionId===sessionId&&gap>=15000&&gap<=45000?Math.floor(gap/1000):0;}
function watchIncrement(old,credit,now,sessionId,videoId,position){
 const gap=(now-(old.lastAt||0))/1000,delta=position-(old.position||0);
 if(old.sessionId!==sessionId||old.videoId!==videoId||gap<1||gap>15||delta<0||delta>gap+1)return 0;
 return Math.max(0,Math.min(Math.floor(delta*1000)/1000,Math.floor(gap*1000)/1000,180-(credit.seconds||0)));
}
function installRewardService({exports,wrap,db,member,key,timestamp,HttpsError}){
 const values=s=>s.docs.map(d=>({id:d.id,...d.data()}));
 async function sync(id,profile,force=false){
  const activityRef=db.doc(`activity/${id}`),before=(await activityRef.get()).data()||{};
  if(before.qualification?.version===POLICY_VERSION)return before.qualification;
  if(!force&&Date.now()-(before.qualificationCheckedAt||0)<60000)return null;
  if(profile.memberType==='reader'&&(before.seconds||0)<90*3600)return null;
  if(profile.memberType==='influencer'&&(before.watchSeconds||0)<140*3600)return null;
  await db.runTransaction(async tx=>{const old=(await tx.get(activityRef)).data()||{};tx.set(activityRef,{...old,qualificationCheckedAt:Date.now()});});
  const {summarizeMembers,qualificationReady}=await import('./reward-metrics.mjs');
  const [s,c,co]=await Promise.all(['stories','chapters','comments'].map(n=>db.collection(n).get()));
  const progress=summarizeMembers([{uid:id,memberType:profile.memberType}],values(s),values(c),values(co),[{id,...before}])[0];
  if(!qualificationReady(progress))return null;
  let result;
  await db.runTransaction(async tx=>{const old=(await tx.get(activityRef)).data()||{};if(old.qualification?.version===POLICY_VERSION){result=old.qualification;return;}result={version:POLICY_VERSION,kind:profile.memberType,qualifiedAt:Date.now(),activityBaseline:old.seconds||0,watchBaseline:profile.memberType==='influencer'?140*3600:0};tx.set(activityRef,{...old,qualification:result,updatedAt:timestamp()});});return result;
 }
 exports.syncRewardQualification=wrap(async r=>{const {id,profile}=await member(r);return {qualification:await sync(id,profile,true)};});
 exports.recordActivity=wrap(async r=>{
  const {id,profile}=await member(r),sessionId=key(r.data?.sessionId);if(profile.memberType!=='reader')return {ok:true};
  const ref=db.doc(`activity/${id}`);await db.runTransaction(async tx=>{const old=(await tx.get(ref)).data()||{},now=Date.now();if(now-(old.lastAt||0)<15000)return;const seconds=(old.seconds||0)+activityIncrement(old,now,sessionId);tx.set(ref,{...old,seconds,lastAt:now,sessionId,updatedAt:timestamp()});});await sync(id,profile);return {ok:true};
 });
 exports.recordVideoView=wrap(async r=>{
  const {id}=await member(r),videoId=key(r.data?.videoId),sessionId=key(r.data?.sessionId),position=Number(r.data?.position);
  if(!Number.isFinite(position)||position<0||position>181)throw new HttpsError('invalid-argument','توقيت الفيديو غير صالح');
  let author;
  await db.runTransaction(async tx=>{
   const video=(await tx.get(db.doc(`videos/${videoId}`))).data();if(video?.moderationStatus!=='published'||video.ageRating!=='general'||video.authorId===id)return;
   author=video.authorId;const timeline=db.doc(`viewSessions/${id}`),credit=db.doc(`viewCredits/${videoId}_${id}`),metric=db.doc(`activity/${author}`);
   const [timelineDoc,creditDoc,metricDoc,owner]=await Promise.all([tx.get(timeline),tx.get(credit),tx.get(metric),tx.get(db.doc(`memberProfiles/${author}`))]);
   if(owner.data()?.memberType!=='influencer'||owner.data()?.status!=='active')return;
   const old=timelineDoc.data()||{},previous=creditDoc.data()||{},a=metricDoc.data()||{},now=Date.now();
   if(now-(old.lastAt||0)<1000)return;
   const add=watchIncrement(old,previous,now,sessionId,videoId,position),watchSeconds=(a.watchSeconds||0)+add;
   tx.set(timeline,{lastAt:now,sessionId,videoId,position});if(add){tx.set(credit,{seconds:(previous.seconds||0)+add,viewerId:id,videoId,authorId:author,updatedAt:timestamp()});const qualified=!a.qualification&&watchSeconds>=140*3600?{qualification:{version:POLICY_VERSION,kind:'influencer',qualifiedAt:now,activityBaseline:0,watchBaseline:140*3600}}:{};tx.set(metric,{...a,watchSeconds,...qualified,updatedAt:timestamp()});}
  });return {ok:true};
 });
 async function afterReview(kind,target){
  const item=(await db.doc(`${kind}/${target}`).get()).data();if(!item||item.moderationStatus!=='published')return;
  const ids=new Set([item.authorId]);if(kind==='comments'){const parent=item.kind==='chapter'?(await db.doc(`chapters/${item.target}`).get()).data()?.storyId:item.kind==='story'?item.target:null;if(parent)ids.add((await db.doc(`stories/${parent}`).get()).data()?.authorId);}
  for(const id of ids){if(!id)continue;const p=(await db.doc(`memberProfiles/${id}`).get()).data();if(p?.status==='active')await sync(id,p);}
 }
 return {sync,afterReview};
}
module.exports={installRewardService,activityIncrement,watchIncrement};
