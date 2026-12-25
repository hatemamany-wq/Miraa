'use strict';
const {createHash,randomUUID}=require('node:crypto');
const CATEGORIES=['short','novel','children','story','poetry','singing'];
function ranked(entries){return [...entries].sort((a,b)=>(b.votes||0)-(a.votes||0)||(a.enteredAt||0)-(b.enteredAt||0)||a.id.localeCompare(b.id));}
function eligible(c,now){return c&&c.published===true&&now>=c.opensAt&&now<c.closesAt;}
function installCompetitions({exports,wrap,db,admin,member,key,text,timestamp,HttpsError}){
 const fail=m=>{throw new HttpsError('failed-precondition',m);},values=s=>s.docs.map(d=>({id:d.id,...d.data()}));
 async function tick(id){
  const {calendar,phaseFor,literary}=await import('./competition-calendar.mjs');
  await db.runTransaction(async tx=>{
   const ref=db.doc(`competitions/${id}`),c=(await tx.get(ref)).data();if(!c?.published||c.announced)return;
   const t=calendar(c.year,c.category),now=Date.now(),phase=phaseFor(c,now),current=c.roundIndex||0;
   let target=current;if(now>=t.rounds[0][0]&&current===0)target=1;else if(current>=1&&current<=3&&now>=t.rounds[current-1][1])target=current+1;
   if(target===current&&!(current===4&&now>=t.announceAt))return;
   const allEntries=values(await tx.get(db.collection('competitionEntries').where('competitionId','==',id))),candidateEntries=allEntries.filter(e=>e.approved||e.eligible),workDocs=await Promise.all(candidateEntries.map(e=>tx.get(db.doc(`${e.kind}/${e.workId}`)))),publishedIds=new Set(candidateEntries.filter((e,i)=>workDocs[i].data()?.moderationStatus==='published').map(e=>e.id)),entries=allEntries.filter(e=>publishedIds.has(e.id)),approved=entries.filter(e=>e.approved===true);
   if(target===1){for(const e of approved)tx.update(db.doc(`competitionEntries/${e.id}`),{eligible:true,eligibleRound:1,votes:0});tx.update(ref,{roundIndex:1});return;}
   if(target===2||target===3){const winners=ranked(entries.filter(e=>e.eligibleRound===current&&!e.needsNewWork&&e.eligible)).slice(0,target===2?30:10),selected=new Set(winners.map(e=>e.id));
    for(const e of entries.filter(e=>e.eligibleRound===current)){const keep=selected.has(e.id);tx.update(db.doc(`competitionEntries/${e.id}`),{eligible:keep,eligibleRound:keep?target:0,votes:0,needsNewWork:keep&&!literary.includes(c.category),newWorkDueAt:t.newWorkDeadlines[target-1]});}tx.update(ref,{roundIndex:target});return;
   }
   const resultRef=db.doc(`competitionResults/${id}`),old=(await tx.get(resultRef)).data();
   if(target===4&&current===3){const winners=ranked(entries.filter(e=>e.eligibleRound===3&&e.eligible&&!e.needsNewWork)).slice(0,10).map((e,i)=>({rank:i+1,author:e.author,title:e.title,workId:e.workId,kind:e.kind,votes:e.votes||0}));tx.set(resultRef,{winners});tx.update(ref,{roundIndex:4});return;}
   if(current===4&&now>=t.announceAt){tx.set(db.doc(`competitionHonours/${id}`),{competitionId:id,title:c.title,year:c.year,category:c.category,winners:old?.winners||[],published:true,createdAt:timestamp()});tx.update(ref,{announced:true});}
  });
  // Catch up deterministically after an outage; each committed transition can run once only.
  const c=(await db.doc(`competitions/${id}`).get()).data();if(c&&!c.announced){const t=(await import('./competition-calendar.mjs')).calendar(c.year,c.category),now=Date.now(),r=c.roundIndex||0;if((r===0&&now>=t.rounds[0][0])||(r>=1&&r<=3&&now>=t.rounds[r-1][1])||(r===4&&now>=t.announceAt))await tick(id);}
 }
 exports.createCompetition=wrap(async r=>{
  const actor=await admin(r,'staff'),category=r.data?.category,year=Number(r.data?.year);if(!CATEGORIES.includes(category)||!Number.isInteger(year)||year<2026||year>2100)fail('راجع الفئة والسنة');
  const {calendar,categoryNames}=await import('./competition-calendar.mjs'),t=calendar(year,category),id=`${year}-${category}`,title=r.data?.title?text(r.data.title,160):`مسابقة ${categoryNames[category]}`;
  await db.runTransaction(async tx=>{const ref=db.doc(`competitions/${id}`);if((await tx.get(ref)).exists)fail('الدورة موجودة بالفعل');tx.create(ref,{title,category,year,roundIndex:0,opensAt:t.registration[0],closesAt:t.registration[1],published:true,announced:false,createdBy:actor,createdAt:timestamp()});});return {id};
 });
 exports.reviewCompetitionEntry=wrap(async r=>{
  const actor=await admin(r,'staff'),entryId=key(r.data?.entryId),approved=r.data?.approved===true;
  await db.runTransaction(async tx=>{const ref=db.doc(`competitionEntries/${entryId}`),e=(await tx.get(ref)).data();if(!e)fail('المشاركة غير موجودة');const c=(await tx.get(db.doc(`competitions/${e.competitionId}`))).data(),{calendar}=await import('./competition-calendar.mjs');if(Date.now()>=calendar(c.year,c.category).rounds[0][0])fail('اختيار المائة أغلق عند بدء التصويت');const all=values(await tx.get(db.collection('competitionEntries').where('competitionId','==',e.competitionId)));if(approved&&!e.approved&&all.filter(e=>e.approved).length>=100)fail('اكتمل اختيار مائة عمل لهذه الفئة');tx.update(ref,{approved,reviewedBy:actor,reviewedAt:timestamp()});});return {ok:true};
 });
 exports.enterCompetition=wrap(async r=>{
  const {id}=await member(r),competitionId=key(r.data?.competitionId),workId=key(r.data?.workId);if(r.data?.accepted!==true)fail('وافق على اتفاق المشاركة');await tick(competitionId);
  const {calendar,phaseFor,literary}=await import('./competition-calendar.mjs');
  await db.runTransaction(async tx=>{
   const c=(await tx.get(db.doc(`competitions/${competitionId}`))).data();if(!c?.published)fail('المسابقة غير موجودة');const phase=phaseFor(c),audio=!literary.includes(c.category),entry=db.doc(`competitionEntries/${competitionId}_${id}`),old=(await tx.get(entry)).data();
   const submittingNew=audio&&old?.eligible&&old.needsNewWork&&Date.now()<old.newWorkDueAt&&old.eligibleRound>=2;
   if(phase.id!=='registration'&&!submittingNew)fail('التقديم غير مفتوح الآن');if(phase.id==='registration'&&old)fail('لك مشاركة في هذه الفئة بالفعل');
   const kind=audio?'audios':'stories',work=(await tx.get(db.doc(`${kind}/${workId}`))).data();if(!work||work.authorId!==id||work.moderationStatus!=='published'||work.ageRating!=='general')fail('اختر عملًا معتمدًا تملكه');if((audio?(work.category||'story'):work.type)!==c.category)fail('نوع العمل لا يطابق الفئة');
   let fingerprintText=String(work.body||work.url||workId).trim();if(work.type==='novel'){const chapters=values(await tx.get(db.collection('chapters').where('storyId','==',workId))).filter(x=>x.moderationStatus==='published').sort((a,b)=>a.number-b.number);if(!chapters.length)fail('الرواية تحتاج فصلًا معتمدًا على الأقل');fingerprintText=chapters.map(x=>String(x.body||'').trim()).join('\n');}const claim=db.doc(`competitionWorkClaims/${kind}_${workId}`),hash=createHash('sha256').update(fingerprintText).digest('hex'),fingerprint=db.doc(`competitionFingerprints/${hash}`);if((await tx.get(claim)).exists||(await tx.get(fingerprint)).exists)fail('سبق تقديم العمل أو نصه؛ يلزم عمل جديد');
   tx.create(claim,{competitionId,authorId:id,createdAt:timestamp()});tx.create(fingerprint,{competitionId,authorId:id,workId});tx.set(entry,{...(old||{}),competitionId,authorId:id,author:work.author||'عضو مرآة',title:work.title,workId,kind,category:c.category,votes:0,eligible:old?.eligible||false,eligibleRound:old?.eligibleRound||0,approved:old?.approved||false,needsNewWork:false,enteredAt:old?.enteredAt||Date.now(),agreementVersion:'2026-12-25-v1',acceptedAt:timestamp(),active:true});
  });return {ok:true};
 });
 exports.voteCompetition=wrap(async r=>{
  const {id}=await member(r),competitionId=key(r.data?.competitionId),entryId=key(r.data?.entryId);await tick(competitionId);const {phaseFor}=await import('./competition-calendar.mjs');
  await db.runTransaction(async tx=>{
   const c=(await tx.get(db.doc(`competitions/${competitionId}`))).data();if(!c?.published)fail('المسابقة غير موجودة');const phase=phaseFor(c);if(phase.id!=='voting')fail('التصويت مغلق الآن');const ref=db.doc(`competitionEntries/${entryId}`),e=(await tx.get(ref)).data();if(!e||e.competitionId!==competitionId||!e.eligible||e.needsNewWork||e.eligibleRound!==phase.round)fail('العمل غير مؤهل للمرحلة الحالية');
   const vote=db.doc(`competitionVotes/${competitionId}_${phase.round}_${id}`),work=(await tx.get(db.doc(`${e.kind}/${e.workId}`))).data();if((await tx.get(vote)).exists)fail('لك صوت واحد في كل فئة بهذه المرحلة');if(work?.moderationStatus!=='published')fail('العمل لم يعد متاحًا');tx.create(vote,{memberId:id,competitionId,entryId,roundIndex:phase.round,createdAt:timestamp()});tx.update(ref,{votes:(e.votes||0)+1});
  });return {ok:true};
 });
 exports.advanceCompetition=wrap(async r=>{await admin(r,'staff');await tick(key(r.data?.competitionId));return {ok:true};});
 async function tickAll(){const now=new Date(),year=Number(new Intl.DateTimeFormat('en',{timeZone:'Africa/Tripoli',year:'numeric'}).format(now)),month=Number(new Intl.DateTimeFormat('en',{timeZone:'Africa/Tripoli',month:'numeric'}).format(now)),targetYear=month>=10?year+1:year;const {calendar,categoryNames}=await import('./competition-calendar.mjs');for(const category of CATEGORIES){const id=`${targetYear}-${category}`,ref=db.doc(`competitions/${id}`),t=calendar(targetYear,category);await db.runTransaction(async tx=>{if((await tx.get(ref)).exists)return;tx.create(ref,{title:`مسابقة ${categoryNames[category]}`,category,year:targetYear,roundIndex:0,opensAt:t.registration[0],closesAt:t.registration[1],published:true,announced:false,createdBy:'annual-calendar',createdAt:timestamp()});});}const all=await db.collection('competitions').get();for(const d of all.docs)if(d.data().published&&!d.data().announced)await tick(d.id);}
 return {tick,tickAll};
}
module.exports={installCompetitions,eligible,ranked,CATEGORIES};
