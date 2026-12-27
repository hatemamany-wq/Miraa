import {createBrandAudio,brandVideoFile} from './video-brand.js?v=brand1';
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
 const heading=document.createElement('h2');heading.textContent='مشاركة ملف الفيديو';dialog.append(heading);
 const title=document.createElement('p');title.textContent=`${video.title||'فيديو'} — ${video.author||'عضو مرآة'}`;dialog.append(title);
 const preview=document.createElement('video');preview.controls=true;preview.playsInline=true;preview.preload='metadata';preview.style.cssText='width:100%;max-height:50dvh;background:#000;border-radius:12px';preview.hidden=true;dialog.append(preview);
 const status=document.createElement('p');status.role='status';status.setAttribute('aria-live','polite');dialog.append(status);
 const buttons=document.createElement('div');buttons.className='actions';dialog.append(buttons);
 const button=text=>{const b=document.createElement('button');b.className='btn';b.textContent=text;buttons.append(b);return b;};
 const prepare=button('تجهيز الفيديو للمشاركة'),share=button('مشاركة الفيديو بالشعار'),save=button('حفظ الفيديو'),copy=button('نسخ رابط الفيديو'),close=button('إغلاق');share.disabled=save.disabled=true;
 const brand=button('تثبيت الشعار واسم صاحب العمل');brand.disabled=true;
 const input=document.createElement('input');input.className='field';input.readOnly=true;input.value=videoLink(video.id);input.setAttribute('aria-label','رابط الفيديو');dialog.append(input);
 let file=null,url=null,controller=null,revision=0;
 dialog.addEventListener('close',()=>{revision++;controller?.abort();preview.pause();preview.removeAttribute('src');preview.load();if(url)URL.revokeObjectURL(url);dialog.remove();window.MIRAA_SHARE_OPEN=false;window.dispatchEvent(new Event('miraa:share-visibility'));},{once:true});close.onclick=()=>dialog.close();
 prepare.onclick=async()=>{const version=++revision;controller?.abort();controller=new AbortController();prepare.disabled=true;brand.disabled=true;share.disabled=save.disabled=true;status.textContent='جارٍ تجهيز ملف الفيديو المعالج…';
  try{const next=await prepareVideoFile(video,user,controller.signal,n=>{status.textContent=`جارٍ تجهيز الفيديو: ${(n/1048576).toFixed(1)} ميجابايت`;});if(version!==revision||!dialog.open)return;file=next;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(file);preview.src=url;preview.hidden=false;brand.disabled=false;status.textContent='تم تحميل الفيديو. اضغط تثبيت الشعار واسم صاحب العمل؛ يستغرق التجهيز تقريبًا مدة المقطع.';}
  catch(error){if(error.name!=='AbortError'&&version===revision)status.textContent=error.message;}
  finally{if(version===revision)prepare.disabled=false;}
 };

 brand.onclick=async()=>{
  if(!file)return;const version=++revision;let audio=null;
  prepare.disabled=brand.disabled=share.disabled=save.disabled=true;preview.pause();
  try{
   audio=createBrandAudio();
   const next=await brandVideoFile(file,{
    author:video.author,logo,audio,signal:controller.signal,
    onProgress:n=>{status.textContent=`تثبيت الشعار والاسم: ${n}% — أبقِ الصفحة مفتوحة`;}
   });
   if(version!==revision||!dialog.open)return;
   file=next;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(file);preview.src=url;preview.hidden=false;
   share.disabled=save.disabled=false;
   status.textContent='جاهز: الشعار واسم صاحب العمل داخل ملف الفيديو نفسه. راجع المعاينة ثم شاركه.';
  }catch(error){if(error.name!=='AbortError'&&version===revision)status.textContent=error.message;}
  finally{
   if(audio&&audio.state!=='closed')await audio.close().catch(()=>{});
   if(version===revision){prepare.disabled=false;brand.disabled=!share.disabled;}
  }
 };
 const download=()=>{const a=document.createElement('a');a.href=url;a.download='miraa-video.mp4';a.click();status.textContent='تم طلب حفظ الفيديو. أرفقه في المنشور من الصور أو الملفات.';};
 share.onclick=async()=>{if(!file)return;preview.pause();try{if(window.MIRAA_SHARE_FILE)await window.MIRAA_SHARE_FILE(file,{});else if(navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file]});else download();}catch(error){if(error.name!=='AbortError')status.textContent='تعذرت المشاركة المباشرة؛ استخدم حفظ الفيديو وأرفقه في المنشور.';}};
 save.onclick=async()=>{if(!file)return;preview.pause();if(window.MIRAA_SHARE_FILE){try{await window.MIRAA_SHARE_FILE(file,{});}catch(error){if(error.name!=='AbortError')status.textContent='تعذر فتح خيارات حفظ الفيديو';}}else download();};
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(input.value);status.textContent='تم نسخ رابط الفيديو؛ يمكنك لصقه مع ملف الفيديو في المنشور.';}catch{input.select();status.textContent='انسخ الرابط المحدد.';}};
 document.body.append(dialog);dialog.showModal();status.textContent='جهّز ملف الفيديو أولًا، ثم شاركه أو احفظه. نسخ الرابط وحده لا يرسل الفيديو.';
}
