// Share cards are generated locally; no database writes or additional storage.
export function storyLink(id, base=window.MIRAA_PUBLIC_URL||location.href){let url;try{url=new URL(base);if(!['http:','https:'].includes(url.protocol))throw Error();}catch{url=new URL('https://hatemamany-wq.github.io/Miraa/');}url.search='';url.hash='story='+encodeURIComponent(id);return url.href}
export function linkedStory(hash=location.hash){try{return new URLSearchParams(hash.replace(/^#/, '')).get('story')}catch{return null}}
function image(src){return new Promise((resolve,reject)=>{const im=new Image();im.crossOrigin='anonymous';const timer=setTimeout(()=>reject(Error('تعذر تحميل الصورة. تحقق من اتصالك وحاول مجددًا.')),15000);im.onload=()=>{clearTimeout(timer);resolve(im)};im.onerror=()=>{clearTimeout(timer);reject(Error('تعذر تحميل الغلاف أو شعار مرآة. يمكنك مشاركة الرابط الآن.'))};im.src=src})}
function contain(ctx,im,x,y,w,h){const scale=Math.min(w/im.width,h/im.height);const dw=im.width*scale,dh=im.height*scale;ctx.drawImage(im,x+(w-dw)/2,y+(h-dh)/2,dw,dh)}
function lines(ctx,text,x,y,width,lineHeight,maxLines){const words=String(text||'').trim().split(/\s+/);let line='',row=0;for(let i=0;i<words.length;i++){const next=line?line+' '+words[i]:words[i];if(ctx.measureText(next).width>width&&line){if(row===maxLines-1){let end=line+'…';while(ctx.measureText(end).width>width&&line){line=line.slice(0,-1);end=line+'…'}ctx.fillText(end,x,y+row*lineHeight);return}ctx.fillText(line,x,y+row*lineHeight);row++;line=words[i]}else line=next}ctx.fillText(line,x,y+row*lineHeight)}
export async function buildCard(story,excerpt,logo){
 const brand=await image(logo);
 const cover=story.cover?await image(story.cover).catch(()=>brand):brand;
 if(document.fonts?.ready)await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,1500))]);
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#0a1124';ctx.fillRect(0,0,1200,630);ctx.fillStyle='#0f1c35';ctx.fillRect(20,20,1160,590);ctx.fillStyle='#45e1cb';ctx.fillRect(20,20,1160,5);
 contain(ctx,cover,920,85,230,385);contain(ctx,brand,40,185,180,180);
 ctx.direction='rtl';ctx.textAlign='right';ctx.fillStyle='#ffffff';ctx.font='bold 44px system-ui';lines(ctx,story.title,880,115,610,56,2);
 ctx.fillStyle='#a5b8cf';ctx.font='28px system-ui';lines(ctx,'بقلم '+(story.author||'كاتب مرآة'),880,240,610,38,2);
 ctx.fillStyle='#ffffff';ctx.font='32px system-ui';lines(ctx,excerpt,880,340,610,47,3);
 ctx.fillStyle='#45e1cb';ctx.font='bold 28px system-ui';ctx.fillText('اقرأ القصة كاملة على مرآة',880,550);
 ctx.direction='ltr';ctx.textAlign='center';ctx.font='20px system-ui';ctx.fillStyle='#a5b8cf';ctx.fillText(new URL(storyLink(story.id)).host,600,593);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('تعذر تجهيز صورة المشاركة');return blob;
}
// Send ONE image attachment. Some destinations choose the URL over the image
// when a share payload also contains link/text. Keep only the branded image.
export async function sendCard(file,nativeShare=window.MIRAA_SHARE_FILE,web=navigator){
 if(nativeShare)return nativeShare(file,{});
 if(web.canShare?.({files:[file]})&&web.share)return web.share({files:[file]});
 throw Error('IMAGE_SHARE_UNAVAILABLE');
}
export function openStoryShare(story,{logo}){
 document.querySelector('#miraa-share-dialog')?.close();document.querySelector('#miraa-share-dialog')?.remove();
 const previous=document.activeElement,dialog=document.createElement('dialog');
 dialog.id='miraa-share-dialog';dialog.dir='rtl';
 dialog.style.cssText='width:min(420px,90vw);background:#0f1c35;color:white;border:1px solid #36516e;border-radius:18px;padding:20px';
 const native=typeof window.MIRAA_SHARE_FILE==='function';
 let saved='';try{saved=localStorage.getItem('miraa.shareExcerpt.'+story.id)||''}catch{}
 const excerpt=story.shareExcerpt||saved||String(story.body||'').slice(0,180);
 dialog.innerHTML='<h2>مشاركة القصة</h2><p id="share-status" role="status" aria-live="polite">جارٍ تجهيز البطاقة…</p><div class="actions"><button class="btn" id="share-image" hidden>مشاركة</button><button class="btn alt" id="close-share">إلغاء</button></div>';
 document.body.append(dialog);dialog.showModal();
 const status=dialog.querySelector('#share-status'),share=dialog.querySelector('#share-image');
 let file=null,closed=false,busy=false;
 dialog.addEventListener('close',()=>{closed=true;dialog.remove();previous?.focus()},{once:true});
 dialog.querySelector('#close-share').onclick=()=>dialog.close();
 async function send(){
  if(closed||busy)return;
  if(!file){await prepare();return;}
  busy=true;share.disabled=true;status.textContent='جارٍ فتح المشاركة…';
  try{await sendCard(file);if(!closed)dialog.close();}
  catch(error){if(closed)return;if(error.name==='AbortError'){dialog.close();return;}
   status.textContent=error.message==='IMAGE_SHARE_UNAVAILABLE'?'جهازك أو متصفحك لا يدعم مشاركة الصور. افتح مرآة كتطبيق للمشاركة.':'تعذرت المشاركة. حاول مرة أخرى.';
   share.hidden=false;share.disabled=false;}
  finally{busy=false;}
 }
 async function prepare(){
  if(closed)return;share.hidden=true;status.textContent='جارٍ تجهيز البطاقة…';
  try{const blob=await buildCard(story,excerpt,logo);if(closed)return;
   file=new File([blob],'miraa-story.png',{type:'image/png'});
   if(native)await send();else{status.textContent='البطاقة جاهزة';share.hidden=false;share.disabled=false;}
  }catch{if(!closed){status.textContent='تعذر تجهيز البطاقة. حاول مرة أخرى.';share.hidden=false;share.disabled=false;}}
 }
 share.onclick=send;prepare();
}
