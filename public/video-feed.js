import {incomingPlayer} from './incoming-share.js?v=publish1';
export function bunnyFileChoices(value){
 try{
  const u=new URL(value),m=u.pathname.match(/^\/(?:play|embed)\/853352\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/?$/i);
  if(u.protocol!=='https:'||u.hostname!=='player.mediadelivery.net'||!m)return [];
  return ['720p','480p'].map(q=>`https://vz-b7cc63a5-ed8.b-cdn.net/${m[1]}/play_${q}.mp4`);
 }catch{return [];}
}
// Two persistent slots. Only the visible clip and its next neighbour have sources.
const BUNNY_ORIGIN='https://player.mediadelivery.net';
export function mountVideoFeed(root){
 const feed=root.querySelector('.video-feed');if(!feed)return ()=>{};
 const cards=[...feed.querySelectorAll('.video-card')];if(!cards.length)return ()=>{};
 const clips=cards.map(card=>{
     const m=card.querySelector('iframe.bunny-player,iframe.external-player,video'),original=m?.dataset.feedSrc||m?.getAttribute('src')||'',embedded=m?.tagName==='IFRAME',external=m?.classList.contains('external-player')&&incomingPlayer(m.dataset.sourceUrl)?.src===original,choices=embedded&&!external?bunnyFileChoices(original):[];
     const clip={card,src:choices[0]||original,bunny:embedded&&!external&&!choices.length,external,original,choices,quality:0,id:m?.dataset.videoId||card.querySelector('[data-action^="shareVideo:"]')?.dataset.action.slice(11)||''};m?.remove();return clip;
    });
 let current=-1,dead=false,raf=0,wantSound=false,blocked=false,serial=0,queuedAdvance=null;
 const active=()=>!dead&&!document.hidden&&window.MIRAA_NATIVE_ACTIVE!==false&&!window.MIRAA_AD_OPEN&&!window.MIRAA_SHARE_OPEN;
 const button=document.createElement('button');button.type='button';button.className='feed-sound';feed.before(button);
 const label=()=>{button.textContent=blocked?'🔇 اضغط لتشغيل الصوت':wantSound?'🔊 كتم الصوت':'🔇 تشغيل الصوت';button.setAttribute('aria-label',button.textContent);};label();
 const slots=Array.from({length:Math.min(2,cards.length)},()=>{const el=document.createElement('div');el.className='feed-player-slot';feed.append(el);return {el,index:-1,version:0,ready:false,iframe:null,video:null,src:'',fallback:false};});
 const send=(s,method,value,listener)=>{if(!s.iframe||!s.ready||!clips[s.index]?.bunny)return;const msg={context:'player.js',version:'0.0.11',method};if(value!==undefined)msg.value=value;if(listener)msg.listener=listener;s.iframe.contentWindow?.postMessage(JSON.stringify(msg),BUNNY_ORIGIN);};
 const pause=s=>{if(s.video&&!s.video.hidden)s.video.pause();if(clips[s.index]?.external)s.iframe?.removeAttribute('src');else send(s,'pause');};
 const play=s=>{if(!s||!active()||s.index!==current)return;const audible=wantSound&&!s.fallback;
  if(clips[s.index].external){if(s.iframe&&s.iframe.getAttribute('src')!==s.src)s.iframe.src=s.src;}
  else if(clips[s.index].bunny){send(s,audible?'unmute':'mute');send(s,'play');}
  else if(s.video){s.video.muted=!audible;const version=s.version;s.video.play()?.catch(()=>{if(dead||s.version!==version||s.index!==current)return;if(audible){s.fallback=true;blocked=true;label();play(s);}else{blocked=true;label();}});}
 };
 const position=s=>{if(s.index<0)return;const card=cards[s.index];s.el.style.top=card.offsetTop+'px';s.el.style.height=card.offsetHeight+'px';s.el.style.opacity=s.index===current?'1':'0';s.el.style.pointerEvents=s.index===current?'auto':'none';s.el.setAttribute('aria-hidden',String(s.index!==current));if(s.iframe)s.iframe.tabIndex=s.index===current?0:-1;if(s.video)s.video.tabIndex=s.index===current?0:-1;};
 function finished(s){if(typeof window.MIRAA_REQUEST_AD==='function'){const index=current,version=s.version;pause(s);Promise.resolve(window.MIRAA_REQUEST_AD('video')).catch(()=>{}).then(()=>{if(!dead&&current===index&&s.version===version){if(active())advance(s);else queuedAdvance={s,index,version};}});}else advance(s);}
 function advance(s){if(!active()||s.index!==current)return;const next=(current+1)%cards.length;if(next===current){if(clips[current].bunny)send(s,'setCurrentTime',0);else s.video.currentTime=0;play(s);return;}activate(next);feed.scrollTo({top:cards[next].offsetTop,behavior:'instant'});}
 function assign(s,index){
  if(s.index===index)return;pause(s);s.index=index;s.version++;s.ready=false;s.fallback=false;s.token='miraa-'+(++serial);const clip=clips[index];position(s);
  if(clip.external){
   if(s.video){s.video.pause();s.video.removeAttribute('src');s.video.load();s.video.hidden=true;}
   if(s.iframe){s.iframe.remove();s.iframe=null;}
   s.iframe=document.createElement('iframe');s.iframe.className='external-player';s.iframe.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';s.iframe.allowFullscreen=true;s.iframe.referrerPolicy='strict-origin-when-cross-origin';s.iframe.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox');s.iframe.title=clip.card.querySelector('.video-title')?.textContent||'فيديو مشارَك';s.iframe.style.cssText='display:block;width:100%;height:100%;border:0;background:#000';s.el.append(s.iframe);s.src=clip.src;s.ready=true;
  }else if(clip.bunny){
   if(s.iframe?.classList.contains('external-player')){s.iframe.remove();s.iframe=null;}

   if(s.video){s.video.pause();s.video.removeAttribute('src');s.video.load();s.video.hidden=true;}
   if(!s.iframe){s.iframe=document.createElement('iframe');s.iframe.className='bunny-player';s.iframe.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';s.iframe.allowFullscreen=true;s.iframe.referrerPolicy='strict-origin-when-cross-origin';s.iframe.loading='eager';s.el.append(s.iframe);}
   const u=new URL(clip.src);u.searchParams.set('autoplay','false');u.searchParams.set('muted','true');u.searchParams.set('preload','true');u.searchParams.set('loop','false');u.searchParams.set('miraaSlot',s.token);
   s.src=u.href;s.iframe.hidden=false;s.iframe.title=clip.card.querySelector('.video-title')?.textContent||'فيديو مرآة';s.iframe.src=s.src;
  }else{
   if(s.iframe){s.iframe.hidden=true;s.iframe.removeAttribute('src');}
   if(!s.video){s.video=document.createElement('video');s.video.controls=false;s.video.setAttribute('role','button');s.video.setAttribute('aria-label','تشغيل الفيديو أو إيقافه');s.video.playsInline=true;s.video.setAttribute('playsinline','');s.video.preload='auto';s.video.loop=false;s.el.append(s.video);
    const toggle=()=>{if(s.index!==current||!active())return;if(s.video.paused)play(s);else pause(s);};
    s.video.addEventListener('click',toggle);s.video.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle();}});
    s.video.addEventListener('error',()=>{
     if(dead||s.index<0||s.video.hidden)return;const index=s.index,clip=clips[index];if(!clip.choices?.length||clip.bunny)return;
     if(clip.quality+1<clip.choices.length){clip.src=clip.choices[++clip.quality];s.video.src=clip.src;s.video.load();if(index===current)play(s);return;}
     clip.bunny=true;clip.src=clip.original;s.index=-1;assign(s,index);if(index===current)play(s);
    });
    s.video.addEventListener('ended',()=>finished(s));s.video.addEventListener('timeupdate',()=>{if(s.index===current&&active()&&!s.video.paused)window.dispatchEvent(new CustomEvent('miraa:video-progress',{detail:{id:clips[s.index].id||clips[s.index].src,seconds:s.video.currentTime}}));});s.video.addEventListener('play',()=>{if(s.index!==current||!active())s.video.pause();});}
   s.video.hidden=false;s.video.muted=true;s.video.dataset.videoId=clip.id;s.video.src=clip.src;s.video.load();s.ready=true;
  }
  position(s);
 }
 function activate(index){
  if(dead||index===current)return;slots.forEach(pause);current=index;blocked=false;label();button.hidden=!!clips[index].external;
  const chosen=slots.find(s=>s.index===index)||slots.find(s=>s.index!==(index+1)%cards.length)||slots[0];assign(chosen,index);position(chosen);play(chosen);
  if(cards.length>1){const neighbour=slots.find(s=>s!==chosen);assign(neighbour,(index+1)%cards.length);}
  slots.forEach(position);
 }
 const message=e=>{
  if(dead||e.origin!==BUNNY_ORIGIN)return;const s=slots.find(s=>s.iframe?.contentWindow===e.source);if(!s||!clips[s.index]?.bunny)return;
  let data;try{data=typeof e.data==='string'?JSON.parse(e.data):e.data;}catch{return;}if(data?.context!=='player.js')return;
  if(data.event==='ready'){
   if(data.value?.src!==s.src||s.ready)return;s.ready=true;
   for(const event of ['ended','play','pause','error','timeupdate'])send(s,'addEventListener',event,s.token+'-'+event);
   if(s.index===current)play(s);else pause(s);return;
  }
  if(!s.ready||data.listener!==s.token+'-'+data.event)return;
  if(data.event==='ended')finished(s);
  if(data.event==='timeupdate'&&s.index===current&&active())window.dispatchEvent(new CustomEvent('miraa:video-progress',{detail:{id:clips[s.index].id||clips[s.index].src,seconds:Number(data.value?.seconds)}}));
  if(data.event==='play'&&(s.index!==current||!active()))pause(s);
  if(data.event==='error'&&s.index===current&&Number(data.value?.code)===5&&!s.fallback){s.fallback=true;blocked=true;label();play(s);}
 };
 const choose=()=>{raf=0;if(dead)return;const bounds=feed.getBoundingClientRect();let best=-1,largest=0;
  cards.forEach((card,i)=>{const r=card.getBoundingClientRect(),height=Math.max(0,Math.min(r.bottom,bounds.bottom)-Math.max(r.top,bounds.top));if(height>largest){best=i;largest=height;}});
  if(best>=0)activate(best);slots.forEach(position);
 };
 const scroll=()=>{if(!raf)raf=requestAnimationFrame(choose);};
 const visibility=()=>{if(!active())slots.forEach(pause);else if(queuedAdvance){const q=queuedAdvance;queuedAdvance=null;if(current===q.index&&q.s.version===q.version)advance(q.s);}else play(slots.find(s=>s.index===current));};
 button.onclick=()=>{
  wantSound=blocked||!wantSound;blocked=false;label();
  // Touch both persistent media elements during the user gesture. The warm slot
  // stays muted and is paused immediately; this never guarantees iOS permission.
  for(const s of slots){s.fallback=false;if(s.index===current)continue;
   if(s.video&&!s.video.hidden){s.video.muted=true;s.video.play()?.catch(()=>{});s.video.pause();}
   if(s.ready&&clips[s.index]?.bunny){send(s,'mute');send(s,'play');send(s,'pause');}
  }
  play(slots.find(s=>s.index===current));
 };
 window.addEventListener('message',message);feed.addEventListener('scroll',scroll,{passive:true});window.addEventListener('resize',scroll);document.addEventListener('visibilitychange',visibility);window.addEventListener('miraa:native-active',visibility);window.addEventListener('miraa:ad-visibility',visibility);window.addEventListener('miraa:share-visibility',visibility);
 const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(scroll):null;resizeObserver?.observe(feed);
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(scroll,{root:feed,threshold:[0,.5,.75,1]}):null;cards.forEach(card=>observer?.observe(card));
 choose();
 return ()=>{if(dead)return;slots.forEach(pause);dead=true;cancelAnimationFrame(raf);observer?.disconnect();resizeObserver?.disconnect();window.removeEventListener('message',message);window.removeEventListener('resize',scroll);feed.removeEventListener('scroll',scroll);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('miraa:native-active',visibility);window.removeEventListener('miraa:ad-visibility',visibility);window.removeEventListener('miraa:share-visibility',visibility);button.remove();slots.forEach(s=>{if(s.video){s.video.removeAttribute('src');s.video.load();}s.iframe?.removeAttribute('src');s.el.remove();});};
}
