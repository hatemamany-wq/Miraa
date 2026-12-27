const LIMIT=64*1024*1024;
export function createBrandAudio(){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio||!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('هذا المتصفح لا يدعم تثبيت الاسم داخل الفيديو؛ افتح مرآة في سفاري المحدث.');
 const audio=new Audio();audio.resume().catch(()=>{});return audio;
}
export function paintBrand(ctx,video,logo,author){
 const w=480,h=854,scale=Math.min(w/video.videoWidth,h/video.videoHeight);
 ctx.fillStyle='#090f1d';ctx.fillRect(0,0,w,h);
 ctx.drawImage(video,(w-video.videoWidth*scale)/2,(h-video.videoHeight*scale)/2,video.videoWidth*scale,video.videoHeight*scale);
 const x=58,y=128,pw=364,ph=78;
 ctx.fillStyle='rgba(7,16,34,.82)';ctx.fillRect(x,y,pw,ph);
 ctx.drawImage(logo,x+pw-66,y+11,56,56);
 ctx.textAlign='right';ctx.direction='rtl';ctx.textBaseline='middle';ctx.fillStyle='#72ded0';ctx.font='bold 20px sans-serif';ctx.fillText('مرآة',x+pw-80,y+23);
 let name=String(author||'عضو مرآة').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,100),size=18;
 ctx.fillStyle='#fff';ctx.font=`bold ${size}px sans-serif`;
 while(ctx.measureText(name).width>pw-106&&size>12){size--;ctx.font=`bold ${size}px sans-serif`;}
 while(ctx.measureText(name).width>pw-106&&name.length>1)name=name.slice(0,-2)+'…';
 ctx.fillText(name,x+pw-80,y+53);
}
export async function brandVideoFile(file,{author,logo,audio,signal,onProgress=()=>{}}){
 let objectURL,stream,recorder,timer,deadline,source,silent,video;
 const cancelled=()=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
 try{
  cancelled();
  const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!type)throw Error('تصدير MP4 غير مدعوم في هذا المتصفح. استخدم سفاري المحدث.');
  video=document.createElement('video');video.playsInline=true;video.muted=false;video.preload='auto';
  video.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:.01;pointer-events:none';document.body.append(video);
  const image=new Image();image.src=logo;
  objectURL=URL.createObjectURL(file);video.src=objectURL;
  source=audio.createMediaElementSource(video);const destination=audio.createMediaStreamDestination();source.connect(destination);
  silent=audio.createGain();silent.gain.value=0;source.connect(silent);silent.connect(audio.destination);
  const primed=video.play();primed.catch(()=>{});
  const ready=(element,event)=>new Promise((resolve,reject)=>{
   const clean=()=>{element.removeEventListener(event,ok);element.removeEventListener('error',bad);signal?.removeEventListener('abort',abort);clearTimeout(timeout);};
   const ok=()=>{clean();resolve();},bad=()=>{clean();reject(Error('تعذر قراءة ملف الفيديو أو شعار مرآة'));},abort=()=>{clean();reject(new DOMException('Cancelled','AbortError'));};
   const timeout=setTimeout(bad,20000);element.addEventListener(event,ok,{once:true});element.addEventListener('error',bad,{once:true});signal?.addEventListener('abort',abort,{once:true});
   if(element===image&&image.complete&&image.naturalWidth)ok();
   if(element===video&&video.readyState>=2)ok();
  });
  await Promise.all([ready(video,'loadeddata'),ready(image,'load'),primed]);video.pause();video.currentTime=0;cancelled();
  if(!Number.isFinite(video.duration)||video.duration<=0||video.duration>185)throw Error('مدة الفيديو غير صالحة للتجهيز');
  const canvas=document.createElement('canvas');canvas.width=480;canvas.height=854;const ctx=canvas.getContext('2d',{alpha:false});
  await audio.resume();if(audio.state!=='running')throw Error('اضغط تجهيز الفيديو مرة أخرى لتفعيل معالجة الصوت.');
  paintBrand(ctx,video,image,author);stream=canvas.captureStream(25);
  for(const track of destination.stream.getAudioTracks())stream.addTrack(track);
  recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:1800000,audioBitsPerSecond:128000});
  const chunks=[];let bytes=0;
  const result=new Promise((resolve,reject)=>{
   const finishError=error=>{reject(error);if(recorder.state!=='inactive')recorder.stop();};
   const abort=()=>finishError(new DOMException('Cancelled','AbortError'));
   signal?.addEventListener('abort',abort,{once:true});
   recorder.ondataavailable=e=>{if(e.data.size){bytes+=e.data.size;if(bytes>LIMIT){finishError(Error('حجم الفيديو أكبر من حد المشاركة'));return;}chunks.push(e.data);}};
   recorder.onerror=()=>finishError(Error('تعذرت معالجة الفيديو؛ حاول مرة أخرى مع إبقاء الصفحة مفتوحة.'));
   recorder.onstop=()=>{signal?.removeEventListener('abort',abort);if(!bytes)return reject(Error('تعذر إنشاء ملف الفيديو'));resolve(new File(chunks,'miraa-video.mp4',{type:'video/mp4'}));};
   video.onended=()=>{paintBrand(ctx,video,image,author);if(recorder.state!=='inactive')recorder.stop();};
   video.onerror=()=>finishError(Error('تعذر تشغيل الفيديو أثناء التجهيز'));
   deadline=setTimeout(()=>finishError(Error('توقف تجهيز الفيديو؛ أبقِ الصفحة مفتوحة وأعد المحاولة.')),video.duration*1000+30000);
   timer=setInterval(()=>{paintBrand(ctx,video,image,author);onProgress(Math.min(99,Math.floor(video.currentTime/video.duration*100)));},40);
   recorder.start(1000);video.play().catch(finishError);
  });
  const output=await result;cancelled();onProgress(100);return output;
 }finally{
  clearInterval(timer);clearTimeout(deadline);video?.pause();if(recorder&&recorder.state!=='inactive')recorder.stop();stream?.getTracks().forEach(t=>t.stop());source?.disconnect();silent?.disconnect();video?.remove();if(objectURL)URL.revokeObjectURL(objectURL);await audio?.close().catch(()=>{});
 }
}
