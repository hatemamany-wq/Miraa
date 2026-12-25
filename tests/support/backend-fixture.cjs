const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module');
const realRequire=createRequire(path.resolve(__dirname,'../../functions/index.cjs'));
const TERMS='2026-11-08-v2-16plus',POLICY='2026-12-25-final';
const stamp=ms=>({seconds:Math.floor(ms/1000),nanoseconds:(ms%1000)*1e6});
const clone=x=>x===undefined?undefined:structuredClone(x);
const comparable=x=>x instanceof Date?x.getTime():x?.seconds!==undefined?x.seconds*1000+(x.nanoseconds||0)/1e6:x;
function fixture(){
 const data=new Map([['admins/owner',{enabled:true,role:'owner'}],['admins/moderator',{enabled:true,role:'moderator'}],['admins/finance',{enabled:true,role:'finance'}]]),disabled=new Set();let queue=Promise.resolve();
 for(const id of ['owner','moderator','finance','member','writer','other','influencer'])data.set('memberProfiles/'+id,{status:'active',termsVersion:TERMS,memberType:id==='writer'?'writer':id==='influencer'?'influencer':'reader'});
 for(const id of ['member','writer','other','influencer'])data.set('users/'+id,{displayName:id});
 const snap=p=>({id:p.split('/').at(-1),exists:data.has(p),data:()=>clone(data.get(p)),ref:doc(p)});
 function doc(p){return {path:p,id:p.split('/').at(-1),get:async()=>snap(p),set:async(v,opts)=>data.set(p,opts?.merge?{...data.get(p),...clone(v)}:clone(v)),update:async v=>{if(!data.has(p))throw Error('not found');data.set(p,{...data.get(p),...clone(v)});},delete:async()=>data.delete(p)};}
 function query(name,filters=[],orders=[],cap=Infinity,after=null){
  return {name,where:(field,op,value)=>query(name,[...filters,{field,op,value}],orders,cap,after),orderBy:(field,direction='asc')=>query(name,filters,[...orders,{field,direction}],cap,after),limit:n=>query(name,filters,orders,n,after),startAfter:s=>query(name,filters,orders,cap,s.id),get:async()=>{
   let rows=[...data].filter(([p])=>p.startsWith(name+'/')&&p.split('/').length===name.split('/').length+1);
   const field=(d,k)=>k.split('.').reduce((o,x)=>o?.[x],d);
   for(const f of filters)rows=rows.filter(([p,d])=>{const a=comparable(field(d,f.field)),b=comparable(f.value);if(f.op==='==')return a===b;if(f.op==='array-contains')return a?.includes(b);if(f.op==='in')return b.includes(a);if(f.op==='<=')return a<=b;if(f.op==='>=')return a>=b;throw Error('Unsupported query '+f.op);});
   rows.sort((a,b)=>{for(const {field:k,direction} of orders){const x=comparable(field(a[1],k)),y=comparable(field(b[1],k));if(x<y)return direction==='asc'?-1:1;if(x>y)return direction==='asc'?1:-1;}return a[0].localeCompare(b[0]);});
   if(after){const i=rows.findIndex(([p])=>p.split('/').at(-1)===after);if(i>=0)rows=rows.slice(i+1);}const docs=rows.slice(0,cap).map(([p])=>snap(p));return {docs,empty:!docs.length,size:docs.length};
  }};
 }
 const db={doc,collection:query,runTransaction:fn=>{const task=queue.then(async()=>{let wrote=false;const pending=[];const tx={get:async r=>{if(wrote)throw Error('Firestore read after write');return r.path?snap(r.path):r.get();},set:(r,v,opts)=>{wrote=true;pending.push(['set',r,v,opts]);},update:(r,v)=>{wrote=true;pending.push(['update',r,v]);},create:(r,v)=>{wrote=true;if(data.has(r.path)||pending.some(x=>x[1].path===r.path))throw Error('already exists');pending.push(['set',r,v]);},delete:r=>{wrote=true;pending.push(['delete',r]);}};const result=await fn(tx);for(const [kind,r,v,opts]of pending){if(kind==='delete')data.delete(r.path);else if(kind==='update'||opts?.merge)data.set(r.path,{...data.get(r.path),...clone(v)});else data.set(r.path,clone(v));}return result;});queue=task.catch(()=>{});return task;},batch:()=>{const ops=[];return {set:(r,v)=>ops.push(()=>r.set(v)),update:(r,v)=>ops.push(()=>r.update(v)),delete:r=>ops.push(()=>r.delete()),commit:()=>Promise.all(ops.map(fn=>fn()))};},recursiveDelete:async r=>{for(const p of [...data.keys()])if(p===r.path||p.startsWith(r.path+'/'))data.delete(p);}};
 const auth={getUser:async id=>{if(!data.has('memberProfiles/'+id)&&!data.has('admins/'+id))throw Error('user not found');return {uid:id,displayName:data.get('users/'+id)?.displayName||id,email:id+'@example.invalid',photoURL:'',disabled:disabled.has(id),metadata:{creationTime:new Date(0).toISOString(),lastSignInTime:new Date(0).toISOString()}};},listUsers:async()=>({users:await Promise.all([...data.keys()].filter(p=>p.startsWith('memberProfiles/')).map(p=>auth.getUser(p.slice(15))))}),updateUser:async(id,p)=>{if(p.disabled)disabled.add(id);data.set('auth/'+id,p);},revokeRefreshTokens:async id=>data.set('revoked/'+id,true),deleteUser:async id=>data.delete('memberProfiles/'+id)};
 class HttpsError extends Error{constructor(code,message){super(message);this.code=code;}}
 const context={exports:{},Date,loadMetrics:()=>import('../../functions/reward-metrics.mjs'),console:{error(){},warn(){}},require:name=>{
  if(name==='firebase-functions/v2/https')return {onCall:(o,fn)=>fn,HttpsError};if(name==='firebase-functions/v2/scheduler')return {onSchedule:(o,fn)=>fn};if(name==='firebase-admin/app')return {initializeApp(){}};if(name==='firebase-admin/auth')return {getAuth:()=>auth};if(name==='firebase-admin/firestore')return {getFirestore:()=>db,FieldValue:{serverTimestamp:()=>stamp(Date.now())}};return realRequire(name);
 }};
 const source=fs.readFileSync(path.resolve(__dirname,'../../functions/index.cjs'),'utf8').replaceAll("await import('./reward-metrics.mjs')",'await loadMetrics()');vm.runInNewContext(source,context);
 return {data,db,auth,api:context.exports,request:(d={},who='owner')=>({auth:who?{uid:who}:null,data:d})};
}
async function withTime(ms,fn){const old=Date.now;Date.now=()=>ms;try{return await fn();}finally{Date.now=old;}}
module.exports={fixture,withTime,stamp,TERMS,POLICY};
