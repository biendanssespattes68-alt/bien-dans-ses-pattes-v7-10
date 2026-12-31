'use strict';
// Recent trails are a view, not a deletion or a package accounting operation.
function v824Split(rows){
 const sorted=[...rows].sort((a,b)=>String(b.training_date||'').localeCompare(String(a.training_date||''))||
  (Number(b.trail_number)||0)-(Number(a.trail_number)||0)||String(a.id||'').localeCompare(String(b.id||'')));
 return {recent:sorted.slice(0,10),archive:sorted.slice(10)};
}
function v824TrailList(parent,rows,renderDetails){
 const {recent,archive}=v824Split(rows);
 if(!recent.length)return;
 const shell=el('section',null,parent);shell.className='v824-trails';
 el('h3','10 dernières pistes',shell);
 const add=(list,r)=>{
  const details=el('details',null,list);details.className='v824-trail';
  const summary=el('summary',null,details);
  el('strong',[r.training_date?v742Date(r.training_date):'Date non renseignée',r.trail_number?'Piste '+r.trail_number:null,r.dog_name].filter(Boolean).join(' · '),summary);
  el('span',[r.distance_meters==null?'—':Number(r.distance_meters).toLocaleString('fr-FR')+' m',v82Duration(r.duration_seconds),r.result?v743Label(r.result):null].filter(Boolean).join(' · '),summary).className='v824-trail-metrics';
  const body=el('div',null,details);body.className='v824-trail-body';
  let opened=false;details.addEventListener('toggle',()=>{if(details.open&&!opened){opened=true;renderDetails(body,r);}});
 };
 const list=el('div',null,shell);for(const r of recent)add(list,r);
 const history=el('details',null,shell);history.className='v824-history';
 el('summary','🗂 Historique des pistes ('+archive.length+')',history);
 const content=el('div',null,history);
 if(!archive.length){el('p','Aucune piste antérieure.',content);return;}
 let drawn=0,more;
 function append(){const end=Math.min(drawn+20,archive.length);for(;drawn<end;drawn++)add(content,archive[drawn]);if(more){if(drawn===archive.length)more.remove();else more.textContent='Afficher '+Math.min(archive.length-drawn,20)+' autres pistes';}}
 history.addEventListener('toggle',()=>{if(history.open&&!drawn){append();if(drawn<archive.length)more=button(history,'Afficher '+Math.min(archive.length-drawn,20)+' autres pistes',append);}});
}
function v824SharedDetails(body,r){
 for(const [key,label] of [['distance_meters','Distance (m)'],['duration_seconds','Durée (s)'],['trail_age_minutes','Ancienneté (min)'],['location','Localisation'],['traceur_name','Traceur'],['environment','Environnement (historique)'],['weather','Météo'],['temperature','Température (°C)'],['wind_direction','Direction du vent'],['wind_speed','Vitesse du vent'],['exercise_type','Exercice'],['blind_type','Type d’aveugle'],['difficulty','Difficulté'],['objectives','Objectifs'],['result','Résultat'],['instructor_feedback','Bilan de l’instructeur'],['next_objectives','Prochains objectifs']])v743Line(body,label,r[key]);
}
async function v824StoredRecord(ctx,r){
 if(!ctx.live()||!v743ValidId(r.id)||!v743ValidId(r.participant_id))throw Error('Contexte pédagogique modifié.');
 const rows=await api('training_records?id=eq.'+r.id+'&participant_id=eq.'+r.participant_id+'&select=*');
 if(!ctx.live()||rows.length!==1||rows[0].id!==r.id||rows[0].participant_id!==r.participant_id)throw Error('Piste indisponible ou hors contexte.');
 return rows[0];
}
function v824AdminDetails(body,r,ctx,appointments,dogs,client){
 v824SharedDetails(body,r);v743Details(body,'Difficultés observées',r.difficulties_observed);v743Details(body,'Notes privées',r.private_notes);
 const live=()=>ctx.live()&&body.isConnected;
 const suggested=v821Date(Date.parse(r.gpx_dog_start_at||''));
 if(suggested&&suggested!==r.training_date){
  const linked=[...appointments.upcoming,...appointments.past].find(x=>x.p.id===r.participant_id);
  el('p','Date du GPX binôme : '+v742Date(suggested)+' · date enregistrée : '+v742Date(r.training_date),body);
  if(linked?.p.status==='present'&&v821Date(Date.parse(linked.session?.start_at||''))===suggested){
   button(body,'Corriger la date de cette piste',async()=>{
    if(!live())return;const full=await v824StoredRecord(ctx,r);
    if(!live()||full.training_date!==r.training_date||v821Date(Date.parse(full.gpx_dog_start_at||''))!==suggested)throw Error('Piste modifiée. Actualise le dossier.');
    if(!confirm('Corriger la date de cette piste du '+v742Date(r.training_date)+' au '+v742Date(suggested)+' ? La présence et le forfait ne changeront pas.'))return;
    if(!live())return;
    const updated=await api('training_records?id=eq.'+r.id+'&participant_id=eq.'+r.participant_id+'&training_date=eq.'+r.training_date,'PATCH',{training_date:suggested});
    if(!Array.isArray(updated)||updated.length!==1||updated[0].id!==r.id||updated[0].training_date!==suggested)throw Error('Correction non confirmée. Actualise le dossier.');
    if(live())await ctx.reopen();
   });
  }else el('p','La date de la séance ne concorde pas : vérification manuelle nécessaire.',body);
 }
 button(body,'Bilan PDF de la piste',async()=>{if(!live())return;const full=await v824StoredRecord(ctx,r);if(!live())return;const sessions=[...appointments.upcoming,...appointments.past].map(x=>x.session).filter(Boolean);return printPedagogy(ctx.s,[full],appointments.participants,[client],dogs,sessions,undefined,{live});});
 for(const [k,label] of [['runner','traceur'],['dog','binôme']]){
  if(!r['gpx_'+k+'_path'])continue;
  button(body,'Télécharger GPX '+label,async()=>{
   if(!live())return;
   const full=await v824StoredRecord(ctx,r),path=full['gpx_'+k+'_path'];
   if(!live()||!v824ScopedPath(ctx.s,path))throw Error('GPX indisponible ou hors structure.');
   const blob=await gpxStorage(path,'GET');if(!live())return;
   v824SaveBlob(body,blob,[r.dog_name,r.training_date,k].filter(Boolean).join('_')+'.gpx');
  });
 }
}
function v824ScopedPath(s,path){return typeof path==='string'&&path.startsWith(s.id+'/')&&!path.split('/').some(x=>!x||x==='.'||x==='..'||/[%\\?#\x00-\x1f]/.test(x));}
function v824SaveBlob(parent,blob,name){const u=URL.createObjectURL(blob),a=el('a',null,parent);a.href=u;a.download=name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function v824TrackDate(data){const preferred=data.dog||data.runner;return preferred&&Number.isFinite(preferred.start)?v821Date(preferred.start):null;}
// The scan remains on this device. The owner chooses and confirms it in the
// PDF preview; it is never bundled, uploaded or exposed as a URL in GitHub.
let v824SignatureFile=null;
function v824ResetSignature(){v824SignatureFile=null;}
function v824ReportSignature(w,d,add,s,options,uid,epoch){
 const live=()=>session?.user?.id===uid&&v821Epoch===epoch&&$('space').value===s.slug&&(!options.live||options.live());
 if(s.slug!=='bdsp'||s.role!=='admin'||uid!==v743Owner||!live())return;
 const footer=add('div');footer.style.cssText='margin-top:20px;break-inside:avoid;border-top:1px solid #bbb;padding-top:12px';
 add('p','Stéphane Jeannerey',footer);add('p','Éducateur comportementaliste canin · Instructeur certifié EMP · Instructeur certifiant AMI',footer);
 const signed=add('p','Bilan non signé',footer),img=add('img',null,footer);img.hidden=true;img.style.cssText='width:180px;height:85px;object-fit:contain;object-position:left center';
 const controls=add('div',null,footer);controls.className='v824-no-print';
 const label=add('label','Choisir le scan de signature (PNG, JPG ou WebP) : ',controls);
 const input=add('input',null,label);input.type='file';input.accept='image/png,image/jpeg,image/webp';
 const apply=add('button','Valider et signer ce bilan',controls);
 const remove=add('button','Retirer la signature',controls);
 const msg=add('p',v824SignatureFile?'Scan chargé pour cette session.':'Le scan reste sur cet appareil.',controls);
 let url=null;
 const clear=()=>{if(url)URL.revokeObjectURL(url);url=null;img.hidden=true;img.removeAttribute('src');signed.textContent='Bilan non signé';};
 input.onchange=()=>{if(!live()){msg.textContent='Connexion modifiée.';return;}const f=input.files[0];clear();if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>3000000||!f.size){msg.textContent='Image non valide : PNG, JPG ou WebP, 3 Mo maximum.';input.value='';return;}v824SignatureFile=f;msg.textContent='Scan prêt. Vérifie le bilan avant de signer.';};
 apply.onclick=async()=>{if(!live()){msg.textContent='Connexion modifiée : ouvre à nouveau le bilan.';return;}if(!v824SignatureFile){msg.textContent='Sélectionne le scan de signature.';return;}if(!w.confirm('Confirmer la validation et la signature de ce bilan ?'))return;clear();const pending=URL.createObjectURL(v824SignatureFile);try{const preview=new w.Image();preview.src=pending;await preview.decode();if(!live()||!preview.naturalWidth||preview.naturalWidth>6000||preview.naturalHeight>6000)throw Error('Image non valide ou connexion modifiée.');url=pending;img.src=url;img.hidden=false;signed.textContent='Validé et signé le '+new Date().toLocaleString('fr-FR',{timeZone:'Europe/Paris'});msg.textContent='Signature apposée sur cet aperçu. Enregistre le PDF.';}catch(e){URL.revokeObjectURL(pending);msg.textContent=e.message;}};
 remove.onclick=()=>{clear();msg.textContent='Signature retirée de cet aperçu.';};
 w.addEventListener('pagehide',()=>{if(url)URL.revokeObjectURL(url);},{once:true});
}
