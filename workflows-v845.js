'use strict';
// V8.45 — preparation is a factual administrative checklist, not permission to award an AMI brevet.
const v845ExamLabels={prepare:'Dossier à préparer',ready:'Préparation administrative complète',review:'Pièces / données à vérifier',assemble:'Dossier AFC à assembler / transmettre',sent:'Transmission déclarée · en attente',certificate:'Certificat officiel à déposer / vérifier',complete:'Reconnaissance déclarée et PDF déposé',failed:'Décision non validée enregistrée',cancelled:'Annulé'};
const v845Has=v=>typeof v==='string'&&!!v.trim();
const v845Day=x=>Number.isFinite(Date.parse(x))?new Date(x).toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}):'';
const v845DateOK=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
function v845ExamState(r,c,d,auths,memberships,certs){
 if(r.result==='cancelled')return {key:'cancelled',missing:[]};
 const planned=r.result==='planned',missing=[],need=(v,label)=>{if(!v)missing.push(label);};
 need(c&&c.id===r.client_id&&v845Has(c.firstname)&&v845Has(c.lastname)&&(!planned||c.active===true),'Conducteur à vérifier');
 need(d&&d.id===r.dog_id&&d.client_id===r.client_id&&v845Has(d.name)&&(!planned||d.active===true),'Chien à associer / vérifier');
 need(v845Has(d?.identification_number),'Puce / identification du chien');
 need(v845DateOK(r.exam_date),'Date de l’examen');
 need(Object.hasOwn(v832Fees,r.level),'Niveau MT1 à MT5');
 need(v845Has(r.examiner_name),'Examinateur');
 need(v845Has(r.ami_exam_location),'Lieu');
 need(v845Has(r.ami_traceur_name),'Traceur');
 need(v845Has(r.ami_grid_reference),'Référence de la grille officielle');
 if(memberships===null)missing.push('Adhésion AFC : vérification indisponible');
 else need(memberships.filter(m=>v814ValidAt([m],r.exam_date)).length===1,'Une seule adhésion AFC vérifiée valable à la date');
 if(planned){
  need(v82AmiAuthValid(auths,r.level,r.exam_date)&&auths.some(a=>a.active&&a.level===r.level&&(!a.authorization_date||a.authorization_date<=r.exam_date)&&(!a.expiry_date||a.expiry_date>=r.exam_date)),'Habilitation AMI valable à la date de l’examen');
  return {key:missing.length?'prepare':'ready',missing};
 }
 if(!['passed','failed'].includes(r.result))return {key:'review',missing:[...missing,'Décision à vérifier']};
 const evidence=v82AmiEvidenceError(r);if(evidence)missing.push(evidence);
 if(missing.length)return {key:'review',missing};
 if(r.result==='failed')return {key:'failed',missing};
 if(r.ami_recognition_status==='recognized'){
  const pdf=certs?.get(r.id);return {key:pdf===true?'complete':'certificate',missing:pdf===true?[]:[certs===null?'État du PDF officiel non vérifié':'PDF officiel non confirmé dans le registre']};
 }
 if(r.ami_recognition_status==='submitted')return {key:'sent',missing:[]};
 return {key:'assemble',missing:[]};
}
async function v845CertificateIndex(s){
 try{
  const rows=await api('rpc/get_certificate_registry_v86','POST',{p_space_id:s.id});
  if(!Array.isArray(rows)||rows.some(r=>r.space_id!==s.id||!v743ValidId(r.certification_id)||typeof r.has_pdf!=='boolean'))return null;
  const m=new Map(rows.map(r=>[r.certification_id,r.has_pdf]));return m.size===rows.length?m:null;
 }catch{return null;}
}
function v845ExamCard(parent,r,state,edit){
 const box=el('div',null,parent);box.className='v845-exam-readiness';el('strong',v845ExamLabels[state.key]||'À vérifier',box);
 if(state.missing.length){const d=el('details',null,box);el('summary',state.missing.length+' point(s) à vérifier',d);const ul=el('ul',null,d);for(const x of state.missing)el('li',x,ul);}
 if(state.key==='ready')el('p','Contrôles administratifs renseignés : vérifier les conditions réelles et la grille officielle avant l’examen.',box).className='v742-caption';
 if(state.key==='assemble')el('p','Joindre les 2 originaux au PDF binôme avant toute transmission.',box).className='v742-caption';
 if(r.ami_submission_date)v743Line(box,'Transmission déclarée le',v742Date(r.ami_submission_date));
 if(r.ami_recognition_date)v743Line(box,'Reconnaissance déclarée le',v742Date(r.ami_recognition_date));
 if(state.key==='assemble')button(box,'Déclarer la transmission réelle',()=>edit(r,'submitted'));
 if(state.key==='sent')button(box,'Déclarer la reconnaissance officielle',()=>edit(r,'recognized'));
}
// Stage registration and linking only use the owner's scoped register.
const v845LinkFields='training_record_id,participant_id,stage_id,space_id,linked_at';
const v845TrackFields='id,participant_id,training_date,trail_number,distance_meters,duration_seconds,gpx_dog_path,gpx_runner_path,result';
function v845StageSummary(parent,r,entries,latest,reports,links){
 const pending=entries.filter(e=>e.status==='pending').length,present=entries.filter(e=>e.status==='present');
 const occupied=entries.filter(e=>['confirmed','present'].includes(e.status)).length;
 const cert=present.filter(e=>latest.has(e.id)).length,bilan=present.filter(e=>reports.has(e.id)).length;
 const pieces=[Math.max(0,r.capacity-occupied)+' place(s) restante(s)',pending+' demande(s) à traiter'];
 if(Date.parse(r.start_at)<=Date.now())pieces.push(present.length+' présent(s)',cert+'/'+present.length+' certificat(s) signé(s)',bilan+'/'+present.length+' bilan(s) signé(s)');
 if(links!==null)pieces.push(links.filter(l=>l.stage_id===r.id).length+' piste(s) rattachée(s)');else pieces.push('Rattachements non vérifiés');
 el('p',pieces.join(' · '),parent).className='v742-caption';
}
function v845StageRegistration(parent,s,r,getPupils,dogChoices,live){
 if(Date.parse(r.start_at)<=Date.now())return;
 const box=el('details',null,parent);el('summary','Ajouter un élève existant au stage',box);
 let loaded=false;
 box.addEventListener('toggle',async()=>{
  if(!box.open||loaded||!live())return;loaded=true;
  const area=el('div',null,box);try{
   const pupils=await getPupils();if(!live())return;
   const client=select(area,'Élève à inscrire',[['','Choisir'],...pupils.map(p=>[p.id,p.firstname+' '+p.lastname])]);
   const dog=select(area,'Chien participant',[['','Sans chien / traceur']]);let dogSeq=0;
   client.onchange=async()=>{const mine=++dogSeq,id=client.value;dog.replaceChildren();el('option','Chargement…',dog).value='';dog.disabled=true;
    try{const choices=await dogChoices(id);if(!live()||mine!==dogSeq)return;dog.replaceChildren();for(const [v,t] of choices)el('option',t,dog).value=v;dog.disabled=false;}catch(e){if(live()&&mine===dogSeq)notice(e.message);}
   };
   el('p','Confirme une place pour une fiche existante, sans créer de compte, de réservation Reservio, de règlement ni de décompte.',area).className='v742-caption';
   const yes=field(area,'Je confirme cette place avec l’élève','','checkbox');
   button(area,'Confirmer cette inscription',async()=>{if(!live()||!yes.checked||!v743ValidId(client.value)||!pupils.some(p=>p.id===client.value)||dog.disabled)throw Error('Choisis l’élève et confirme la place.');
    const saved=await api('rpc/stage_admin_add_v845','POST',{p_stage:r.id,p_client:client.value,p_dog:dog.value||null});
    if(!live())return;if(!v743ValidId(saved))throw Error('Inscription non confirmée. Actualise les participants avant de réessayer.');
    await render();notice('Place confirmée, sans réinscription ni décompte.');
   });
  }catch(e){area.remove();loaded=false;if(live())notice(e.message);}
 });
}
async function v845StageCandidates(s,r,entry,live){
 if(!live()||entry.space_id!==s.id||entry.stage_id!==r.id||entry.status!=='present'||!v743ValidId(entry.client_id)||!v743ValidId(entry.dog_id))throw Error('Binôme présent à identifier.');
 const from=v845Day(r.start_at),to=v845Day(r.end_at);if(!from||!to||from>to)throw Error('Période de stage invalide.');
 const scope='space_id=eq.'+v743Id(s.id)+'&client_id=eq.'+v743Id(entry.client_id)+'&dog_id=eq.'+v743Id(entry.dog_id)+'&status=eq.present';
 const participants=await v743Paged('session_participants',scope+'&select=id,space_id,client_id,dog_id,status');
 if(!live())throw Error('Contexte modifié.');
 const ids=new Set(participants.filter(p=>v743ValidId(p.id)&&p.space_id===s.id&&p.client_id===entry.client_id&&p.dog_id===entry.dog_id&&p.status==='present').map(p=>p.id));
 const tracks=await v743Batch('training_records','participant_id',[...ids],v845TrackFields,'training_date=gte.'+from+'&training_date=lte.'+to);
 if(!live())throw Error('Contexte modifié.');
 return tracks.filter(t=>ids.has(t.participant_id)&&v743ValidId(t.id)&&v845DateOK(t.training_date)&&t.training_date>=from&&t.training_date<=to&&t.training_date<=v82ParisToday()).sort((a,b)=>a.training_date.localeCompare(b.training_date)||a.trail_number-b.trail_number);
}
function v845StageTrailPanel(parent,s,r,entry,links,live){
 if(entry.status!=='present'||!entry.client_id||!entry.dog_id)return;
 const box=el('details',null,parent);el('summary','Pistes pédagogiques du stage',box);
 const target=el('div',null,box);let seq=0;
 async function reload(){
  const mine=++seq;const active=()=>live()&&box.isConnected&&mine===seq;
  target.replaceChildren();el('p','Vérification des pistes…',target);
  try{
   const candidates=await v845StageCandidates(s,r,entry,active);if(!active())return;
   const rows=await v743Paged('stage_trails_v845','space_id=eq.'+v743Id(s.id)+'&select='+v845LinkFields);
   if(!active()||!Array.isArray(rows)||rows.some(l=>l.space_id!==s.id||!v743ValidId(l.training_record_id)))throw Error('Registre non confirmé.');
   target.replaceChildren();const bound=new Map(rows.map(l=>[l.training_record_id,l])),own=rows.filter(l=>l.stage_id===r.id&&l.participant_id===entry.id);
   const valid=candidates.filter(t=>own.some(l=>l.training_record_id===t.id));
   const measurements=valid.filter(t=>v82ValidMeasure(t.distance_meters)),timed=valid.filter(t=>v82ValidMeasure(t.duration_seconds));
   const distance=measurements.reduce((acc,t)=>acc+Number(t.distance_meters),0),duration=timed.reduce((acc,t)=>acc+Number(t.duration_seconds),0);
   el('p',valid.length+' piste(s) rattachée(s) · '+(measurements.length?distance+' m ('+measurements.length+'/'+valid.length+')':'Distance non renseignée')+' · '+(timed.length?v82Duration(duration)+' ('+timed.length+'/'+valid.length+')':'Durée non renseignée'),target);
   if(own.length!==valid.length)el('p','Certains liens sont à vérifier : date ou binôme modifié, ou piste non consultable.',target).className='v85-warning';
   el('p','Pistes candidates : même binôme et date dans le stage. Confirme seulement les pistes réellement effectuées pendant ce stage.',target).className='v742-caption';
   if(!candidates.length)el('p','Aucune piste correspondante. Dans Réception GPX, crée d’abord la fiche pédagogique du binôme (hors réservation si nécessaire).',target);
   button(target,'Ouvrir Réception GPX',()=>{if(active()){current='Réception GPX';return render();}});
   const unlink=async id=>{if(!active()||!confirm('Retirer uniquement le rattachement au stage ? La piste pédagogique et son GPX sont conservés.'))return;
    const out=await api('stage_trails_v845?space_id=eq.'+s.id+'&stage_id=eq.'+r.id+'&participant_id=eq.'+entry.id+'&training_record_id=eq.'+id,'DELETE');
    if(!active())return;if(!Array.isArray(out)||out.length!==1||out[0].training_record_id!==id)throw Error('Retrait non confirmé. Actualise le stage.');await render();notice('Rattachement retiré. Piste conservée.');
   };
   for(const t of candidates){
    const row=el('div',null,target);const l=bound.get(t.id);el('p','Piste '+t.trail_number+' · '+v742Date(t.training_date)+' · '+(t.distance_meters==null?'distance inconnue':t.distance_meters+' m')+' · '+(t.gpx_dog_path?'Dog référencé':'Dog non joint')+' / '+(t.gpx_runner_path?'Runner référencé':'Runner non joint'),row);
    if(l){if(l.stage_id===r.id&&l.participant_id===entry.id){el('strong','Rattachée à ce stage',row);button(row,'Retirer le rattachement',()=>unlink(t.id));}else el('p','Déjà rattachée à un autre participant ou stage.',row);continue;}
    button(row,'Rattacher cette piste au stage',async()=>{if(!active()||!confirm('Confirme que cette piste a réellement été effectuée pendant ce stage. Aucun forfait ne sera modifié.'))return;
     const payload={space_id:s.id,stage_id:r.id,participant_id:entry.id,training_record_id:t.id};
     const saved=await api('stage_trails_v845','POST',payload);if(!active())return;
     if(!Array.isArray(saved)||saved.length!==1||Object.entries(payload).some(([k,v])=>saved[0][k]!==v))throw Error('Rattachement non confirmé. Actualise avant une nouvelle tentative.');
     await render();notice('Piste rattachée au stage. Aucun décompte.');
    });
   }
   for(const l of own.filter(l=>!valid.some(t=>t.id===l.training_record_id)))button(target,'Retirer un lien devenu non vérifiable',()=>unlink(l.training_record_id));
  }catch(e){if(active()){target.replaceChildren();el('p','Pistes non vérifiées : '+e.message,target);button(target,'Réessayer la lecture',reload);}}
 }
 box.addEventListener('toggle',()=>{if(box.open&&live())void reload();});
}
