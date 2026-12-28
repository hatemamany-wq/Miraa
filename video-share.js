import {createBrandAudio,brandVideoFile} from './video-brand.js?v=brand2';
const MAX=64*1024*1024;
export function videoLink(id,base=window.MIRAA_PUBLIC_URL||location.href){let u;try{u=new URL(base);if(!['https:','http:'].includes(u.protocol))throw Error();}catch{u=new URL('https://hatemamany-wq.github.io/Miraa/');}u.search='';u.hash='video='+encodeURIComponent(id);return u.href;}
export function linkedVideo(hash=location.hash){try{return new URLSearchParams(hash.replace(/^#/, '')).get('video');}catch{return null;}}

export async function fetchShareResponse(video,user,signal,fetcher=fetch){
 const publicWeb=typeof location!=='undefined'&&location.protocol==='https:'&&location.hostname==='hatemamany-wq.github.io';
 if(publicWeb){
  let guid=null;
  try{
   const u=new URL(video.url);
   const m=u.pathname.match(/^\/(?:play|embed)\/853352\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/?$/i);
   if(u.protocol==='https:'&&u.hostname==='player.mediadelivery.net'&&m)guid=m[1];
  }catch{}
  if(guid){
   for(const quality of ['480p','360p','720p','1080p','240p']){
    try{
     const response=await fetcher(
      `https://vz-b7cc63a5-ed8.b-cdn.net/${guid}/play_${quality}.mp4`,
      {
       signal,
       mode:'cors',
       credentials:'omit',
       redirect:'error',
       referrerPolicy:'origin'
      }
     );
     if(response.ok&&response.headers.get('Content-Type')?.startsWith('video/mp4'))return response;
     await response.body?.cancel();
     if(response.status!==404)break;
    }catch(error){
     if(error.name==='AbortError')throw error;
     break;
    }
   }
  }
 }
 const endpoint=window.MIRAA_LAUNCH_CONFIG?.mediaGateway;
 if(!endpoint)throw Error('استضافة مشاركة الفيديو غير مربوطة');
 const token=await user.getIdToken();
 return fetcher(new URL('/share/video',endpoint),{
  method:'POST',
  headers:{
   Authorization:`Bearer ${token}`,
   'Content-Type':'application/json'
  },
  body:JSON.stringify({id:video.id}),
  signal
 });
}

export async function prepareVideoFile(video,user,signal,onProgress=()=>{}){
 const r=await fetchShareResponse(video,user,signal);
 if(!r.ok){const error=await r.json().catch(()=>({}));throw Error(error.error||'تعذر تجهيز الفيديو');}
 if(!r.headers.get('Content-Type')?.startsWith('video/mp4'))throw Error('لم تصل نسخة فيديو صالحة');
 const chunks=[],reader=r.body.getReader();let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();throw Error('نسخة الفيديو كبيرة للمشاركة المباشرة');}chunks.push(value);onProgress(size);}
 if(!size)throw Error('وصل ملف فيديو فارغ');
 return new File(chunks,'miraa-video.mp4',{type:'video/mp4'});
}
export function openVideoShare(video,{user,logo}){
 document.querySelector('#miraa-video-share')?.close();
 window.MIRAA_SHARE_OPEN=true;window.dispatchEvent(new Event('miraa:share-visibility'));
 document.querySelectorAll('audio').forEach(a=>a.pause());
 const dialog=document.createElement('dialog');dialog.id='miraa-video-share';dialog.dir='rtl';dialog.style.cssText='width:min(620px,94vw);max-height:90dvh;overflow:auto;background:#0f1c35;color:white;border:1px solid #36516e;border-radius:18px;padding:20px';
 const heading=document.createElement('h2');heading.textContent='مشاركة الفيديو';dialog.append(heading);
 const title=document.createElement('p');title.textContent=`${video.title||'فيديو'} — ${video.author||'عضو مرآة'}`;dialog.append(title);
 const preview=document.createElement('video');preview.controls=true;preview.playsInline=true;preview.preload='metadata';preview.setAttribute('controlsList','nodownload');preview.style.cssText='width:100%;max-height:50dvh;background:#000;border-radius:12px';preview.hidden=true;dialog.append(preview);
 const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');dialog.append(status);
 const actions=document.createElement('div');actions.className='actions';dialog.append(actions);
 const share=document.createElement('button');share.className='btn';share.textContent='مشاركة الفيديو';share.disabled=true;actions.append(share);
 const close=document.createElement('button');close.className='btn ghost';close.textContent='إغلاق';actions.append(close);
 let raw=null,file=null,url=null,working=false;
 const controller=new AbortController();
 const active=()=>dialog.open&&!controller.signal.aborted;
 dialog.addEventListener('close',()=>{controller.abort();preview.pause();preview.removeAttribute('src');preview.load();if(url)URL.revokeObjectURL(url);raw=file=null;dialog.remove();window.MIRAA_SHARE_OPEN=false;window.dispatchEvent(new Event('miraa:share-visibility'));},{once:true});close.onclick=()=>dialog.close();
 const load=async()=>{
  working=true;share.disabled=true;status.textContent='جارٍ تجهيز ملف المشاركة…';
  try{
   const next=await prepareVideoFile(video,user,controller.signal,n=>{if(active())status.textContent=`جارٍ تحميل ملف المشاركة: ${(n/1048576).toFixed(1)} ميجابايت`;});
   if(!active())return;raw=next;status.textContent='اضغط مشاركة الفيديو لتثبيت علامة مرآة واسم صاحب العمل. أبقِ الصفحة مفتوحة أثناء التجهيز.';
  }catch(error){if(active()&&error.name!=='AbortError')status.textContent=error.message;}
  finally{working=false;if(active())share.disabled=false;}
 };
 share.onclick=async()=>{
  if(working||!active())return;
  if(file){
   preview.pause();share.disabled=true;
   try{
    if(window.MIRAA_SHARE_FILE)await window.MIRAA_SHARE_FILE(file,{});
    else if(navigator.share&&navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});
    else throw Error('هذا المتصفح لا يدعم مشاركة ملفات الفيديو. افتح مرآة في متصفح محدث يدعم مشاركة الملفات.');
    if(active())status.textContent='تم إرسال الملف إلى خيارات المشاركة.';
   }catch(error){if(active())status.textContent=error.name==='AbortError'?'الفيديو جاهز؛ يمكنك اختيار المشاركة مرة أخرى.':error.message;}
   finally{if(active())share.disabled=false;}
   return;
  }
  if(!raw){await load();return;}
  working=true;share.disabled=true;let audio=null;
  try{
   audio=createBrandAudio();
   const next=await brandVideoFile(raw,{author:video.author,logo,audio,signal:controller.signal,onProgress:n=>{if(active())status.textContent=`تجهيز علامة مرآة واسم صاحب العمل: ${n}% — أبقِ الصفحة مفتوحة`;}});
   if(!active())return;file=next;raw=null;url=URL.createObjectURL(file);preview.src=url;preview.hidden=false;
   status.textContent='الفيديو جاهز بالاسم وعلامة مرآة. اضغط مشاركة الفيديو لفتح التطبيقات.';
  }catch(error){if(active()&&error.name!=='AbortError')status.textContent=error.message;}
  finally{if(audio&&audio.state!=='closed')await audio.close().catch(()=>{});working=false;if(active())share.disabled=false;}
 };
 document.body.append(dialog);dialog.showModal();void load();
}
