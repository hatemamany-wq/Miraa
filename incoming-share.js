const KEY='miraa.incoming.video.v1';
const MAX=12000;
export function sharedUrl(value){
 const text=String(value||'').trim();if(!text||text.length>MAX)return null;
 const candidates=text.match(/https?:\/\/[^\s<>"\u0000-\u001f]+/gi)||[];
 for(let raw of candidates){raw=raw.replace(/[)،،。؛;!?]+$/u,'');try{const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)continue;return u.href;}catch{}}
 return null;
}
export function incomingFromLocation(href){
 try{const u=new URL(href),hash=new URLSearchParams(u.hash.slice(1));for(const p of [hash,u.searchParams])for(const key of ['share','url','text']){const raw=p.get(key);if(raw){const url=sharedUrl(raw);if(url)return {url,title:String(p.get('title')||'').slice(0,160)};}}
 return null;}catch{return null;}
}
// Use official players; a shared website URL is never treated as a video file.
export function incomingPlayer(value){
 const clean=sharedUrl(value);if(!clean)return null;
 const u=new URL(clean),host=u.hostname.toLowerCase(),is=(domain)=>host===domain||host.endsWith('.'+domain);
 if(u.protocol!=='https:')return null;
 if(/\.(mp4|m4v|mov|webm)$/i.test(u.pathname))return {type:'video',src:u.href,provider:'فيديو مباشر'};
 if(is('facebook.com')&&(/\/(?:videos|reel|share\/(?:r|v))\//.test(u.pathname)||((u.pathname==='/watch/'||u.pathname==='/watch'||u.pathname==='/video.php')&&u.searchParams.has('v')))){
  const player=new URL('https://www.facebook.com/plugins/video.php');player.searchParams.set('href',u.href);player.searchParams.set('show_text','false');player.searchParams.set('width','500');
  return {type:'iframe',src:player.href,provider:'فيسبوك'};
 }
 if(is('youtube.com')||host==='youtu.be'){
  const id=host==='youtu.be'?u.pathname.split('/')[1]:u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|embed|live)\/([-_a-zA-Z0-9]{11})(?:\/|$)/)?.[1];
  if(/^[-_a-zA-Z0-9]{11}$/.test(id||''))return {type:'iframe',src:'https://www.youtube.com/embed/'+id+'?playsinline=1',provider:'يوتيوب'};
 }
 if(is('tiktok.com')){const id=u.pathname.match(/\/(?:video|player\/v1)\/(\d{10,25})(?:\/|$)/)?.[1];if(id)return {type:'iframe',src:'https://www.tiktok.com/player/v1/'+id+'?controls=1&autoplay=0',provider:'تيك توك'};}
 return null;
}
export function installIncomingShare({onPause=()=>{},onPublish=null}={}){
 let dialog=null,saved=null;
 let submitting=false;
 const read=()=>{try{const d=JSON.parse(sessionStorage.getItem(KEY)||'null');return d&&Date.now()-d.savedAt<86400000&&sharedUrl(d.url)?d:null;}catch{return null;}};
 const persist=d=>{window.MIRAA_HAS_INCOMING=!!d;saved=d?{...d,operationId:d.operationId||crypto.randomUUID()}:null;try{if(d)sessionStorage.setItem(KEY,JSON.stringify({...saved,savedAt:Date.now()}));else sessionStorage.removeItem(KEY);}catch{}};
 const scrub=()=>{try{const u=new URL(location.href);for(const k of ['share','url','text','title','receive'])u.searchParams.delete(k);const h=new URLSearchParams(u.hash.slice(1));if(['share','url','text','receive'].some(k=>h.has(k)))u.hash='';history.replaceState(null,'',u.href);}catch{}};
 function open(incoming){
  if(incoming)persist(incoming);dialog?.close();onPause();
  const d=document.createElement('dialog');dialog=d;d.id='miraa-incoming-share';d.dir='rtl';d.style.cssText='width:min(560px,96vw);max-height:92dvh;overflow:auto;background:#0f1c35;color:white;border:1px solid #45e1cb;border-radius:18px;padding:14px;box-sizing:border-box';
  d.innerHTML='<header style="display:flex;align-items:center;justify-content:space-between;gap:12px"><h2 style="margin:0;font-size:20px">الفيديو المستلَم</h2><button class="btn alt" data-close aria-label="إغلاق الفيديو">إغلاق</button></header><form data-entry><label for="incomingVideoUrl">رابط الفيديو</label><textarea id="incomingVideoUrl" class="field" dir="ltr" maxlength="12000" placeholder="الصق الرابط هنا"></textarea><div class="actions"><button class="btn" type="submit">عرض الفيديو</button><button class="btn alt" type="button" data-paste>لصق الرابط</button></div></form><p data-status role="status" aria-live="polite"></p><div data-player style="width:100%;background:#000;border-radius:12px;overflow:hidden" hidden></div><div class="actions" data-publish-area hidden><button class="btn" data-publish>نشر في مرآة</button></div><details data-help hidden><summary style="padding:12px;cursor:pointer">إذا لم يعمل المشغّل</summary><p>التشغيل داخل مرآة يعتمد على سماح المصدر بتضمين الفيديو. المحتوى الخاص أو المحذوف أو المحظور من التضمين لا يعمل هنا.</p><a class="btn alt" data-source target="_blank" rel="noopener noreferrer" referrerpolicy="strict-origin-when-cross-origin">فتح المصدر</a></details>';
  const input=d.querySelector('textarea'),entry=d.querySelector('form'),status=d.querySelector('[data-status]'),box=d.querySelector('[data-player]'),help=d.querySelector('[data-help]');input.value=saved?.url||'';let current='',retain=false;
  const clearPlayer=()=>{box.querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load();});box.replaceChildren();box.hidden=true;};
  function display(){
   const url=sharedUrl(input.value);if(!url){entry.hidden=false;status.textContent='الصق رابط الفيديو الذي تريد مشاهدته.';clearPlayer();help.hidden=true;return;}
   persist({url,title:saved?.title||'',...(saved?.url===url?{operationId:saved.operationId}:{})});input.value=url;d.querySelector('[data-source]').href=url;help.hidden=false;
   d.querySelector('[data-publish-area]').hidden=true;
   if(current===url&&box.childElementCount){d.querySelector('[data-publish-area]').hidden=!onPublish;return;}
   clearPlayer();current=url;const player=incomingPlayer(url);
   if(!player){entry.hidden=false;status.textContent='تم استلام الرابط، لكن لا يتوفر له مشغّل مدعوم داخل مرآة. استخدم الرابط الكامل للفيديو إن كان مختصرًا.';help.open=true;return;}
   entry.hidden=true;box.hidden=false;d.querySelector('[data-publish-area]').hidden=!onPublish;box.style.height='min(64dvh,640px)';box.style.minHeight='220px';status.textContent='اضغط زر التشغيل داخل مشغّل '+player.provider+'.';
   if(player.type==='video'){
    const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='metadata';video.src=player.src;video.style.cssText='width:100%;height:100%;object-fit:contain';video.addEventListener('error',()=>{status.textContent='تعذر تشغيل الفيديو من المصدر.';help.open=true;},{once:true});box.append(video);
   }else{
    const frame=document.createElement('iframe');frame.title='الفيديو المستلَم — '+player.provider;frame.src=player.src;frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox');frame.style.cssText='display:block;width:100%;height:100%;border:0';frame.addEventListener('error',()=>{status.textContent='تعذر تحميل مشغّل المصدر.';help.open=true;},{once:true});box.append(frame);
   }
  }
  entry.onsubmit=e=>{e.preventDefault();display();};
  d.querySelector('[data-paste]').onclick=async()=>{try{input.value=await navigator.clipboard.readText();display();}catch{input.focus();status.textContent='اضغط مطولًا داخل الخانة واختر «لصق»، ثم «عرض الفيديو».';}};
  d.querySelector('[data-publish]').onclick=async()=>{
   if(submitting||!onPublish||!saved)return;
   submitting=true;const post=d.querySelector('[data-publish]'),close=d.querySelector('[data-close]');post.disabled=close.disabled=true;status.textContent='جارٍ نشر الفيديو في مرآة…';
   try{const result=await onPublish({...saved});if(result?.needsAccount){retain=true;d.close();}else if(result?.published){persist(null);d.close();}else status.textContent='لم يتم النشر؛ أكمل بيانات حسابك وأعد المحاولة.';}
   catch(error){status.textContent='لم يتم النشر: '+error.message;}
   finally{submitting=false;if(d.open)post.disabled=close.disabled=false;}
  };
  d.addEventListener('cancel',e=>{if(submitting)e.preventDefault();});
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.addEventListener('close',()=>{clearPlayer();d.remove();if(dialog===d){if(!retain)persist(null);dialog=null;}},{once:true});document.body.append(d);d.showModal();if(input.value)display();
 }
 function check(){const incoming=incomingFromLocation(location.href),u=new URL(location.href),h=new URLSearchParams(u.hash.slice(1));if(incoming||u.searchParams.has('receive')||h.has('receive')){scrub();open(incoming);}}
 saved=read();window.MIRAA_HAS_INCOMING=!!saved;window.addEventListener('hashchange',check);check();window.MIRAA_OPEN_INCOMING=()=>open();if(saved&&!dialog)open(saved);
 return {open:()=>open(),dispose(){dialog?.close();window.removeEventListener('hashchange',check);delete window.MIRAA_OPEN_INCOMING;}};
}
