'use strict';
const base='https://ckhudtypjjbyfebuabpx.supabase.co/rest/v1/rpc/';
const publishable='sb_publishable_Y-r3d4pdh0df88cXtNcfTg_-219sid0';
const token=location.hash.slice(1),form=document.querySelector('#signup'),status=document.querySelector('#status');
const set=(id,v)=>{document.querySelector('#'+id).textContent=v;};
async function rpc(name,body){
 const r=await fetch(base+name,{method:'POST',headers:{apikey:publishable,'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body)});
 if(!r.ok)throw Error('Demande indisponible. Vérifie les informations ou contacte Bien dans ses pattes.');
 return r.json();
}
const fmt=t=>new Date(t).toLocaleString('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'});
(async()=>{
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(token)){set('title','Lien invalide');return;}
 try{const rows=await rpc('stage_public_info_v829',{p_token:token});if(rows.length!==1){set('title','Inscriptions fermées ou lien indisponible');return;}const r=rows[0];set('title',r.title);set('date',fmt(r.start_at)+' — '+fmt(r.end_at));set('location',r.location);set('description',r.description);form.hidden=false;}
 catch(e){set('title','Stage indisponible');status.textContent=e.message;}
})();
form.addEventListener('submit',async e=>{
 e.preventDefault();const button=form.querySelector('button');if(button.disabled||!form.reportValidity())return;button.disabled=true;const x=new FormData(form);status.textContent='Envoi sécurisé…';
 try{const ok=await rpc('stage_external_signup_v829',{p_token:token,p_first:x.get('first'),p_last:x.get('last'),p_email:x.get('email'),p_dog:x.get('dog'),p_experience:x.get('experience'),p_consent:x.get('consent')==='on'});if(ok!==true)throw Error('Enregistrement non confirmé.');
 form.reset();form.hidden=true;status.textContent='Demande prise en compte. Bien dans ses pattes devra confirmer ta place. Aucun compte n’a été créé.';}
 catch(err){status.textContent=err.message;button.disabled=false;}
});
