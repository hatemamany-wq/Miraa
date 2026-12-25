'use strict';
const {randomInt}=require('node:crypto');
function tripoliDay(now=Date.now()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Tripoli',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));}
function shuffle(deck){for(let i=deck.length-1;i>0;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}return deck;}
function publicBoard(s){return {day:s.day,revision:s.revision,matched:s.matched,open:s.openIndex===null?null:{index:s.openIndex,value:s.deck[s.openIndex]},lastPair:s.lastPair||[],turns:s.turns,complete:s.matched.length===16};}
function installGames({exports,wrap,db,member,key,timestamp,getAuth,HttpsError}){
 const fail=m=>{throw new HttpsError('failed-precondition',m);};
 exports.startDailyGame=wrap(async r=>{
  const {id}=await member(r),u=await getAuth().getUser(id),ref=db.doc(`dailySessions/${id}`);let result;
  await db.runTransaction(async tx=>{const old=(await tx.get(ref)).data(),day=tripoliDay();if(old?.day===day&&old.matched.length<16){result=publicBoard(old);return;}
   const next={day,deck:shuffle([0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]),matched:[],openIndex:null,lastPair:[],turns:0,revision:(old?.revision||0)+1,lastActionAt:0,displayName:u.displayName||'عضو مرآة',photoURL:/^https:\/\//.test(u.photoURL||'')?u.photoURL:'',startedAt:Date.now()};tx.set(ref,next);result=publicBoard(next);
  });return result;
 });
 exports.flipDailyCard=wrap(async r=>{
  const {id}=await member(r),index=Number(r.data?.index),revision=Number(r.data?.revision),ref=db.doc(`dailySessions/${id}`);if(!Number.isInteger(index)||index<0||index>15||!Number.isInteger(revision))fail('اختر بطاقة صالحة');let result;
  await db.runTransaction(async tx=>{
   const old=(await tx.get(ref)).data(),now=Date.now(),day=tripoliDay();if(!old||old.day!==day)fail('بدأ يوم جديد؛ افتح لوحة جديدة');if(old.revision!==revision)fail('تغيرت اللوحة في نافذة أخرى؛ افتح اللعبة لتحديثها');if(now-old.lastActionAt<250)fail('انتظر لحظة قبل البطاقة التالية');if(old.matched.includes(index)||old.openIndex===index)fail('اختر بطاقة أخرى');
   const next={...old,revision:old.revision+1,lastActionAt:now,lastPair:[]};let points=0;
   if(old.openIndex===null)next.openIndex=index;else{next.turns++;next.lastPair=[{index:old.openIndex,value:old.deck[old.openIndex]},{index,value:old.deck[index]}];next.openIndex=null;if(old.deck[index]===old.deck[old.openIndex]){next.matched=[...old.matched,index,old.openIndex];points=10;if(next.matched.length===16)points+=20;}}
   const scoreRef=db.doc(`dailyPlayers/${day}_${id}`),score=points?(await tx.get(scoreRef)).data()||{}:null;
   tx.set(ref,next);if(points)tx.set(scoreRef,{day,memberId:id,displayName:old.displayName,photoURL:old.photoURL,points:(score.points||0)+points,reachedAt:now,updatedAt:timestamp()});result={...publicBoard(next),pointsEarned:points};
  });return result;
 });
 async function archiveDay(day){const q=await db.collection('dailyPlayers').where('day','==',day).orderBy('points','desc').orderBy('reachedAt','asc').limit(3).get(),ref=db.doc(`dailyHonours/${day}`);await db.runTransaction(async tx=>{if((await tx.get(ref)).exists)return;tx.create(ref,{day,leaders:q.docs.map(d=>{const x=d.data();return {memberId:x.memberId,displayName:x.displayName,photoURL:x.photoURL,points:x.points};}),createdAt:timestamp()});});}
 return {archiveDay};
}
module.exports={installGames,tripoliDay,publicBoard};
