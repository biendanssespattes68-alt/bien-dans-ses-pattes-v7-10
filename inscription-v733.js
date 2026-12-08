'use strict';
const base='https://ckhudtypjjbyfebuabpx.supabase.co', key='sb_publishable_Y-r3d4pdh0df88cXtNcfTg_-219sid0';
const structure=new URLSearchParams(location.search).get('structure');
const noms={BDSP:'Bien dans ses pattes',UCRPD:'UCRPD Grand Est',TCEC:'TCEC Altkirch'};
const form=document.getElementById('form'), message=document.getElementById('message'), bouton=document.getElementById('envoyer');
const headers={apikey:key,'Content-Type':'application/json'};
let documents=[];
async function chargerDocuments(){
 if(structure!=='UCRPD')return;
 document.getElementById('documents').hidden=false;
 const liste=document.getElementById('liste-documents');
 bouton.disabled=true;
 try{
 const r=await fetch(base+'/rest/v1/rpc/get_registration_documents',{method:'POST',headers,body:JSON.stringify({p_structure:'ucrpd'}),cache:'no-store'});
 if(!r.ok)throw Error();
 const items=await r.json(); if(!Array.isArray(items))throw Error();
 if(!items.length)liste.textContent='Aucun document officiel disponible actuellement.';
 for(const d of items){
 const bloc=document.createElement('div'), lien=document.createElement('button'); lien.type='button'; lien.textContent='Consulter : '+d.title+' — version '+d.version;
 lien.onclick=async()=>{try{const path=d.file_path.split('/').map(encodeURIComponent).join('/');const res=await fetch(base+'/storage/v1/object/authenticated/official-documents/'+path,{headers:{apikey:key}});if(!res.ok)throw Error();const url=URL.createObjectURL(await res.blob());const a=document.createElement('a');a.href=url;a.download=d.title.replace(/[^\p{L}\p{N} _-]/gu,'_')+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}catch{message.textContent='Impossible de télécharger le document.';}};
 const label=document.createElement('label'), check=document.createElement('input');check.type='checkbox';check.required=!!d.acceptance_required;label.append(check,document.createTextNode(' J’ai pris connaissance de ce document et je l’accepte.'));bloc.append(lien,label);liste.append(bloc);documents.push({d,check});
 }
 bouton.disabled=false;
 }catch{liste.textContent='Impossible de charger les documents. Rechargez la page avant de poursuivre.';}
}
if(!Object.hasOwn(noms,structure)){form.hidden=true;message.textContent='Lien de structure incorrect.';}else{
 const logo=document.getElementById('logo-structure');
 logo.src={BDSP:'bdsp.jpg',UCRPD:'ucrpd.jpg',TCEC:'tcec.jpg'}[structure];
 logo.alt='Logo '+noms[structure];
 logo.hidden=false; logo.style.display='block';
 document.getElementById('titre').textContent='Inscription — '+noms[structure];
 for(const [name,label,type,required] of [['nom','Nom','text',true],['prenom','Prénom','text',true],['email','E-mail','email',true],['telephone','Téléphone','tel',true],['date_naissance','Date de naissance','date',true],['adresse','Adresse','text'],['code_postal','Code postal','text'],['ville','Ville','text'],['nom_chien','Nom du chien','text'],['race_chien','Race','text'],['sexe_chien','Sexe du chien','text'],['naissance_chien','Naissance du chien','date'],['experience','Expérience','text'],['commentaires','Commentaires','text']]){const l=document.createElement('label');l.textContent=label;const i=document.createElement('input');i.name=name;i.type=type;i.required=!!required;i.maxLength=255;if(type==='date'){i.min='1900-01-01';i.max=new Date().toISOString().slice(0,10);}l.append(i);document.getElementById('champs').append(l);}
 chargerDocuments();
 form.onsubmit=async e=>{e.preventDefault();if(bouton.disabled)return;bouton.disabled=true;const data=Object.fromEntries(new FormData(form));data.structure=structure;data.consentement_rgpd=form.elements.consentement_rgpd.checked;data.image_rights_consent=form.elements.image_rights_consent.checked;data.accepted_documents=documents.filter(x=>x.check.checked).map(x=>({document_id:x.d.id,version:x.d.version}));data.turnstile_token=data['cf-turnstile-response'];delete data['cf-turnstile-response'];try{const r=await fetch(base+'/functions/v1/passerelle-inscriptions-v733',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const j=await r.json();message.textContent=j.message||'Erreur '+r.status;if(r.status===201){form.reset();form.hidden=true;}}catch{message.textContent='Connexion impossible. Réessayez.';}finally{bouton.disabled=false;if(window.turnstile)window.turnstile.reset();}};
}
