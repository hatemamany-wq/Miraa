const LIMIT=64*1024*1024;
export function createBrandAudio(){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio||!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)throw Error('المتصفح لا يدعم تجهيز الفيديو؛ حدّث المتصفح ثم أعد المحاولة.');
 const audio=new Audio();audio.resume().catch(()=>{});return audio;
}
export function paintBrand(ctx,video,logo,author){
 const w=ctx.canvas.width,h=ctx.canvas.height,s=Math.min(w/video.videoWidth,h/video.videoHeight),unit=Math.min(w,h)/480;
 ctx.save();ctx.fillStyle='#090f1d';ctx.fillRect(0,0,w,h);
 ctx.drawImage(video,(w-video.videoWidth*s)/2,(h-video.videoHeight*s)/2,video.videoWidth*s,video.videoHeight*s);
 const x=w*.86,y=h*.14,max=Math.min(w*.36,160*unit);
 ctx.direction='rtl';ctx.textAlign='right';ctx.textBaseline='top';ctx.lineJoin='round';
 ctx.strokeStyle='rgba(0,0,0,.65)';ctx.lineWidth=2.5*unit;
 ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=2*unit;ctx.shadowOffsetY=unit;
 ctx.font=`bold ${22*unit}px sans-serif`;ctx.strokeText('مرآة',x,y);ctx.fillStyle='#72ded0';ctx.fillText('مرآة',x,y);
 let name=String(author||'عضو مرآة').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim().slice(0,80)||'عضو مرآة';
 let size=13*unit;ctx.font=`bold ${size}px sans-serif`;
 while(ctx.measureText(name).width>max&&size>11*unit){size-=unit;ctx.font=`bold ${size}px sans-serif`;}
 const letters=Array.from(name);while(letters.length>1&&ctx.measureText(name).width>max){letters.pop();name=letters.join('')+'…';}
 ctx.strokeText(name,x,y+29*unit);ctx.fillStyle='#fff';ctx.fillText(name,x,y+29*unit);ctx.restore();
}
export async function brandVideoFile(file,{author,logo,audio,signal,onProgress=()=>{}}){
 let url,stream,recorder,timer,deadline,source,silent,video;
 const cancelled=()=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
 const wait=(event,ready)=>new Promise((resolve,reject)=>{
  const clean=()=>{clearTimeout(timeout);video.removeEventListener(event,ok);video.removeEventListener('error',bad);signal?.removeEventListener('abort',abort);};
  const ok=()=>{clean();resolve();},bad=()=>{clean();reject(Error('تعذر قراءة ملف الفيديو'));},abort=()=>{clean();reject(new DOMException('Cancelled','AbortError'));};
  const timeout=setTimeout(bad,20000);video.addEventListener(event,ok,{once:true});video.addEventListener('error',bad,{once:true});signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)abort();else if(ready())ok();
 });
 try{
  cancelled();
  const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t));
  if(!type)throw Error('تصدير MP4 غير مدعوم في هذا المتصفح.');
  video=document.createElement('video');video.playsInline=true;video.muted=false;video.preload='auto';
  video.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:.01;pointer-events:none';document.body.append(video);
  url=URL.createObjectURL(file);video.src=url;
  source=audio.createMediaElementSource(video);const destination=audio.createMediaStreamDestination();source.connect(destination);
  silent=audio.createGain();silent.gain.value=0;source.connect(silent);silent.connect(audio.destination);
  const primed=video.play();primed.catch(()=>{});
  await Promise.all([wait('loadeddata',()=>video.readyState>=2),primed]);video.pause();cancelled();
  if(!Number.isFinite(video.duration)||video.duration<=0||video.duration>185)throw Error('مدة الفيديو غير صالحة للتجهيز');
  if(video.currentTime>0){const seeking=wait('seeked',()=>!video.seeking&&video.currentTime===0);video.currentTime=0;await seeking;}
  const scale=Math.min(1,720/video.videoWidth,1280/video.videoHeight),canvas=document.createElement('canvas');
  canvas.width=Math.max(2,Math.floor(video.videoWidth*scale/2)*2);canvas.height=Math.max(2,Math.floor(video.videoHeight*scale/2)*2);
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('تعذر تجهيز صورة الفيديو');
  await audio.resume();if(audio.state!=='running')throw Error('اضغط مشاركة الفيديو مرة أخرى لتفعيل معالجة الصوت.');
  paintBrand(ctx,video,null,author);stream=canvas.captureStream(25);for(const track of destination.stream.getAudioTracks())stream.addTrack(track);
  recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2200000,audioBitsPerSecond:128000});
  const chunks=[];let bytes=0;
  const result=new Promise((resolve,reject)=>{
   let failed=false;
   const finishError=error=>{if(failed)return;failed=true;reject(error);if(recorder.state!=='inactive')recorder.stop();};
   const abort=()=>finishError(new DOMException('Cancelled','AbortError'));
   signal?.addEventListener('abort',abort,{once:true});
   recorder.ondataavailable=e=>{if(!failed&&e.data.size){bytes+=e.data.size;if(bytes>LIMIT)return finishError(Error('حجم الفيديو أكبر من حد المشاركة'));chunks.push(e.data);}};
   recorder.onerror=()=>finishError(Error('تعذرت معالجة الفيديو؛ أبقِ الصفحة مفتوحة وأعد المحاولة.'));
   recorder.onstop=()=>{signal?.removeEventListener('abort',abort);if(failed)return;if(!bytes)return reject(Error('تعذر إنشاء ملف الفيديو'));resolve(new File(chunks,'miraa-video.mp4',{type:'video/mp4'}));};
   video.onended=()=>{paintBrand(ctx,video,null,author);if(recorder.state!=='inactive')recorder.stop();};
   video.onerror=()=>finishError(Error('تعذر تشغيل الفيديو أثناء التجهيز'));
   deadline=setTimeout(()=>finishError(Error('توقف التجهيز؛ أبقِ الصفحة مفتوحة وأعد المحاولة.')),video.duration*1000+30000);
   timer=setInterval(()=>{paintBrand(ctx,video,null,author);onProgress(Math.min(99,Math.floor(video.currentTime/video.duration*100)));},40);
   if(signal?.aborted){abort();return;}recorder.start(1000);video.play().catch(finishError);
  });
  const output=await result;cancelled();onProgress(100);return output;
 }finally{
  clearInterval(timer);clearTimeout(deadline);video?.pause();if(recorder&&recorder.state!=='inactive')recorder.stop();stream?.getTracks().forEach(t=>t.stop());source?.disconnect();silent?.disconnect();video?.remove();if(url)URL.revokeObjectURL(url);if(audio&&audio.state!=='closed')await audio.close().catch(()=>{});
 }
}
