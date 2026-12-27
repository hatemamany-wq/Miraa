const CDN='vz-b7cc63a5-ed8.b-cdn.net';
export const MAX_SHARE_BYTES=64*1024*1024;
export function streamGuid(value,library){
 try{const u=new URL(value),m=u.pathname.match(/^\/(?:play|embed)\/(\d+)\/([a-f0-9-]{36})\/?$/i);
  return u.protocol==='https:'&&u.hostname==='player.mediadelivery.net'&&m&&m[1]===String(library)&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(m[2])?m[2]:null;
 }catch{return null;}
}
// Called only after the gateway has validated Firebase auth and active membership.
export async function shareVideo(request,env,token,cors,fetcher=fetch){
 const fail=(error,status)=>new Response(JSON.stringify({error}),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
 let body;try{const reader=request.body?.getReader();if(!reader)throw Error();const chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024){await reader.cancel();throw Error();}chunks.push(value);}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}body=JSON.parse(new TextDecoder().decode(bytes));}catch{return fail('طلب مشاركة غير صالح',400);}
 if(typeof body.id!=='string'||!/^[-_a-zA-Z0-9]{1,180}$/.test(body.id))return fail('معرّف الفيديو غير صالح',400);
 const item=await fetcher(`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/videos/${encodeURIComponent(body.id)}`,{headers:{Authorization:`Bearer ${token}`}});
 const fields=(await item.json()).fields||{};
 if(!item.ok||fields.moderationStatus?.stringValue!=='published'||fields.ageRating?.stringValue!=='general')return fail('الفيديو غير متاح للمشاركة',404);
 const guid=streamGuid(fields.url?.stringValue,env.BUNNY_LIBRARY_ID);
 if(!guid)return fail('هذا الفيديو لا يملك نسخة تصدير من مكتبة مرآة',409);
 // Fixed trusted CDN, published Firestore source, and MP4 derivatives only.
 // Never export the original file, which has no encoded watermark.
 for(const resolution of ['480p','360p','720p','1080p','240p']){
  const r=await fetcher(`https://${CDN}/${guid}/play_${resolution}.mp4`,{headers:{Referer:'https://hatemamany-wq.github.io/Miraa/'},redirect:'error'});
  if(r.status===404){await r.body?.cancel();continue;}
  if(!r.ok){await r.body?.cancel();return fail('تعذر تجهيز الفيديو من الاستضافة؛ حاول بعد قليل',502);}
  const type=r.headers.get('Content-Type')||'';
  if(!/^video\/mp4(?:;|$)/i.test(type)&&!/^application\/octet-stream(?:;|$)/i.test(type)){await r.body?.cancel();return fail('لم ترسل الاستضافة ملف فيديو صالحًا',502);}
  if(Number(r.headers.get('Content-Length'))>MAX_SHARE_BYTES){await r.body?.cancel();return fail('نسخة الفيديو كبيرة للمشاركة المباشرة',413);}
  let count=0;
  const stream=r.body.pipeThrough(new TransformStream({transform(chunk,controller){count+=chunk.byteLength;if(count>MAX_SHARE_BYTES){controller.error(Error('share-size-limit'));return;}controller.enqueue(chunk);}}));
  return new Response(stream,{headers:{...cors,'Content-Type':'video/mp4','Content-Disposition':'attachment; filename="miraa-video.mp4"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 return fail('نسخة المشاركة لم تجهز بعد؛ أعد المحاولة بعد اكتمال معالجة الفيديو',409);
}
