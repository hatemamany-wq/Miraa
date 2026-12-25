import {doc,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
// Preliminary activity only: time on a client is not proof of reading or viewing.
export function startLaunchActivity(fire,getUser){
 let inputAt=Date.now(),busy=false;
 for(const event of ['pointerdown','touchstart','keydown','scroll'])document.addEventListener(event,()=>inputAt=Date.now(),{capture:true,passive:true});
 setInterval(async()=>{
  const user=getUser();if(!user||busy||document.hidden||window.MIRAA_NATIVE_ACTIVE===false||!document.hasFocus()||Date.now()-inputAt>120000)return;
  busy=true;try{await runTransaction(fire,async tx=>{const ref=doc(fire,'launchActivity',user.uid),old=await tx.get(ref),data=old.data();if(old.exists()&&Date.now()-(data.updatedAt?.toMillis?.()||Date.now())<30000)return;tx.set(ref,{seconds:(data?.seconds||0)+30,updatedAt:serverTimestamp()});});}catch(e){console.warn('launch-activity',e.code);}finally{busy=false;}
 },31000);
}
