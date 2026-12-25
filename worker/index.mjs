// Secrets belong in Cloudflare bindings, never in the public app.
const MAX=30*1024*1024;
const response=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json',...headers}});
export async function boundedBody(body,max=MAX){
 if(!body)throw Error('empty');const r=body.getReader(),chunks=[];let size=0;
 while(true){const {done,value}=await r.read();if(done)break;size+=value.byteLength;if(size>max){await r.cancel();throw Error('too-large');}chunks.push(value);}
 if(!size)throw Error('empty');const data=new Uint8Array(size);let n=0;for(const c of chunks){data.set(c,n);n+=c.length;}return data;
}
export function acceptedType(kind,type){return kind==='videos'?['video/mp4','video/quicktime','video/webm'].includes(type):kind==='audios'?['audio/mpeg','audio/mp4','audio/wav','audio/webm','audio/ogg','audio/aac','audio/x-m4a'].includes(type):kind==='images'?['image/jpeg','image/png','image/webp'].includes(type):false;}
export class UploadBudget {
 constructor(ctx){this.ctx=ctx;}
 async fetch(request){
  const {uid}=await request.json();if(typeof uid!=='string'||uid.length>128)return response({},400);
  const day=new Date().toISOString().slice(0,10);
  return this.ctx.storage.transaction(async tx=>{
   const state=await tx.get('budget')||{day,total:0,users:{}};
   if(state.day!==day){state.day=day;state.total=0;state.users={};}
   // Hard daily cap for the initial release, failed upstream uploads also count.
   if(state.total>=50||(state.users[uid]||0)>=5)return response({error:'upload-limit'},429);
   state.total++;state.users[uid]=(state.users[uid]||0)+1;await tx.put('budget',state);return response({ok:true});
  });
 }
}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin')||'',allowed=(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(!allowed.includes(origin))return response({error:'origin'},403);
 const cors={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'Authorization,Content-Type,X-File-Name','Access-Control-Allow-Methods':'POST,OPTIONS'};
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const reply=(data,status=200)=>response(data,status,cors);
 if(request.method!=='POST')return reply({error:'method'},405);
 const kind=new URL(request.url).pathname.match(/^\/upload\/(videos|audios|images)$/)?.[1];
 const type=(request.headers.get('Content-Type')||'').split(';')[0].toLowerCase();
 if(!acceptedType(kind,type))return reply({error:'نوع الملف غير مدعوم'},415);
 const token=request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
 if(!token)return reply({error:'سجّل الدخول أولًا'},401);
 if(!env.FIREBASE_WEB_API_KEY||!env.FIREBASE_PROJECT_ID||!env.UPLOAD_BUDGET)return reply({error:'إعداد الاستضافة غير مكتمل'},503);
 try{
  // Google validates the Firebase ID token; no client-supplied UID is trusted.
  const check=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${env.FIREBASE_WEB_API_KEY}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
  const account=(await check.json()).users?.[0];
  if(!check.ok||!account?.localId||account.disabled)return reply({error:'انتهت الجلسة؛ سجّل الدخول مجددًا'},401);
  const uid=account.localId;
  const profileResponse=await fetch(`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/memberProfiles/${encodeURIComponent(uid)}`,{headers:{Authorization:`Bearer ${token}`}});
  const fields=(await profileResponse.json()).fields||{};
  if(!profileResponse.ok||fields.status?.stringValue!=='active'||fields.termsVersion?.stringValue!=='2026-11-08-v2-16plus'||!['writer','influencer'].includes(fields.memberType?.stringValue))return reply({error:'الرفع متاح للكاتب أو المؤثر ذي العضوية النشطة'},403);
  // Until the owner explicitly opens member uploads, only listed members can upload.
  const uploaders=(env.UPLOADER_UIDS||'').split(',').map(x=>x.trim());
  if(!uploaders.includes(uid))return reply({error:'رفع الوسائط للأعضاء لم يُفتح بعد؛ يجري اختبار الاستضافة'},403);
  if(kind==='videos'&&(!env.BUNNY_STREAM_KEY||!env.BUNNY_LIBRARY_ID))return reply({error:'مكتبة الفيديو غير مربوطة بعد'},503);
  if(kind!=='videos'&&(!env.BUNNY_STORAGE_KEY||!env.BUNNY_STORAGE_ZONE||!env.BUNNY_STORAGE_HOST||!env.BUNNY_CDN_HOST))return reply({error:'تخزين الصور والصوت لم يُربط بعد'},503);
  const declared=Number(request.headers.get('Content-Length'));
  if(declared>MAX)return reply({error:'الحد الأقصى للملف 30 ميجابايت'},413);
  const budget=await env.UPLOAD_BUDGET.get(env.UPLOAD_BUDGET.idFromName('launch')).fetch('https://budget/check',{method:'POST',body:JSON.stringify({uid})});
  if(!budget.ok)return reply({error:'بلغت حصة الرفع اليومية؛ جرّب غدًا'},429);
  let bytes;try{bytes=await boundedBody(request.body,kind==='images'?5*1024*1024:MAX);}catch{return reply({error:'ملف فارغ أو أكبر من الحد المسموح'},413);}
  if(kind==='videos'){
   const library=encodeURIComponent(env.BUNNY_LIBRARY_ID),base=`https://video.bunnycdn.com/library/${library}/videos`;
   const created=await fetch(base,{method:'POST',headers:{AccessKey:env.BUNNY_STREAM_KEY,'Content-Type':'application/json'},body:JSON.stringify({title:`miraa-${crypto.randomUUID()}`})});
   const video=await created.json();if(!created.ok||!video.guid)return reply({error:'تعذر إنشاء الفيديو لدى الاستضافة'},502);
   const target=`${base}/${encodeURIComponent(video.guid)}`;
   const uploaded=await fetch(target,{method:'PUT',headers:{AccessKey:env.BUNNY_STREAM_KEY,'Content-Type':'application/octet-stream'},body:bytes});
   if(!uploaded.ok){await fetch(target,{method:'DELETE',headers:{AccessKey:env.BUNNY_STREAM_KEY}});return reply({error:'تعذر إكمال الرفع لدى الاستضافة'},502);}
   return reply({url:`https://player.mediadelivery.net/play/${env.BUNNY_LIBRARY_ID}/${video.guid}`});
  }
  const host=env.BUNNY_STORAGE_HOST,cdn=env.BUNNY_CDN_HOST;
  if(!/^(?:[a-z]+\.)?storage\.bunnycdn\.com$/.test(host)||!/^[-a-z0-9]+\.b-cdn\.net$/.test(cdn))return reply({error:'إعداد نطاق التخزين غير صالح'},503);
  const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','audio/mpeg':'mp3','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/wav':'wav','audio/webm':'webm','audio/ogg':'ogg','audio/aac':'aac'})[type];
  const path=`${kind}/${encodeURIComponent(uid)}/${crypto.randomUUID()}.${ext}`;
  const result=await fetch(`https://${host}/${encodeURIComponent(env.BUNNY_STORAGE_ZONE)}/${path}`,{method:'PUT',headers:{AccessKey:env.BUNNY_STORAGE_KEY,'Content-Type':type},body:bytes});
  if(!result.ok)return reply({error:'تعذر حفظ الملف لدى الاستضافة'},502);
  return reply({url:`https://${cdn}/${path}`});
 }catch{return reply({error:'تعذّر الاتصال بالاستضافة؛ لم يتم نشر المنشور'},502);}
}};
