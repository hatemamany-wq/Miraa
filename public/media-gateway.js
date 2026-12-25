export async function uploadBunny(file,kind,user,onProgress=()=>{}) {
  const endpoint=window.MIRAA_LAUNCH_CONFIG?.mediaGateway;
  if(!endpoint)throw Error('رفع الوسائط مغلق لحين إكمال إعداد الاستضافة الآمنة. ملفك لم يُرسل.');
  const base=new URL(endpoint);
  if(base.protocol!=='https:')throw Error('رابط الاستضافة يجب أن يبدأ بـ HTTPS');
  const token=await user.getIdToken();
  return new Promise((resolve,reject)=>{
    const x=new XMLHttpRequest();x.open('POST',new URL(`/upload/${kind}`,base));
    x.setRequestHeader('Authorization',`Bearer ${token}`);
    x.setRequestHeader('Content-Type',file.type||'application/octet-stream');
    x.setRequestHeader('X-File-Name',encodeURIComponent(file.name||'recording'));
    x.timeout=300000;
    x.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100));};
    x.onerror=()=>reject(Error('انقطع الاتصال أثناء الرفع. حاول مجددًا.'));
    x.ontimeout=()=>reject(Error('انتهت مهلة الرفع. تحقق من الاتصال.'));
    x.onload=()=>{let data;try{data=JSON.parse(x.responseText);}catch{return reject(Error('تعذر قراءة رد الاستضافة'));}
      if(x.status<200||x.status>=300)return reject(Error(data.error||'تعذر الرفع'));
      if(typeof data.url!=='string'||!data.url.startsWith('https://'))return reject(Error('رد استضافة غير صالح'));
      resolve(data.url);
    };x.send(file);
  });
}
