// Firestore-shaped adapter: community state stays in Durable Object storage.
// External published works are read with the caller's Firebase credentials.
const snapshot=(path,value)=>({id:path.split('/').at(-1),exists:value!==undefined,data:()=>structuredClone(value)});
function decode(v){if('stringValue'in v)return v.stringValue;if('integerValue'in v)return Number(v.integerValue);if('doubleValue'in v)return v.doubleValue;if('booleanValue'in v)return v.booleanValue;if('timestampValue'in v)return Date.parse(v.timestampValue);if('arrayValue'in v)return (v.arrayValue.values||[]).map(decode);if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,decode(x)]));return null;}
export async function readFirestore(env,token,ref){
 const parts=ref.path.split('/');if(!['stories','audios','chapters'].includes(parts[0]))return ref.query?[]:undefined;
 const base=`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`,headers=token?{Authorization:`Bearer ${token}`}:{},url=ref.query?base+':runQuery':base+'/'+ref.path.split('/').map(encodeURIComponent).join('/');
 let options={headers};if(ref.query){const filters=[...ref.filters,['moderationStatus','==','published'],['ageRating','==','general']].map(([field,op,value])=>{if(op!=='=='||typeof value!=='string')throw Error('unsupported external query');return {fieldFilter:{field:{fieldPath:field},op:'EQUAL',value:{stringValue:value}}};});options={method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({structuredQuery:{from:[{collectionId:parts[0]}],...(filters.length?{where:filters.length===1?filters[0]:{compositeFilter:{op:'AND',filters}}}:{}),limit:201}})};}
 const r=await fetch(url,options);if(r.status===404||r.status===403)return ref.query?[]:undefined;if(!r.ok)throw Error('تعذّر التحقق من العمل في المكتبة');const raw=await r.json(),unpack=d=>Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,decode(v)]));
 if(ref.query)return raw.filter(x=>x.document).map(x=>({id:x.document.name.split('/').at(-1),...unpack(x.document)}));return unpack(raw);
}
export function storageDatabase(storage,external){
 const remote=ref=>['stories','audios','chapters'].includes(ref.path.split('/')[0]);
 function doc(path){return {path,get:async()=>snapshot(path,remote({path})?await external({path}):await storage.get('doc:'+path))};}
 function query(path,filters=[],orders=[],cap=Infinity){return {path,query:true,filters,orders,cap,where:(...f)=>query(path,[...filters,f],orders,cap),orderBy:(...o)=>query(path,filters,[...orders,o],cap),limit:n=>query(path,filters,orders,n),get:()=>read({path,query:true,filters,orders,cap})};}
 async function read(ref){
  if(!ref.query)return ref.get();
  let values=remote(ref)?await external(ref):[...await storage.list({prefix:'doc:'+ref.path+'/'})].filter(([p])=>p.slice(('doc:'+ref.path+'/').length).indexOf('/')<0).map(([p,v])=>({id:p.split('/').at(-1),...v}));
  for(const [field,op,v]of ref.filters)values=values.filter(x=>op==='=='?x[field]===v:op==='in'?v.includes(x[field]):op==='<='?x[field]<=v:false);
  values.sort((a,b)=>{for(const [f,d]of ref.orders){if(a[f]!==b[f])return (a[f]<b[f]?-1:1)*(d==='desc'?-1:1);}return a.id.localeCompare(b.id);});return {docs:values.slice(0,ref.cap).map(v=>snapshot(ref.path+'/'+v.id,v))};
 }
 return {doc,collection:path=>query(path),runTransaction:async fn=>{
  for(let attempt=0;attempt<5;attempt++){
   const version=await storage.get('revision')||0,writes=new Map(),pending=[];
   const get=async ref=>{if(writes.has(ref.path)&&!ref.query)return snapshot(ref.path,writes.get(ref.path));return read(ref)};
   const result=await fn({get,set:(ref,value)=>{if(remote(ref))throw Error('external writes forbidden');writes.set(ref.path,structuredClone(value));},create:(ref,value)=>{if(remote(ref))throw Error('external writes forbidden');writes.set(ref.path,structuredClone(value));},update:(ref,patch)=>{const job=(async()=>{const old=(await get(ref)).data();if(!old)throw Error('السجل غير موجود');writes.set(ref.path,{...old,...structuredClone(patch)});})();pending.push(job);return job;}});
   // Domain services call tx.update without awaiting it; flush queued reads first.
   await Promise.all(pending);
   const committed=await storage.transaction(async tx=>{if((await tx.get('revision')||0)!==version)return false;for(const [p,v]of writes)await tx.put('doc:'+p,v);if(writes.size)await tx.put('revision',version+1);return true});
   if(committed)return result;
  }
  throw Error('هناك طلب متزامن؛ حاول مرة أخرى');
 }};
}

// Coalesce work checks and send each 30-document batch to a separate invocation.
// Even a permissions-error fallback stays below the free external-request limit.
export function createWorkReader(env,token){
 if(!env.COMMUNITY)return ref=>readFirestore(env,token,ref);
 const cache=new Map();let queued=[],scheduled=false;
 async function flush(){scheduled=false;const items=queued;queued=[];
  for(let n=0;n<items.length;n+=30){const batch=items.slice(n,n+30);try{
   const stub=env.COMMUNITY.get(env.COMMUNITY.idFromName('work-verification'));
   const r=await stub.fetch('https://internal/verify',{method:'POST',body:JSON.stringify({scope:'verifyWorks',token,paths:batch.map(x=>x.path)})}),data=await r.json();if(!r.ok)throw Error(data.error||'تعذّر التحقق من الأعمال');
   batch.forEach(x=>x.resolve(data.works[x.path]));
  }catch(e){batch.forEach(x=>x.reject(e));}}
 }
 return ref=>{if(ref.query)return readFirestore(env,token,ref);if(!cache.has(ref.path)){cache.set(ref.path,new Promise((resolve,reject)=>{queued.push({path:ref.path,resolve,reject});if(!scheduled){scheduled=true;queueMicrotask(flush);}}));}return cache.get(ref.path);};
}
export async function verifyWorkBatch(env,token,paths){
 if(!Array.isArray(paths)||paths.length>30||paths.some(p=>! /^(stories|audios|chapters)\/[-_a-zA-Z0-9]{1,180}$/.test(p)))throw Error('معرّفات أعمال غير صالحة');
 const base=`https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
 const r=await fetch(base+':batchGet',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({documents:paths.map(p=>base.slice('https://firestore.googleapis.com/v1/'.length)+'/'+p)})});
 if(r.status===403){const values=await Promise.all(paths.map(path=>readFirestore(env,token,{path})));return Object.fromEntries(paths.map((path,i)=>[path,values[i]??null]));}
 if(!r.ok)throw Error('تعذّر التحقق من الأعمال المعتمدة');const rows=await r.json(),works={};for(const row of rows){if(row.found){const path=row.found.name.split('/documents/')[1];works[path]=Object.fromEntries(Object.entries(row.found.fields||{}).map(([k,v])=>[k,decode(v)]));}}return works;
}
