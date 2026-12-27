// No ad requests on the web. Only the native Android bridge consumes these events.
export function setAdPlacement(context){
 window.MIRAA_AD_CONTEXT=context;window.dispatchEvent(new CustomEvent('miraa:ad-context',{detail:context}));
}
export function createAdPolicy(now=()=>Date.now()){
 let videos=0,seconds=0,last=-Infinity,position=null;
 return {
  progress(id,value){if(!Number.isFinite(value))return;if(position?.id===id){const delta=value-position.value;if(delta>0&&delta<=5)seconds+=delta;}position={id,value};},
  complete(){videos++;position=null;},
  due(reason){return now()-last>=60000&&(reason==='story'||videos>=4||seconds>=240);},
  displayed(){last=now();videos=0;seconds=0;},
  snapshot(){return {videos,seconds};}
 };
}
export function startNativeAds(plugin){
 const policy=createAdPolicy();let context=window.MIRAA_AD_CONTEXT||{},previous='',inFlight=false,configured=false;
 const canShow=()=>context.eligible&&context.visible&&!document.hidden&&window.MIRAA_NATIVE_ACTIVE!==false;
 async function request(reason){
  if(reason==='video')policy.complete();
  if(!configured||!canShow()||inFlight||!policy.due(reason))return false;
  inFlight=true;const audio=[...document.querySelectorAll('audio')].filter(a=>!a.paused);audio.forEach(a=>a.pause());
  window.MIRAA_AD_OPEN=true;window.dispatchEvent(new Event('miraa:ad-visibility'));
  try{const result=await plugin.show({reason});if(result?.shown)policy.displayed();return !!result?.shown;}
  catch(e){console.warn('Ad unavailable',e?.code||'network');return false;}
  finally{inFlight=false;window.MIRAA_AD_OPEN=false;window.dispatchEvent(new Event('miraa:ad-visibility'));if(!document.hidden)audio.filter(a=>a.isConnected).forEach(a=>a.play()?.catch(()=>{}));}
 }
 window.MIRAA_REQUEST_AD=request;
 const update=async e=>{
  const next=e?.detail||window.MIRAA_AD_CONTEXT||{};context=next;
  const key=`${next.section}:${next.page}:${next.id||''}`;const wasReading=previous.includes(':read:')||previous.includes(':chapter:');const reading=['read','chapter'].includes(next.page);const changed=key!==previous;previous=key;
  try{const state=await plugin.configure({eligible:!!next.eligible,visible:!!next.visible});configured=!!state.ready;
   if(window.MIRAA_AD_CONTEXT!==next)return;
   if(next.eligible&&next.section==='account'&&!document.querySelector('#adPrivacy')){const b=document.createElement('button');b.id='adPrivacy';b.className='btn';b.textContent='إعدادات خصوصية الإعلانات';b.onclick=()=>plugin.privacy().catch(()=>{});document.querySelector('#app')?.append(b);}
   if(changed&&(wasReading||reading)&&next.visible&&configured)await request('story');
  }catch(e){configured=false;console.warn('Ads not initialized',e?.code||'unavailable');}
 };
 plugin.addListener('status',s=>{if(s.ready)configured=true;}).catch(()=>{});
 window.addEventListener('miraa:ad-context',update);
 window.addEventListener('miraa:video-progress',e=>{if(canShow()&&!inFlight)policy.progress(e.detail.id,e.detail.seconds);});
 update();
}
