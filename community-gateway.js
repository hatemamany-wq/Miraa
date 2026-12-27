const endpoint=()=>{const raw=window.MIRAA_LAUNCH_CONFIG?.mediaGateway;if(!raw)throw Error('خادم مرآة لم يُربط بعد');return raw.replace(/\/$/,'');};
export async function communityRequest(action,payload={},user=null){
 const headers={'Content-Type':'application/json'};if(user)headers.Authorization='Bearer '+await user.getIdToken();
 const r=await fetch(endpoint()+'/community',{method:'POST',headers,body:JSON.stringify({action,payload})}),data=await r.json();if(!r.ok)throw Error(data.error||'تعذّر إكمال العملية');return data.result??data;
}
export async function communityState(){const r=await fetch(endpoint()+'/community/state',{cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error||'خادم المجتمع غير جاهز');return data;}
