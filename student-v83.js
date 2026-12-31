'use strict';
// V8.3 — the student's existing private data, on one screen. No new server grants,
// no saved offline data, and no booking/payment/qualification writes from the overview.
const v83RpcOptions=Object.freeze({
 dogs:'get_my_dogs',appointments:'get_my_appointments',packages:'get_my_packages',
 certificates:'get_my_certifications_v742',training:'get_my_training_v82',
});
function v83ScopedRows(rows,type,s,ids){
 if(!Array.isArray(rows))throw Error('Réponse indisponible.');
 if(type==='appointments')return rows.filter(r=>r&&r.structure===s.name);
 if(type==='dogs'||type==='packages')return rows.filter(r=>r&&ids.has(r.client_id));
 if(type==='certificates'||type==='training')return rows.filter(r=>r&&r.space_id===s.id&&ids.has(r.client_id));
 throw Error('Rubrique inconnue.');
}
function v83Upcoming(rows,now=Date.now()){
 return rows.filter(r=>r.session_status==='planned'&&['pending','confirmed','present'].includes(r.booking_status)
 && Number.isFinite(Date.parse(r.start_at))&&Number.isFinite(Date.parse(r.end_at))
 && Date.parse(r.end_at)>now&&Date.parse(r.end_at)>Date.parse(r.start_at))
 .sort((a,b)=>Date.parse(a.start_at)-Date.parse(b.start_at));
}
function v83Initials(name){
 return String(name||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(p=>Array.from(p)[0]).join('').toLocaleUpperCase('fr-FR')||'—';
}
function v83DateLabel(value){
 const t=new Date(value);return Number.isNaN(t.getTime())?'Date non renseignée':t.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Paris'});
}
function v83TimeRange(start,end){
 const a=new Date(start),b=new Date(end);
 if(Number.isNaN(a.getTime())||Number.isNaN(b.getTime()))return 'Horaire non renseigné';
 const opts={hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'};
 const same=a.toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'})===b.toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'});
 return a.toLocaleTimeString('fr-FR',opts)+' – '+(same?b.toLocaleTimeString('fr-FR',opts):v742Timestamp(end));
}
function v83Navigate(label,live){
 if(!live())return;current=label;window.scrollTo(0,0);return render();
}
function v83Section(parent,title,target,live){
 const panel=el('section',null,parent);panel.className='v83-panel';
 const header=el('div',null,panel);header.className='v83-section-head';
 el('h3',title,header);
 if(target){const link=button(header,target,()=>v83Navigate(target,live));link.className='v83-detail-link';}
 const body=el('div',null,panel);body.className='v83-section-body';el('p','Chargement…',body).className='v83-muted';
 return {panel,body};
}
async function v83LoadSection(body,read,paint,live){
 if(!live())return false;
 body.replaceChildren();el('p','Chargement…',body).className='v83-muted';
 try{
  const rows=await read();if(!live())return false;
  body.replaceChildren();await paint(rows,body);return live();
 }catch{
  if(live()){
   body.replaceChildren();el('p','Cette rubrique est temporairement indisponible.',body);
   button(body,'Réessayer',()=>v83LoadSection(body,read,paint,live));
  }
  return false;
 }
}
function v83Avatar(parent,name,kind){
 const avatar=el('span',v83Initials(name),parent);
 avatar.className='v83-avatar '+(kind==='person'?'v83-avatar-person':'v83-avatar-dog');
 avatar.setAttribute('aria-hidden','true');return avatar;
}
async function v83AttachPhoto(avatar,target,live){
 if(!target||!v8PhotoPath(target,target.photo_path))return;
 try{
  const blob=await v8PhotoRequest(target,target.photo_path);
  if(!live()||!avatar.isConnected||!/^image\/(jpeg|png|webp)$/.test(blob.type))return;
  const url=URL.createObjectURL(blob);v8PhotoUrls.add(url);
  avatar.replaceChildren();const img=el('img',null,avatar);img.src=url;img.alt='';
 }catch{if(live())avatar.title='Photo temporairement indisponible';}
}
function v83RenderAppointments(rows,body,live){
 const list=v83Upcoming(rows);
 if(!list.length){el('p','Aucune séance à venir pour le moment.',body);return;}
 const paint=(container,r,first=false)=>{
  const item=el('article',null,container);item.className='v83-appointment'+(first?' v83-appointment-next':'');
  const date=el('div',null,item);date.className='v83-appointment-date';el('strong',v83DateLabel(r.start_at),date);el('span',v83TimeRange(r.start_at,r.end_at),date);
  const title=el('div',null,item);title.className='v83-appointment-title';el('strong',r.title||'Séance',title);
  const status=el('span',({pending:'En attente',confirmed:'Confirmée',present:'Présent'})[r.booking_status],title);status.className='v742-status';status.dataset.state=r.booking_status==='confirmed'||r.booking_status==='present'?'valid':'inactive';
  if(r.dog_name)el('p',r.dog_name,item);
  if(r.location)el('p',r.location,item);
  else if(r.booking_status==='pending')el('p','Lieu communiqué lorsque la réservation est confirmée.',item).className='v83-muted';
  if(r.meeting_instructions){const more=el('details',null,item);el('summary','Consignes de rendez-vous',more);el('p',r.meeting_instructions,more);}
 };
 list.slice(0,3).forEach((r,i)=>paint(body,r,i===0));
 if(list.length>3){const more=el('details',null,body);more.className='v83-more';el('summary','Afficher les '+(list.length-3)+' autres séances',more);for(const r of list.slice(3))paint(more,r);}
}
function v83RenderCertificates(rows,body,s,live){
 if(!rows.length){el('p','Aucun certificat ni examen enregistré.',body);return;}
 const results={passed:'Réussi',failed:'Non validé',planned:'Prévu',cancelled:'Annulé'};
 const sorted=[...rows].sort((a,b)=>String(b.exam_date||'').localeCompare(String(a.exam_date||''))||String(a.certification_name||'').localeCompare(String(b.certification_name||''),'fr'));
 for(const item of sorted){
  const row=el('article',null,body);row.className='v83-cert-row';
  const head=el('div',null,row);head.className='v83-cert-head';
  el('strong',item.certification_name||'Certificat / examen',head);
  const badge=el('span',results[item.result]||'État non renseigné',head);badge.className='v742-status';badge.dataset.state=item.result==='passed'?'valid':'inactive';
  const description=[item.dog_name||item.holder_name,item.issuing_organization,item.level,item.exam_date?v742Date(item.exam_date):null].filter(Boolean).join(' · ');
  if(description)el('p',description,row);
  if(item.result==='passed'){
   if(item.has_pdf===true&&v742Uuid.test(item.certification_id||'')&&v742Uuid.test(item.client_id||'')&&(!item.dog_id||v742Uuid.test(item.dog_id))){
    const actions=el('div',null,row);actions.className='v83-doc-actions';
    button(actions,'Ouvrir / imprimer le PDF',()=>{if(live())return v742Download(s,item,true);});
    button(actions,'Télécharger le PDF',()=>{if(live())return v742Download(s,item);});
   }else el('p',v82IsAmi(item)?'Examen réussi — certificat PDF fourni par l’AFC non déposé ou non disponible.':'Certificat obtenu — PDF non déposé ou non disponible.',row).className='v83-muted';
  }
 }
}
function v83RenderTraining(rows,body){
 if(!rows.length){el('p','Aucune piste pédagogique enregistrée pour le moment.',body);return;}
 const dogs=new Map(rows.filter(r=>r.dog_id).map(r=>[r.dog_id,r.dog_name||'Chien']));
 v82ProgressPanel(body,rows,[...dogs.entries()],v824SharedDetails);
}
async function v83RenderTeam(parent,s,profiles,ids,g,live){
 const hero=el('section',null,parent);hero.className='v83-hero';
 const intro=el('div',null,hero);intro.className='v83-hero-intro';
 const first=profiles[0],name=[first.firstname,first.lastname].filter(Boolean).join(' ');
 const personAvatar=v83Avatar(intro,name,'person');const copy=el('div',null,intro);
 el('h3',first.firstname?'Bonjour '+first.firstname+' !':'Bienvenue !',copy).className='v83-greeting';
 if(name)el('p',name,copy);
 const team=el('div',null,hero);team.className='v83-team';
 const photoDetails=el('details',null,hero);photoDetails.className='v83-edit-photos';
 el('summary','Modifier mes photos',photoDetails);const editor=el('div',null,photoDetails);
 let editorOpened=false;
 photoDetails.addEventListener('toggle',()=>{if(!live()||!photoDetails.open||editorOpened)return;editorOpened=true;for(const p of profiles)void v8PhotoPanel(editor,s,p.client_id,g);});
 const contacts=el('details',null,hero);contacts.className='v83-contact';
 el('summary','Mes coordonnées',contacts);
 for(const p of profiles){
  const item=el('div',null,contacts);
  if(profiles.length>1)el('strong',[p.firstname,p.lastname].filter(Boolean).join(' ')||'Profil',item);
  if(p.email)el('p','E-mail : '+p.email,item);
  if(p.phone)el('p','Téléphone : '+p.phone,item);
  if(!p.email&&!p.phone)el('p','Aucune coordonnée enregistrée.',item);
 }
 const dogAvatars=new Map();
 const loadDogs=()=>api('rpc/'+v83RpcOptions.dogs,'POST',{}).then(r=>v83ScopedRows(r,'dogs',s,ids));
 return v83LoadSection(team,loadDogs,async(dogs,body)=>{
  dogAvatars.clear();
  if(!dogs.length){el('p','Aucun chien actif dans cet espace.',body).className='v83-muted';}
  else{
   const grid=el('div',null,body);grid.className='v83-dog-grid';
   for(const dog of dogs){
    if(!v742Uuid.test(dog.dog_id||''))continue;
    const card=el('div',null,grid);card.className='v83-dog';
    const avatar=v83Avatar(card,dog.name,'dog');dogAvatars.set(dog.dog_id,{avatar,client_id:dog.client_id});
    const info=el('div',null,card);el('strong',dog.name||'Chien',info);
    if(dog.breed)el('p',dog.breed,info);
    if(dog.mantrailing_level)el('p','Niveau renseigné : '+dog.mantrailing_level,info);
   }
   button(body,'Mes chiens',()=>v83Navigate('Mes chiens',live)).className='v83-detail-link';
  }
  // Existing authenticated, per-client photo targets. No public image URLs.
  for(const p of profiles){
   if(!live())return;
   try{
    const targets=await api('rpc/get_profile_photo_targets_v8','POST',{p_space_id:s.id,p_client_id:p.client_id});
    if(!live()||!Array.isArray(targets))continue;
    for(const t of targets){
     if(!v742Uuid.test(t.target_id||''))continue;
     if(t.kind==='person'&&p.client_id===first.client_id)void v83AttachPhoto(personAvatar,t,live);
     if(t.kind==='dog'&&dogAvatars.get(t.target_id)?.client_id===p.client_id)void v83AttachPhoto(dogAvatars.get(t.target_id).avatar,t,live);
    }
   }catch{/* Photos are optional; names remain available. */}
  }
 },live);
}
async function v83RenderHome(parent,s,profiles,g){
 const user=session?.user?.id;
 if(!user||s.role!=='client'||!Array.isArray(profiles))throw Error('Accès élève requis.');
 const own=profiles.filter(p=>p&&p.structure===s.name&&v742Uuid.test(p.client_id||''));
 if(!own.length)throw Error('Aucun dossier actif.');
 const ids=new Set(own.map(p=>p.client_id));
 const shell=el('div',null,parent);shell.className='v83-home';
 const live=()=>g===generation&&session?.user?.id===user&&$('space').value===s.slug&&shell.isConnected;
 const hero=el('div',null,shell),grid=el('div',null,shell);grid.className='v83-home-grid';
 const sections=[
  ['appointments','Prochaines séances','Mes rendez-vous',(r,b)=>v83RenderAppointments(r,b,live)],
  ...(s.slug==='bdsp'?[['packages','Forfaits et historique','Mes forfaits',(r,b)=>v742RenderPackages(b,s,r)]]:[]),
  ['certificates','Certificats et examens','Mes certificats',(r,b)=>v83RenderCertificates(r,b,s,live)],
  ...(s.slug==='bdsp'?[['stageCertificates','Certificats de stage',null,(r,b)=>v831RenderStageCertificates(b,s,r,live)]]:[]),
  ['training','Ma progression','Mon suivi pédagogique',v83RenderTraining],
 ];
 const work=[v83RenderTeam(hero,s,own,ids,g,live)];
 for(const [kind,title,route,paint] of sections){
  const {body}=v83Section(grid,title,route,live);
  body.classList.add('v83-'+kind);
  work.push(v83LoadSection(body,async()=>{
   if(kind==='stageCertificates')return v831LoadStageCertificates(s,[...ids],live);
   const args=['certificates','training'].includes(kind)?{p_space_id:s.id}:{};
   const rows=await api('rpc/'+v83RpcOptions[kind],'POST',args);
   return v83ScopedRows(rows,kind,s,ids);
  },paint,live));
 }
 const results=await Promise.all(work);return live()&&results.every(Boolean);
}
