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
export function installIncomingShare({onFile=()=>{},onPause=()=>{}}={}){
 let dialog=null,saved=null,activeAbort=null;
 const read=()=>{try{const d=JSON.parse(sessionStorage.getItem(KEY)||'null');return d&&Date.now()-d.savedAt<86400000&&sharedUrl(d.url)?d:null;}catch{return null;}};
 const persist=d=>{saved=d;try{if(d)sessionStorage.setItem(KEY,JSON.stringify({...d,savedAt:Date.now()}));else sessionStorage.removeItem(KEY);}catch{}};
 const scrub=()=>{try{const u=new URL(location.href);for(const k of ['share','url','text','title','receive'])u.searchParams.delete(k);const h=new URLSearchParams(u.hash.slice(1));if(['share','url','text','receive'].some(k=>h.has(k)))u.hash='';history.replaceState(null,'',u.href);}catch{}};
 const message=(d,text)=>d.querySelector('[data-status]').textContent=text;
 function open(incoming){
  if(incoming)persist(incoming);dialog?.close();onPause();
  const d=document.createElement('dialog');dialog=d;d.id='miraa-incoming-share';d.dir='rtl';d.style.cssText='width:min(560px,92vw);max-height:88dvh;overflow:auto;background:#0f1c35;color:white;border:1px solid #45e1cb;border-radius:18px;padding:20px';
  d.innerHTML='<h2>استقبال فيديو</h2><p>الرابط الذي شاركته يظهر هنا. لا يُنشر أي شيء دون موافقتك.</p><label for="incomingVideoUrl">رابط الفيديو</label><textarea id="incomingVideoUrl" class="field" dir="ltr" maxlength="12000" placeholder="الصق رابط الفيديو هنا"></textarea><p data-status role="status" aria-live="polite"></p><div class="actions"><button class="btn" data-receive>استقبال الرابط</button><button class="btn alt" data-paste>لصق الرابط المنسوخ</button></div><section data-result hidden><p data-host></p><a class="btn alt" data-source target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">فتح الفيديو من المصدر</a><p class="muted">مشاركة رابط من فيسبوك أو تيك توك لا ترسل ملف الفيديو. يمكنك فتح المصدر، أو إرفاق ملف لديك حق نشره.</p><div class="actions"><button class="btn" data-file>اختيار ملف الفيديو للنشر</button><button class="btn alt" data-direct hidden>استيراد ملف الفيديو المباشر</button></div></section><div class="actions"><button class="btn alt" data-later>احتفظ به وأغلق</button><button class="btn alt" data-clear>إلغاء الاستقبال</button></div>';
  const input=d.querySelector('textarea'),result=d.querySelector('[data-result]'),direct=d.querySelector('[data-direct]');input.value=saved?.url||'';
  function receive(){const url=sharedUrl(input.value);if(!url){result.hidden=true;message(d,'لم يصل رابط صالح. الصقه هنا أو استخدم زر لصق الرابط المنسوخ.');return false;}persist({url,title:saved?.title||''});input.value=url;const u=new URL(url);d.querySelector('[data-source]').href=url;d.querySelector('[data-host]').textContent='تم استلام الرابط من '+u.hostname;result.hidden=false;direct.hidden=!/\.(mp4|m4v|mov|webm)$/i.test(u.pathname);message(d,'تم استلام الرابط والاحتفاظ به في هذه الجلسة.');return true;}
  d.querySelector('[data-receive]').onclick=receive;
  d.querySelector('[data-paste]').onclick=async()=>{try{input.value=await navigator.clipboard.readText();receive();}catch{input.focus();message(d,'اضغط مطولًا داخل الخانة واختر «لصق»، ثم «استقبال الرابط».');}};
  d.querySelector('[data-source]').onclick=()=>receive();
  const deliver=file=>{const title=saved?.title||file.name.replace(/\.[^.]+$/,'');d.close();onFile(file,{title,onAccepted:()=>persist(null)});};
  d.querySelector('[data-file]').onclick=()=>{const picker=document.createElement('input');picker.type='file';picker.accept='video/*,.mp4,.m4v,.mov,.webm';picker.onchange=()=>{const file=picker.files?.[0];if(file)deliver(file);};picker.click();};
  direct.onclick=async()=>{if(!receive())return;direct.disabled=true;const controller=new AbortController();activeAbort=controller;const timeout=setTimeout(()=>controller.abort(),60000);message(d,'جارٍ استقبال ملف الفيديو المباشر…');try{
   const response=await fetch(saved.url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});if(!response.ok)throw Error('المصدر لم يرسل ملف الفيديو');const type=(response.headers.get('Content-Type')||'').split(';')[0];if(!type.startsWith('video/'))throw Error('هذا رابط صفحة، وليس ملف فيديو مباشرًا');
   const limit=64*1024*1024;if(Number(response.headers.get('Content-Length'))>limit)throw Error('الفيديو أكبر من ٦٤ ميجابايت');const reader=response.body?.getReader();if(!reader)throw Error('تعذر قراءة الملف');const chunks=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('الفيديو أكبر من ٦٤ ميجابايت');}chunks.push(value);}if(!size)throw Error('ملف الفيديو فارغ');if(!d.open)return;deliver(new File(chunks,'shared-video.'+(/webm/.test(type)?'webm':/quicktime/.test(type)?'mov':'mp4'),{type}));
  }catch(error){if(d.open)message(d,'تعذر استيراد الملف من المصدر. استخدم «اختيار ملف الفيديو للنشر».');}finally{clearTimeout(timeout);activeAbort=null;if(d.open)direct.disabled=false;}};
  d.querySelector('[data-later]').onclick=()=>{if(input.value&&!receive())return;d.close();};
  d.querySelector('[data-clear]').onclick=()=>{persist(null);d.close();};
  d.addEventListener('close',()=>{activeAbort?.abort();d.remove();if(dialog===d)dialog=null;},{once:true});document.body.append(d);d.showModal();if(input.value)receive();
 }
 function check(){const incoming=incomingFromLocation(location.href);const u=new URL(location.href),h=new URLSearchParams(u.hash.slice(1));if(incoming||u.searchParams.has('receive')||h.has('receive')){scrub();open(incoming);} }
 saved=read();window.addEventListener('hashchange',check);check();
 window.MIRAA_OPEN_INCOMING=()=>{saved=read();open();};
 if(saved&&!dialog)open(saved);
 return {open:()=>open(),dispose(){activeAbort?.abort();dialog?.close();window.removeEventListener('hashchange',check);delete window.MIRAA_OPEN_INCOMING;}};
}
