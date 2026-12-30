'use strict';
// Opt-in on a private device. Only Supabase tokens (never a password or dossier)
// are persisted. A Web Lock serializes refresh token rotation across tabs.
const v821SessionKey='bdsp:v821:session:biendanssespattes68-alt/bien-dans-ses-pattes-v7-10';
const v821Lifetime=30*24*60*60*1000;
let v821Trusted=false,v821Until=0,v821Refresh=null,v821Epoch=0,v821Restored=false;
function v821CanRemember(){try{return !!navigator.locks&&!!localStorage;}catch{return false;}}
function v821Read(){
 try{const x=JSON.parse(localStorage.getItem(v821SessionKey)||'null');
 if(!x||!x.uid||typeof x.access_token!=='string'||typeof x.refresh_token!=='string'||!Number.isFinite(x.expires_at)||!Number.isFinite(x.until)||x.until<=Date.now())return null;
 return x;}catch{return null;}
}
function v821Forget(){v821Epoch++;v821Trusted=false;v821Until=0;v821Restored=false;try{localStorage.removeItem(v821SessionKey);}catch{}}
function v821Persist(){
 if(!v821Trusted||!session?.user?.id||!session.refresh_token)return;
 const old=v821Read(),uid=session.user.id;
 try{localStorage.setItem(v821SessionKey,JSON.stringify({uid,access_token:session.access_token,refresh_token:session.refresh_token,expires_at:session.expires_at,until:v821Until,space:$('space').value,auto:old?.uid===uid?old.auto||null:null}));}
 catch{v821Trusted=false;notice('Connexion active, mais cet appareil ne peut pas la mémoriser.');}
}
function v821Load(x){return {access_token:x.access_token,refresh_token:x.refresh_token,expires_at:x.expires_at,user:{id:x.uid}};}
function v821Lock(fn){return navigator.locks?navigator.locks.request(v821SessionKey,fn):fn();}
async function v821Ensure(){
 const uid=session?.user?.id,epoch=v821Epoch;if(!uid)throw Error('Connexion requise');
 if(v821Refresh){await v821Refresh;if(v821Epoch!==epoch||session?.user?.id!==uid)throw Error('Connexion modifiée');return;}
 const task=v821Lock(async()=>{
  if(v821Epoch!==epoch||session?.user?.id!==uid)throw Error('Connexion modifiée');
  if(v821Trusted){
   const x=v821Read();if(!x||x.uid!==uid){v821Forget();login();throw Error('Session terminée. Reconnecte-toi.');}
   session=v821Load(x);
  }
  if(session.expires_at>Date.now()/1000+60)return;
  try{
   const previous=session.refresh_token;const next=await request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:previous},false);
   if(v821Epoch!==epoch||session?.user?.id!==uid||next?.user?.id!==uid||(v821Trusted&&v821Read()?.refresh_token!==previous))throw Error('Connexion modifiée');
   if(!next.access_token||!next.refresh_token||!Number.isFinite(Number(next.expires_in)))throw Error('Réponse de connexion invalide.');
   session={...next,expires_at:Date.now()/1000+Number(next.expires_in)};v821Persist();
  }catch(e){if(v821Epoch===epoch&&[400,401,403].includes(e.httpStatus)){v821Forget();login();}throw e;}
 });
 v821Refresh=task;try{await task;}finally{if(v821Refresh===task)v821Refresh=null;}
}
function v821RememberSpace(){if(!v821Trusted)return;const uid=session?.user?.id,space=$('space').value;void v821Lock(()=>{const x=v821Read();if(x?.uid===uid&&v821Trusted){x.space=space;localStorage.setItem(v821SessionKey,JSON.stringify(x));}}).catch(()=>{});}
async function v821Restore(){
 if(!v821CanRemember())return false;
 const saved=v821Read();if(!saved)return false;
 v821Trusted=true;v821Until=saved.until;session=v821Load(saved);$('space').value=Object.hasOwn(names,saved.space)?saved.space:'bdsp';
 try{
  await v821Ensure();const uid=session.user.id;
  const user=await request('/auth/v1/user');if(!user?.id||user.id!==uid)throw Object.assign(Error('Identité non confirmée.'),{httpStatus:401});
  session.user=user;v821Restored=true;await enter();v821RememberSpace();return true;
 }catch(e){
  if([400,401,403].includes(e.httpStatus))v821Forget();else{v821Trusted=false;v821Restored=false;}
  login();notice('Connexion non restaurée. Les GPX reçus restent sur cet appareil. '+e.message);return false;
 }
}
function v821AutoScope(s){const x=v821Read();return !!(v821Trusted&&x?.uid===session?.user?.id&&x.auto===s.id&&s.role==='admin'&&$('space').value===s.slug);}
async function v821AutoSet(s,enabled){return v821Lock(()=>{
 const x=v821Read();if(!v821Trusted||!x||x.uid!==session?.user?.id||s.role!=='admin'||$('space').value!==s.slug)throw Error('Active d’abord la connexion sur cet appareil privé.');
 x.auto=enabled?s.id:null;localStorage.setItem(v821SessionKey,JSON.stringify(x));
});}
window.addEventListener('storage',e=>{
 if(e.key!==v821SessionKey||!v821Trusted)return;
 const x=v821Read();if(!x||x.uid!==session?.user?.id){v821Epoch++;v821Trusted=false;v821Restored=false;login();notice('Connexion terminée sur cet appareil.');}
});
