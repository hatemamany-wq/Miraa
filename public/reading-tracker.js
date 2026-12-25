import {getFunctions,httpsCallable} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js';
export function startReadingTracker(getContext){
 let lastInput=Date.now(),sessionId=crypto.randomUUID(),previous='',busy=false;
 const active=()=>lastInput=Date.now();for(const name of ['pointerdown','touchstart','scroll','keydown'])document.addEventListener(name,active,{passive:true,capture:true});
 document.addEventListener('visibilitychange',()=>{sessionId=crypto.randomUUID();if(!document.hidden)active();});
 setInterval(async()=>{const {user}=getContext(),playing=[...document.querySelectorAll('audio,video')].some(v=>!v.paused&&!v.ended),visible=window.MIRAA_NATIVE_ACTIVE!==false&&!document.hidden&&document.hasFocus(),current=user&&visible&&(playing||Date.now()-lastInput<300000)?user.uid:'';
  if(current!==previous){sessionId=crypto.randomUUID();previous=current;}if(!current||busy)return;busy=true;try{await httpsCallable(getFunctions(undefined,'us-central1'),'recordActivity')({sessionId});}catch(e){console.warn('Activity tracking unavailable',e.code);}finally{busy=false;}
 },30000);
}
export function startVideoTracker(getContext){
 const sessions=new WeakMap(),busy=new WeakSet();
 const reset=e=>{if(e.target.tagName==='VIDEO')sessions.set(e.target,crypto.randomUUID());};
 for(const event of ['play','seeking','ratechange'])document.addEventListener(event,reset,true);
 const heartbeat=async(video,ending=false)=>{const {user}=getContext();if(!user||!video.dataset.videoId||(!ending&&(video.paused||video.ended))||video.playbackRate!==1||document.hidden||window.MIRAA_NATIVE_ACTIVE===false||!document.hasFocus()||busy.has(video))return;
  const r=video.getBoundingClientRect();if(r.top>=innerHeight||r.bottom<=0)return;
  if(!sessions.has(video))sessions.set(video,crypto.randomUUID());busy.add(video);
  try{await httpsCallable(getFunctions(undefined,'us-central1'),'recordVideoView')({videoId:video.dataset.videoId,sessionId:sessions.get(video),position:video.currentTime});}catch(e){console.warn('View tracking unavailable',e.code);}finally{busy.delete(video);}
 };
 document.addEventListener('play',e=>{if(e.target.tagName==='VIDEO'){document.querySelectorAll('video').forEach(v=>{if(v!==e.target)v.pause();});heartbeat(e.target);}},true);
 for(const event of ['pause','ended'])document.addEventListener(event,e=>{if(e.target.tagName==='VIDEO')heartbeat(e.target,true);},true);
 setInterval(()=>document.querySelectorAll('video').forEach(v=>heartbeat(v)),5000);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)document.querySelectorAll('video').forEach(v=>v.pause());});
}
