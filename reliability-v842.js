'use strict';
// V8.42: distinguish network hints from confirmed server responses.
// No automatic retries, application-data cache, or queued writes.
let v842Network='normal',v842Stamp=0,v842Probing=false;
const v842IsRead=m=>['GET','HEAD','OPTIONS'].includes(String(m||'GET').toUpperCase());
const v842Messages={
 offline:'Hors connexion — les nouvelles requêtes sont bloquées. Conserve cet écran.',
 checking:'Le réseau semble revenu. La connexion au serveur reste à vérifier.',
 degraded:'Serveur momentanément indisponible ou réponse interrompue. Vérifie les opérations non confirmées avant de recommencer.',
 restored:'Connexion au serveur rétablie. Aucun enregistrement n’a été renvoyé automatiquement.'
};
function v842Paint(){
 const box=document.getElementById('v842-network');if(!box)return;
 box.hidden=v842Network==='normal';box.dataset.state=v842Network;
 document.getElementById('v842-network-message').textContent=v842Messages[v842Network]||'';
 const probe=document.getElementById('v842-probe'),dismiss=document.getElementById('v842-dismiss');
 probe.hidden=v842Network==='restored'||!session?.user?.id;
 probe.disabled=v842Probing||navigator.onLine===false;
 dismiss.hidden=v842Network!=='restored';
}
function v842Signal(state,stamp=++v842Stamp){
 if(stamp!==v842Stamp)return;
 v842Network=state;v842Paint();
}
function v842Fault(method,kind,status){
 const unsure=kind!=='offline'&&!v842IsRead(method);
 const msg=kind==='offline'?'Hors connexion : cette requête n’a pas été envoyée.':unsure?'Réponse non confirmée. L’opération peut avoir été enregistrée : vérifie avant toute nouvelle validation.':'Connexion ou serveur indisponible. Données non actualisées.';
 return Object.assign(Error(msg),{v842Kind:kind==='offline'?'offline':unsure?'uncertain':'read',...(status?{httpStatus:status}:{})});
}
async function v842Fetch(url,options){
 const method=options.method||'GET',stamp=++v842Stamp;
 if(navigator.onLine===false){v842Signal('offline',stamp);throw v842Fault(method,'offline');}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
 try{
  let response,text;
  try{response=await fetch(url,{...options,signal:controller.signal});text=await response.text();}
  catch{v842Signal(navigator.onLine===false?'offline':'degraded',stamp);throw v842Fault(method,'transport');}
  if(response.status===408||response.status>=500){v842Signal('degraded',stamp);throw v842Fault(method,'server',response.status);}
  if(response.ok&&navigator.onLine!==false&&v842Network!=='normal'&&v842Network!=='restored')v842Signal('restored',stamp);
  return {response,text};
 }finally{clearTimeout(timer);}
}
function v842Init(){
 window.addEventListener('offline',()=>v842Signal('offline'));
 window.addEventListener('online',()=>{if(v842Network==='offline'||v842Network==='degraded')v842Signal('checking');});
 const p=document.getElementById('v842-probe'),d=document.getElementById('v842-dismiss');
 p.onclick=async()=>{if(v842Probing||!session?.user?.id||navigator.onLine===false)return;
  const uid=session.user.id,epoch=v821Epoch;v842Probing=true;v842Paint();
  try{await v821Ensure();if(session?.user?.id!==uid||v821Epoch!==epoch)return;
   const user=await request('/auth/v1/user');if(session?.user?.id!==uid||v821Epoch!==epoch)return;
   if(user?.id!==uid){v842Signal('degraded');notice('Identité non confirmée. Reconnecte-toi.');}
  }catch(e){if(session?.user?.id===uid&&v821Epoch===epoch){if(!e.v842Kind)v842Signal('degraded');notice(e.message);}}
  finally{v842Probing=false;v842Paint();}
 };
 d.onclick=()=>{if(v842Network==='restored')v842Signal('normal');};
 if(navigator.onLine===false)v842Signal('offline');else v842Paint();
}
// Short-lived drafts, solely in the current Terrain instance. Never written to storage.
function v842DraftBook(){
 const values=new Map();
 return {
  bind(key,inputs){
   const saved=values.get(key);
   if(saved)for(const [k,input] of Object.entries(inputs))if(Object.hasOwn(saved,k))input.value=saved[k];
   const remember=()=>values.set(key,Object.fromEntries(Object.entries(inputs).map(([k,x])=>[k,x.value])));
   for(const input of Object.values(inputs)){input.addEventListener('input',remember);input.addEventListener('change',remember);}
   return !!saved;
  },
  clear(key){values.delete(key);}
 };
}
const v842DraftKey=(kind,r,p)=>[kind,r.id,r.start_at,p.id,p.client_id,p.dog_id||''].join('|');
