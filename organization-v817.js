'use strict';
// An owner-only shared identity directory, not an access-rights manager.
const v817ProfileFields='id,person_id,source_client_id,first_name,last_name,portrait_opt_out,portrait_back_only';
const v817AffiliationFields='id,profile_id,space_id,section,roles,qualifications,display_order,active';
const v817SectionLabels={
 bdsp:{lead:'Direction',technical:'Équipe technique et traceurs',student:'Élèves',member:'Membres',committee:'Comité'},
 ucrpd:{lead:'Présidence et direction technique',committee:'Comité',technical:'Équipe technique et traceurs',member:'Adhérents',student:'Élèves'}
};
const v817OrgCanUse=s=>['bdsp','ucrpd'].includes(s?.slug)&&v81CanManage(s);
const v817ProfileOk=p=>p&&v743ValidId(p.id)&&(p.person_id==null||v743ValidId(p.person_id))&&(p.source_client_id==null||v743ValidId(p.source_client_id))&&typeof p.first_name==='string'&&p.first_name.trim().length>0&&(p.last_name==null||typeof p.last_name==='string')&&typeof p.portrait_opt_out==='boolean'&&typeof p.portrait_back_only==='boolean'&&!(p.portrait_opt_out&&p.portrait_back_only);
const v817TextList=a=>Array.isArray(a)&&a.length<=8&&a.every(x=>typeof x==='string'&&x.trim().length>0&&x.length<=180);
const v817AffiliationOk=(s,a)=>a&&a.space_id===s.id&&v743ValidId(a.id)&&v743ValidId(a.profile_id)&&Object.hasOwn(v817SectionLabels[s.slug],a.section)&&v817TextList(a.roles)&&a.roles.length>0&&v817TextList(a.qualifications)&&Number.isInteger(a.display_order)&&typeof a.active==='boolean';
const v817PhotoOk=p=>p&&v743ValidId(p.id)&&typeof p.photo_base64==='string'&&p.photo_base64.length>=24&&p.photo_base64.length<=700000&&p.photo_base64.length%4===0&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(p.photo_base64);
const v817PortraitMode=p=>p?.portrait_opt_out?'none':p?.portrait_back_only?'back':'standard';
const v817Norm=s=>String(s||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function v817Validate(data,s){
 const first_name=String(data.first_name||'').trim(),last_name=String(data.last_name||'').trim()||null;
 const list=x=>String(x||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const roles=list(data.roles),qualifications=list(data.qualifications),section=data.section,display_order=Number(data.display_order);
 if(!first_name||first_name.length>100||last_name?.length>100||/[\x00-\x1f\x7f]/.test(first_name+(last_name||'')))throw Error('Prénom ou nom invalide.');
 if(!Object.hasOwn(v817SectionLabels[s.slug],section)||!roles.length||!v817TextList(roles)||!v817TextList(qualifications)||!Number.isInteger(display_order)||display_order<0||display_order>10000)throw Error('Vérifie les fonctions, qualifications et l’ordre.');
 return {profile:{first_name,last_name},affiliation:{section,roles,qualifications,display_order,active:!!data.active}};
}
function v817Single(a,validate){if(!Array.isArray(a)||a.length!==1||!validate(a[0]))throw Error('Enregistrement non confirmé. Actualise avant de réessayer.');return a[0];}
function v817Name(p){return [p.first_name,p.last_name].filter(Boolean).join(' ');}
async function v817Portrait(file){
 if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>30*1024*1024)throw Error('Choisis une photo JPEG, PNG ou WebP de moins de 30 Mo.');
 const b=await createImageBitmap(file);
 try{
  const side=Math.min(b.width,b.height),canvas=document.createElement('canvas'),out=Math.min(side,440);
  if(!out)throw Error('Image vide.');canvas.width=canvas.height=out;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,out,out);ctx.drawImage(b,(b.width-side)/2,(b.height-side)/2,side,side,0,0,out,out);
  const url=canvas.toDataURL('image/jpeg',.84);const data=url.slice('data:image/jpeg;base64,'.length);
  if(!v817PhotoOk({id:'00000000-0000-4000-8000-000000000001',photo_base64:data}))throw Error('Photo non valide ou trop volumineuse.');
  return data;
 }finally{b.close();}
}
async function v817Organization(c,s,g){
 if(!v817OrgCanUse(s))throw Error('Accès non autorisé.');
 const user=session.user.id,live=()=>v743Live(s,g,user)&&v817OrgCanUse(s)&&current==='Organigramme'&&c.isConnected;
 const toolbar=el('div',null,c);toolbar.className='v812-actions';
 const editor=el('div',null,c),status=el('p','Chargement de l’organigramme…',c);status.setAttribute('role','status');
 const board=el('section',null,c);board.className='v817-board';
 let profiles=[],affiliations=[],portraits=new Map(),clients=[];
 const labels=v817SectionLabels[s.slug];
 const profile=id=>profiles.find(p=>p.id===id);
 const assertLive=()=>{if(!live())throw Error('Espace changé.');};
 function drawPerson(host,a){
  const p=profile(a.profile_id);if(!p)return;
  const card=el('article',null,host);card.className='v817-person'+(a.section==='lead'?' v817-lead':'');
  const avatar=el('div',p.first_name.charAt(0).toUpperCase(),card);avatar.className='v817-avatar';
  const picture=p.portrait_opt_out?null:portraits.get(p.id);
  if(picture){avatar.replaceChildren();const img=el('img',null,avatar);img.src='data:image/jpeg;base64,'+picture;img.alt='Portrait de '+p.first_name;img.decoding='async';}
  el('h3',p.first_name,card);
  for(const role of a.roles)el('p',role,card).className='v817-role';
  if(a.qualifications.length){const q=el('div',null,card);q.className='v817-quals';for(const qualification of a.qualifications)el('strong',qualification,q);}
  const actions=el('div',null,card);actions.className='v817-card-actions';
  button(actions,'Voir la fiche',()=>detail(p,a));
  button(actions,'Modifier',()=>edit(a));
 }
 function detail(p,a){
  editor.replaceChildren();const panel=el('section',null,editor);panel.className='card v817-editor';
  el('h3',v817Name(p),panel);for(const r of a.roles)el('p',r,panel);
  for(const q of a.qualifications)el('p',q,panel);
  if(!p.last_name)el('p','Nom de famille non renseigné.',panel);
  if(p.portrait_opt_out)el('p','Photo non souhaitée.',panel);
  else if(p.portrait_back_only)el('p','Photo de dos uniquement, sans visage visible.',panel);
  if(s.slug==='bdsp'&&p.source_client_id)button(panel,'Ouvrir le dossier élève',()=>v743OpenDossier(s,p.source_client_id,'organigramme'));
  if(s.slug==='ucrpd'&&a.active&&p.source_client_id&&a.section!=='lead')button(panel,'Autoriser le double accès BDSP / UCRPD',async()=>{
   assertLive();if(!confirm('Autoriser '+p.first_name+' à utiliser son compte élève BDSP dans l’UCRPD, sans nouveau mot de passe ?'))return;
   const r=await api('rpc/approve_org_dual_access_v818','POST',{p_profile_id:p.id});assertLive();
   const labels={linked:'Double accès activé.',already_linked:'Double accès déjà actif.',pending:'Double accès préparé : activation dès la connexion avec le compte BDSP confirmé.',conflict:'Dossier ou accès UCRPD existant : vérification nécessaire.',already_consumed:'Autorisation déjà utilisée : contrôle administrateur nécessaire.'};
   notice(labels[r]||'Association non confirmée.');
  });
  button(panel,'Modifier',()=>edit(a));button(panel,'Fermer',()=>editor.replaceChildren());
  panel.scrollIntoView({block:'nearest'});
 }
 async function edit(a){
  assertLive();editor.replaceChildren();const form=el('section',null,editor);form.className='card v817-editor';
  el('h3',a?'Modifier une fiche':'Ajouter une personne',form);
  if(!a&&s.slug==='bdsp'){
   clients=await v743Paged('clients','space_id=eq.'+v743Id(s.id)+'&select=id,space_id,firstname,lastname,person_id,active','lastname.asc,id.asc');
   assertLive();if(!form.isConnected)return;
   clients=clients.filter(x=>x.space_id===s.id&&x.active&&v743ValidId(x.id)&&v743ValidId(x.person_id));
  }
  const available=profiles.filter(x=>!affiliations.some(y=>y.profile_id===x.id));
  const sources=clients.filter(x=>!profiles.some(y=>y.person_id===x.person_id||y.source_client_id===x.id));
  const relation=a?null:select(form,'Profil à utiliser',[
    ['new','Nouvelle personne (hors dossier élève)'],
    ...available.map(x=>['profile:'+x.id,'Personne existante · '+v817Name(x)]),
    ...sources.map(x=>['client:'+x.id,'Dossier élève · '+[x.firstname,x.lastname].filter(Boolean).join(' ')])
  ]);
  let chosen=a?profile(a.profile_id):null,source=null;
  const first=field(form,'Prénom (affiché)',chosen?.first_name||'');first.maxLength=100;
  const last=field(form,'Nom de famille (dans la fiche)',chosen?.last_name||'');last.maxLength=100;
  if(relation)relation.onchange=()=>{
   chosen=available.find(x=>'profile:'+x.id===relation.value)||null;
   source=sources.find(x=>'client:'+x.id===relation.value)||null;
   first.value=chosen?.first_name||source?.firstname||'';last.value=chosen?.last_name||source?.lastname||'';
   mode.value=v817PortraitMode(chosen);photo.value='';syncPhoto();
  };
  const section=select(form,'Groupe',Object.entries(labels));section.value=a?.section||(s.slug==='bdsp'?'student':'member');
  const roles=el('textarea',null,el('label','Fonctions (une par ligne)',form));roles.rows=3;roles.value=(a?.roles||[]).join('\n');
  const qualifications=el('textarea',null,el('label','Qualifications (une par ligne)',form));qualifications.rows=3;qualifications.value=(a?.qualifications||[]).join('\n');
  const order=field(form,'Ordre d’affichage',a?.display_order??0,'number');order.min=0;order.max=10000;
  const active=el('input',null,el('label','Visible dans cet organigramme',form));active.type='checkbox';active.checked=a?.active!==false;
  const mode=select(form,'Préférence de photo',[['standard','Photo selon accord de la personne'],['back','Photo de dos uniquement, sans visage visible'],['none','Aucune photo']]);mode.value=v817PortraitMode(chosen);
  const photo=el('input',null,el('label','Remplacer le portrait privé (facultatif, recadrage carré)',form));photo.type='file';photo.accept='image/jpeg,image/png,image/webp';
  const confirmBack=el('input',null,el('label','Je confirme que cette photo montre la personne de dos, sans visage visible',form));confirmBack.type='checkbox';
  function syncPhoto(){photo.disabled=mode.value==='none';if(photo.disabled)photo.value='';confirmBack.parentElement.hidden=mode.value!=='back';confirmBack.checked=false;}mode.onchange=syncPhoto;photo.onchange=()=>{confirmBack.checked=false;};syncPhoto();
  el('p','Le prénom et le portrait sont communs aux deux structures ; les fonctions sont propres à chacune. Aucun droit de connexion n’est modifié.',form).className='v817-note';
  button(form,'Enregistrer',async()=>{
   assertLive();const d=v817Validate({first_name:first.value,last_name:last.value,roles:roles.value,qualifications:qualifications.value,section:section.value,display_order:order.value,active:active.checked},s);
   const oldMode=v817PortraitMode(chosen),nextMode=mode.value;
   if(chosen&&((oldMode==='none'&&nextMode!=='none')||(oldMode==='back'&&nextMode==='standard'))&&!confirm('Cette personne a limité les photos. Son accord a-t-il changé ?'))return;
   if(chosen&&oldMode!==nextMode&&nextMode!=='standard'&&portraits.has(chosen.id)&&!confirm('Retirer les portraits non compatibles des deux organigrammes ?'))return;
   if(!chosen||oldMode!==nextMode){d.profile.portrait_opt_out=nextMode==='none';d.profile.portrait_back_only=nextMode==='back';}
   if(nextMode==='back'&&photo.files?.[0]&&!confirmBack.checked)throw Error('Confirme que la photo est de dos, sans visage visible.');
   const photoData=nextMode!=='none'&&photo.files?.[0]?await v817Portrait(photo.files[0]):null;assertLive();
   if(!chosen&&!source&&profiles.some(x=>v817Norm(x.first_name)===v817Norm(d.profile.first_name)&&(!d.profile.last_name||v817Norm(x.last_name)===v817Norm(d.profile.last_name))))throw Error('Une personne similaire existe déjà. Sélectionne sa fiche plutôt que de créer un doublon.');
   let saved=chosen;
   if(chosen){
    saved=v817Single(await api('organization_profiles_v817?id=eq.'+v743Id(chosen.id)+'&select='+v817ProfileFields,'PATCH',d.profile),p=>v817ProfileOk(p)&&p.id===chosen.id);
   }else{
    saved=v817Single(await api('organization_profiles_v817?select='+v817ProfileFields,'POST',{...d.profile,person_id:source?.person_id||null,source_client_id:source?.id||null}),v817ProfileOk);
   }
   assertLive();try{
    if(a)v817Single(await api('organization_affiliations_v817?id=eq.'+v743Id(a.id)+'&space_id=eq.'+v743Id(s.id)+'&select='+v817AffiliationFields,'PATCH',d.affiliation),x=>v817AffiliationOk(s,x)&&x.id===a.id&&x.profile_id===saved.id);
    else v817Single(await api('organization_affiliations_v817?select='+v817AffiliationFields,'POST',{...d.affiliation,space_id:s.id,profile_id:saved.id}),x=>v817AffiliationOk(s,x)&&x.profile_id===saved.id);
    assertLive();
    if(photoData)v817Single(await api('organization_portraits_v817?on_conflict=id&select=id','POST',{id:saved.id,photo_base64:photoData,back_view_confirmed:nextMode==='back'&&confirmBack.checked},'resolution=merge-duplicates,return=representation'),x=>x.id===saved.id);
   }catch(e){if(live())await render();throw Error('Fiche personnelle enregistrée ; affiliation ou portrait non confirmé. Vérifie avant de réessayer.');}
   if(live()){await render();notice('Organigramme mis à jour.');}
  });
  if(chosen&&portraits.has(chosen.id))button(form,'Retirer le portrait',async()=>{
   if(!confirm('Retirer ce portrait dans les deux organigrammes ?'))return;
   assertLive();const ret=await api('organization_portraits_v817?id=eq.'+v743Id(chosen.id)+'&select=id','DELETE');v817Single(ret,x=>x.id===chosen.id);if(live())await render();
  });
  button(form,'Annuler',()=>editor.replaceChildren());form.scrollIntoView({block:'nearest'});
 }
 button(toolbar,'Ajouter une personne',()=>edit(null));
 button(toolbar,'Imprimer / PDF',()=>{
  assertLive();const popup=window.open('','_blank');if(!popup)throw Error('Autorise les fenêtres contextuelles pour imprimer.');
  popup.document.title='Organigramme — '+(s.slug==='bdsp'?'Bien dans ses pattes':'UCRPD Grand Est');
  const clone=board.cloneNode(true);clone.querySelectorAll('button,.v817-card-actions').forEach(n=>n.remove());popup.document.body.append(popup.document.importNode(clone,true));
  const css=popup.document.createElement('style');css.textContent='@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:12px Arial;color:#24312b;margin:12px}.v817-banner{text-align:center}.v817-group{margin:12px 0}.v817-group>h3{margin:8px 0;border-bottom:1px solid #ccd4cf;padding-bottom:5px}.v817-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.v817-person{break-inside:avoid;text-align:center;border:1px solid #ccd4cf;border-radius:12px;padding:8px}.v817-lead{grid-column:1/-1}.v817-avatar{width:65px;height:65px;border-radius:50%;overflow:hidden;margin:auto;display:grid;place-items:center;background:#e4ebdf;font-size:26px}.v817-avatar img{width:100%;height:100%;object-fit:cover}.v817-person h3{margin:5px 0;font-size:15px}.v817-role{margin:2px 0}.v817-quals{display:flex;gap:8px;margin-top:8px}.v817-quals>strong{flex:1;padding:8px;border:1px solid #ccd4cf;border-radius:8px}button{padding:10px}@media print{button{display:none}}';popup.document.head.append(css);
  const print=popup.document.createElement('button');print.textContent='Imprimer / Enregistrer en PDF';print.onclick=()=>popup.print();popup.document.body.prepend(print);
 });
 try{
  [profiles,affiliations]=await Promise.all([
   v743Paged('organization_profiles_v817','select='+v817ProfileFields,'first_name.asc,id.asc'),
   v743Paged('organization_affiliations_v817','space_id=eq.'+v743Id(s.id)+'&select='+v817AffiliationFields,'display_order.asc,id.asc')
  ]);assertLive();
  if(profiles.some(p=>!v817ProfileOk(p))||affiliations.some(a=>!v817AffiliationOk(s,a)||!profile(a.profile_id)))throw Error('Organigramme incohérent.');
  if(!profiles.length&&!affiliations.length){status.textContent='Aucun profil disponible ou accès retiré.';return;}
  const ids=affiliations.filter(a=>!profile(a.profile_id).portrait_opt_out).map(a=>a.profile_id);
  let portraitWarning=false;
  for(let i=0;i<ids.length;i+=12){
   const subset=ids.slice(i,i+12);const requested=new Set(subset);
   try{
    // Match the server projection to the validation contract. Never infer
    // confirmation for a back-view-only profile from a missing field.
    const result=await api('organization_portraits_v817?id=in.('+subset.map(v743Id).join(',')+')&select=id,photo_base64,back_view_confirmed');assertLive();
    if(!Array.isArray(result)||result.some(p=>!p||!requested.has(p.id))||new Set(result.map(p=>p.id)).size!==result.length){portraitWarning=true;continue;}
    for(const p of result){
     if(!v817PhotoOk(p)||typeof p.back_view_confirmed!=='boolean'||(profile(p.id).portrait_back_only&&!p.back_view_confirmed)){portraitWarning=true;continue;}
     portraits.set(p.id,p.photo_base64);
    }
   }catch(e){if(!live())return;portraitWarning=true;}
  }
  const active=affiliations.filter(a=>a.active);status.textContent=active.length+' personne'+(active.length===1?'':'s')+' · Organigramme privé'+(portraitWarning?' · Certains portraits indisponibles':'');
  const header=el('div',null,board);header.className='v817-banner';el('h2',s.slug==='bdsp'?'Bien dans ses pattes':'UCRPD Grand Est',header);
  for(const [section,label] of Object.entries(labels)){
   const members=active.filter(a=>a.section===section);if(!members.length)continue;
   const group=el('section',null,board);group.className='v817-group';el('h3',label,group);
   const grid=el('div',null,group);grid.className='v817-grid';
   for(const a of members)drawPerson(grid,a);
  }
  if(!active.length)el('p','Aucune personne visible.',board);
  const inactive=affiliations.filter(a=>!a.active);
  if(inactive.length){const d=el('details',null,c);el('summary','Fiches masquées ('+inactive.length+')',d);for(const a of inactive){const line=el('div',null,d);el('span',v817Name(profile(a.profile_id))+' ',line);button(line,'Modifier',()=>edit(a));}}
 }catch(e){if(live())status.textContent='Organigramme indisponible : '+e.message;}
}
