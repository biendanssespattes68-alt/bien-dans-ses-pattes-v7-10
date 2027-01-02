'use strict';
// V8.2 — factual progression: no estimated skills, no automatic AMI diploma.
const v82AmiLevels=Object.freeze({
 MT1:{distance:500,age:'15–20 min',environment:'Milieu naturel',blind:'Simple aveugle'},
 MT2:{distance:1000,age:'1 h',environment:'Début naturel (100–500 m), puis environnement peu complexe',blind:'Tracé numérique fourni au traceur'},
 MT3:{distance:1500,age:'4–8 h',environment:'Semi-urbain',blind:'Double aveugle'},
 MT4:{distance:2000,age:'12–24 h',environment:'Urbain',blind:'Double aveugle'},
 MT5:{distance:2500,age:'36 h–4 jours',environment:'Environnement tiré au sort',blind:'Double aveugle'}
});
const v82IsAmi=r=>String(r?.issuing_organization||'').trim().toLowerCase()==='ami'||/alliance mantrailing/i.test(r?.issuing_organization||'');
const v82Recognition={not_submitted:'Non transmis',submitted:'Transmission déclarée',recognized:'Reconnaissance déclarée'};
const v82ParisToday=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
const v82ValidMeasure=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
function v82ProgressStats(rows){
 const sorted=[...rows].sort((a,b)=>String(b.training_date||'').localeCompare(String(a.training_date||''))||(Number(b.trail_number)||0)-(Number(a.trail_number)||0));
 const dist=rows.filter(x=>v82ValidMeasure(x.distance_meters)),duration=rows.filter(x=>v82ValidMeasure(x.duration_seconds));
 return {tracks:rows.length,sessions:new Set(rows.map(x=>x.session_id).filter(Boolean)).size,distance:dist.length?dist.reduce((n,r)=>n+Number(r.distance_meters),0):null,distanceCount:dist.length,duration:duration.length?duration.reduce((n,r)=>n+Number(r.duration_seconds),0):null,durationCount:duration.length,last:sorted[0]||null,goal:sorted.find(r=>String(r.next_objectives||'').trim())||null,feedback:sorted.find(r=>String(r.instructor_feedback||'').trim())||null};
}
const v82Duration=n=>{if(n==null)return '—';const h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return [h?h+' h':null,m?m+' min':null,s||(!h&&!m)?s+' s':null].filter(Boolean).join(' ');};
// V8.51: factual monthly activity, not a grade, a session debit or an estimate.
function v851Month(date){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const n=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==date)return null;
 return date.slice(0,7);
}
function v851Monthly(rows){
 const groups=new Map();let undated=0;
 for(const row of rows){const month=v851Month(row.training_date);if(!month){undated++;continue;}if(!groups.has(month))groups.set(month,[]);groups.get(month).push(row);}
 return {months:[...groups.entries()].sort((a,b)=>b[0].localeCompare(a[0])).map(([month,records])=>({month,...v82ProgressStats(records)})),undated};
}
function v851Timeline(rows){
 return rows.filter(r=>v851Month(r.training_date)&&(String(r.instructor_feedback||'').trim()||String(r.next_objectives||'').trim())).sort((a,b)=>b.training_date.localeCompare(a.training_date)||(Number(b.trail_number)||0)-(Number(a.trail_number)||0)||String(a.id||'').localeCompare(String(b.id||'')));
}
function v851ProgressHistory(parent,rows){
 const {months,undated}=v851Monthly(rows);
 const monthly=el('details',null,parent);monthly.className='v851-history';el('summary','Activité mensuelle enregistrée',monthly);
 el('p','Seules les pistes présentes dans cette sélection sont comptées. Distance et durée ne mesurent pas la compétence du binôme.',monthly).className='v742-caption';
 if(undated)el('p',undated+' piste(s) sans date valide, exclue(s) de la répartition mensuelle.',monthly);
 if(!months.length)el('p','Aucun mois daté disponible.',monthly);
 const grid=el('div',null,monthly);grid.className='v851-months';
 const km=n=>n===null?'—':(n/1000).toLocaleString('fr-FR',{maximumFractionDigits:2})+' km';
 for(const m of months){
  const card=el('section',null,grid);card.className='v851-month';el('strong',new Date(m.month+'-01T00:00:00Z').toLocaleDateString('fr-FR',{month:'long',year:'numeric',timeZone:'UTC'}),card);
  const metrics=el('div',null,card);metrics.className='v851-month-metrics';
  for(const [label,value,count] of [['Pistes',m.tracks,null],['Distance',km(m.distance),m.distanceCount],['Durée',v82Duration(m.duration),m.durationCount]]){
   const part=el('div',null,metrics);el('small',label,part);el('strong',String(value),part);if(count!==null&&count!==m.tracks)el('small',count+'/'+m.tracks+' renseignées',part);
  }
 }
 const ids=new Set(rows.map(r=>r.dog_id).filter(Boolean));
 const history=el('details',null,parent);history.className='v851-history';el('summary','Objectifs et retours au fil des pistes',history);
 if(ids.size!==1||rows.some(r=>!r.dog_id)){el('p','Sélectionne un seul binôme pour consulter son historique pédagogique.',history);return;}
 const items=v851Timeline(rows);
 if(!items.length){el('p','Aucun objectif ou retour daté dans cette sélection.',history);return;}
 const list=el('div',null,history);list.className='v851-timeline';let count=0,more;
 function append(){
  const limit=Math.min(count+10,items.length);
  for(;count<limit;count++){const r=items[count],item=el('section',null,list);item.className='v851-timeline-item';el('strong',v742Date(r.training_date)+(r.trail_number?' · Piste '+r.trail_number:''),item);
   if(String(r.instructor_feedback||'').trim()){el('small','Retour de l’instructeur',item);el('p',r.instructor_feedback,item);}
   if(String(r.next_objectives||'').trim()){el('small','Objectifs suivants',item);el('p',r.next_objectives,item);}
  }
  if(more){if(count===items.length)more.remove();else more.textContent='Afficher '+Math.min(items.length-count,10)+' autres retours';}
 }
 append();if(count<items.length)more=button(history,'Afficher '+Math.min(items.length-count,10)+' autres retours',append);
}
function v82ProgressPanel(parent,rows,options=[],renderTrails=null){
 const shell=el('section',null,parent);shell.className='v82-progress';el('h3','Progression enregistrée',shell);
 const filters=el('div',null,shell);filters.className='v82-progress-filters';
 const dog=options.length?select(filters,'Binôme / chien',[['','Tous'],...options]):null;
 const from=field(filters,'Depuis','','date'),to=field(filters,'Jusqu’au','','date');
 const year=Number(v82ParisToday().slice(0,4)),quick=select(filters,'Période rapide',[['','Toutes les dates'],[String(year),String(year)],[String(year-1),String(year-1)],['custom','Personnalisée']]);
 quick.onchange=()=>{if(quick.value==='custom')return;from.value=quick.value?quick.value+'-01-01':'';to.value=quick.value?quick.value+'-12-31':'';draw();};
 const body=el('div',null,shell);
 function draw(){
  body.replaceChildren();if(from.value&&to.value&&from.value>to.value){el('p','Période invalide.',body);return;}
  const selected=rows.filter(r=>(!dog?.value||r.dog_id===dog.value)&&(!from.value||r.training_date>=from.value)&&(!to.value||r.training_date<=to.value));
  if(!selected.length){el('p','Aucune piste enregistrée pour cette sélection.',body);return;}
  const stats=v82ProgressStats(selected),grid=el('div',null,body);grid.className='v82-progress-metrics';
  const values=[[stats.tracks,'Pistes'],[stats.sessions||'—','Séances avec pistes'],[stats.distance==null?'—':(stats.distance/1000).toLocaleString('fr-FR',{maximumFractionDigits:2})+' km','Distance renseignée'],[v82Duration(stats.duration),'Durée renseignée']];
  for(const [v,label] of values){const card=el('div',null,grid);el('strong',String(v),card);el('span',label,card);}
  if(stats.distanceCount<stats.tracks||stats.durationCount<stats.tracks)el('p','Mesures partielles : '+stats.distanceCount+'/'+stats.tracks+' distances et '+stats.durationCount+'/'+stats.tracks+' durées renseignées.',body).className='v742-caption';
  if(stats.last?.training_date)v743Line(body,'Dernière piste',v742Date(stats.last.training_date));
  if(stats.feedback)v743Line(body,'Dernier retour ('+v742Date(stats.feedback.training_date)+')',stats.feedback.instructor_feedback);
  if(stats.goal){const next=el('div',null,body);next.className='v82-next-goal';el('strong','Prochains objectifs',next);el('p',stats.goal.next_objectives,next);if(stats.goal.training_date)el('small','Renseignés le '+v742Date(stats.goal.training_date),next);}
  v851ProgressHistory(body,selected);
  if(renderTrails)v824TrailList(body,selected,renderTrails);
 }
 if(dog)dog.onchange=draw;from.onchange=to.onchange=()=>{quick.value='custom';draw();};draw();
}
async function v82PersonalTraining(c,s,g,ids){
 const uid=session?.user?.id;const result=await api('rpc/get_my_training_v82','POST',{p_space_id:s.id});
 if(g!==generation||session?.user?.id!==uid)return;
 if(!Array.isArray(result)||result.some(r=>r.space_id!==s.id||!ids.has(r.client_id)))throw Error('Réponse pédagogique non valide.');
 const dogs=new Map(result.filter(r=>r.dog_id).map(r=>[r.dog_id,r.dog_name||'Chien']));
 v82ProgressPanel(c,result,[...dogs.entries()],v824SharedDetails);
}
function v82AmiAuthValid(authorizations,level,date){
 return !!date&&authorizations.some(a=>a.level===level&&a.active&&(!a.authorization_date||a.authorization_date<=date)&&(!a.expiry_date||a.expiry_date>=v82ParisToday()));
}
function v82AmiEvidenceError(d,{authorized=true,member=true}={}){
 if(!['passed','failed'].includes(d.result))return null;
 if(!d.dog_id||!d.exam_date||d.exam_date>v82ParisToday()||!d.ami_grid_reference?.trim()||!d.ami_traceur_name?.trim()||!d.ami_exam_location?.trim()||d.ami_eliminatory==null)return 'Renseigne le binôme, la date, la grille officielle, le traceur, le lieu et les critères éliminatoires.';
 if(!authorized)return 'Habilitation AMI non valide pour ce niveau et cette date.';
 if(!member)return 'Adhésion AFC de l’élève non vérifiée ou non valable à cette date.';
 if(d.ami_eliminatory===false&&(!Number.isInteger(d.ami_score)||d.ami_score<0||!Number.isInteger(d.ami_min_score)||d.ami_min_score<1))return 'Renseigne le score et le seuil exacts de la grille officielle.';
 if(d.result==='passed'&&(d.ami_eliminatory||d.ami_score==null||d.ami_min_score==null||d.ami_score<d.ami_min_score))return 'Réussite incompatible avec la grille renseignée.';
 if(d.result==='failed'&&!d.ami_eliminatory&&d.ami_score>=d.ami_min_score)return 'Résultat incohérent avec le score et les critères renseignés.';
 return null;
}
async function v82AmiExams(c,s,g){
 if(s.slug!=='bdsp'||s.role!=='admin')return exams(c,s,g);
 const uid=session?.user?.id,live=()=>g===generation&&session?.user?.id===uid&&$('space').value===s.slug&&current===modules[5];
 const [clients,rows,auths]=await Promise.all([v743Paged('clients','space_id=eq.'+s.id+'&select=id,firstname,lastname,active,person_id','lastname.asc,id.asc'),v743Paged('certifications','space_id=eq.'+s.id,'exam_date.desc,id.asc'),api('ami_examiner_authorizations?select=level,active,authorization_date,expiry_date&user_id=eq.'+uid)]);
 if(!live())return;
 const dogs=await v743Batch('dogs','client_id',clients.map(x=>x.id),'id,client_id,name,identification_number,active');
 let memberships=null;
 if(v814CanUse(s)){try{memberships=await v814Load(s);}catch{memberships=null;}}
 if(!live())return;
 const memberMap=v814Group(memberships),clientMap=new Map(clients.map(x=>[x.id,x]));
 const certs=await v845CertificateIndex(s);if(!live())return;
 const stateFor=r=>{const cl=clientMap.get(r.client_id);return v845ExamState(r,cl,dogs.find(d=>d.id===r.dog_id&&d.client_id===r.client_id),auths,memberships===null?null:memberMap.get(cl?.person_id)||[],certs);};
 const amiRows=rows.filter(v82IsAmi),legacyRows=rows.filter(r=>!v82IsAmi(r));
 const summary=el('div',null,c);summary.className='v82-progress-metrics';
 for(const [count,label] of [[amiRows.filter(x=>x.result==='planned').length,'Examens AMI prévus'],[amiRows.filter(x=>x.result==='passed').length,'Réussites AMI enregistrées'],[legacyRows.length,'Diplômes historiques']]){const d=el('div',null,summary);el('strong',String(count),d);el('span',label,d);}
 const authorization=el('div',null,c);authorization.className='card';el('h3','Habilitations enregistrées',authorization);
 const active=Object.keys(v82AmiLevels).filter(level=>v82AmiAuthValid(auths,level,v82ParisToday()));el('p',active.length?active.join(' · '):'Aucune habilitation active renseignée.',authorization);el('p','Vérifie ton niveau et ta certification dans l’espace AMI avant toute passation. Les contrôles serveur d’habilitation AMI et d’adhésion AFC restent obligatoires pour la décision d’examen.',authorization).className='v742-caption';
 const box=el('div',null,c);
 function edit(row={},recognition=null){
  if(!live())return;box.replaceChildren();const panel=el('section',null,box);panel.className='card v82-exam-form';el('h3',row.id?'Dossier examen AMI':'Préparer un examen AMI',panel);
  const cl=searchSelect(panel,'Conducteur',[['','Choisir'],...clients.filter(x=>x.active||x.id===row.client_id).map(x=>[x.id,person(x)])]);cl.value=row.client_id||'';
  const dg=select(panel,'Chien',[]);
  function refreshDogs(){const old=dg.value;dg.replaceChildren();for(const [v,t] of [['','Choisir'],...dogs.filter(x=>x.client_id===cl.value&&(x.active||x.id===row.dog_id)).map(x=>[x.id,x.name])]){const o=el('option',t,dg);o.value=v;}if([...dg.options].some(o=>o.value===old))dg.value=old;}
  refreshDogs();dg.value=row.dog_id||'';
  const level=select(panel,'Niveau AMI',Object.keys(v82AmiLevels).map(x=>[x,x]));level.value=Object.hasOwn(v82AmiLevels,row.level)?row.level:'MT1';
  const ref=el('div',null,panel);ref.className='v82-ami-reference';
  const get=formFields(panel,[['exam_date','Date de l’examen','date'],['ami_exam_location','Lieu'],['examiner_name','Nom et prénom de l’examinateur'],['ami_traceur_name','Nom et prénom du traceur'],['attempt_number','Tentative','number'],['result','Résultat',null,[['planned','Prévu / en cours'],['passed','Réussi'],['failed','Non validé'],['cancelled','Annulé']]],['ami_grid_reference','Référence / version de la grille officielle'],['ami_score','Score obtenu','number'],['ami_min_score','Seuil minimal sur la grille','number'],['ami_eliminatory','Critère éliminatoire constaté',null,[['','Non renseigné'],['false','Non'],['true','Oui']]],['ami_recognition_status','Suivi de reconnaissance',null,[['','Non renseigné'],...Object.entries(v82Recognition)]],['ami_submission_date','Date de transmission AMI / AFC','date'],['ami_recognition_date','Date de reconnaissance officielle','date'],['exam_fee','Tarif par binôme (€)','number'],['paid','Règlement',null,[['false','Non réglé'],['true','Réglé']]],['observations','Observations partagées'],['private_notes','Notes privées'],['correction_reason','Motif de correction (si résultat déjà enregistré)']],{exam_date:v82ParisToday(),attempt_number:1,examiner_name:'Stéphane Jeannerey',...row,exam_fee:v832ExamFee(row,level.value),paid:String(row.paid??false),ami_eliminatory:row.ami_eliminatory==null?'':String(row.ami_eliminatory),correction_reason:''});
  if(recognition&&row.result==='passed')get.inputs.ami_recognition_status.value=recognition;
  const feeLocked=!!(row.id&&['passed','failed','cancelled'].includes(row.result));get.inputs.exam_fee.readOnly=feeLocked;get.inputs.exam_fee.min='0';get.inputs.exam_fee.step='0.01';
  el('p',feeLocked?'Le tarif historique de cet examen finalisé est conservé.':'Tarifs proposés : MT1 60 € · MT2 à MT5 100 € par binôme. Tu peux modifier le prix convenu.',panel).className='v742-caption';el('p','Le certificat officiel est fourni en PDF par l’AFC, sans numéro ni expiration.',panel).className='v742-caption';
  const checks=el('div',null,panel);checks.className='v82-exam-checks';
  const membershipPanel=el('div',null,panel);
  function paintChecks(){
   ref.replaceChildren();const p=v82AmiLevels[level.value];if(p){el('strong',level.value+' · '+p.distance+' m',ref);el('p',[p.age,p.environment,p.blind].join(' · '),ref);el('small','Repères de préparation : formation instructeur certifiant AMI V2.0. Utiliser le règlement et la grille officiels du niveau.',ref);if(typeof v813RuleActions==='function')v813RuleActions(ref,s,level.value,live,true);}
   checks.replaceChildren();const selectedDog=dogs.find(d=>d.id===dg.value&&d.client_id===cl.value);if(selectedDog)v743Line(checks,'Puce / identification',selectedDog.identification_number||'À renseigner dans la fiche du chien avant transmission');
   const client=clientMap.get(cl.value),member=memberMap.get(client?.person_id)||[],date=get.inputs.exam_date.value;
   el('p','Habilitation configurée : '+(v82AmiAuthValid(auths,level.value,date)?'valide pour la date':'à vérifier'),checks);
   el('p','Adhésion AFC : '+(memberships===null?'contrôle serveur à la validation':v814State(member,date)),checks);
   membershipPanel.replaceChildren();if(client&&memberships!==null)v814Panel(membershipPanel,s,client,member,date,()=>live()&&cl.value===client.id,async()=>{const fresh=await v814Load(s,client.person_id);if(!live())return;memberMap.set(client.person_id,fresh);if(cl.value===client.id)paintChecks();draw();},{candidate:true});else if(client&&v814CanUse(s))el('p','Suivi AFC indisponible : actualise les données. Le serveur contrôle toute décision d’examen.',membershipPanel);
  }
  cl.onchange=()=>{refreshDogs();paintChecks()};dg.onchange=get.inputs.exam_date.onchange=paintChecks;level.onchange=()=>{if(!feeLocked)get.inputs.exam_fee.value=v832ExamFee(row,level.value)??'';paintChecks();};if(row.id&&cl.value)cl.dispatchEvent(new Event('change'));else paintChecks();
  el('p','Aucune validation automatique. Recopie uniquement les résultats de la grille officielle du niveau et déclare la transmission ou la reconnaissance seulement après l’action réelle.',panel).className='v742-caption';
  button(panel,'Enregistrer le dossier AMI',async()=>{
   if(!live())return;const d=get();d.client_id=cl.value;d.dog_id=dg.value||null;d.level=level.value;d.issuing_organization=row.issuing_organization||'AMI';d.certification_name=row.certification_name||('Examen AMI '+level.value);if(!row.id)d.certification_name='Examen AMI '+d.level;else if(row.level!==d.level&&row.certification_name==='Examen AMI '+row.level)d.certification_name='Examen AMI '+d.level;
   d.exam_fee=feeLocked?row.exam_fee:v832FeeValue(get.inputs.exam_fee.value);d.paid=d.paid==='true';d.ami_eliminatory=d.ami_eliminatory==null?null:d.ami_eliminatory==='true';
   if(!d.client_id||!d.dog_id||!Object.hasOwn(v82AmiLevels,d.level)||!d.exam_date||!Number.isInteger(d.attempt_number)||d.attempt_number<1||d.exam_fee<0)throw Error('Vérifier binôme, niveau, date, tentative et tarif.');
   if((d.ami_score!=null&&(!Number.isInteger(d.ami_score)||d.ami_score<0))||(d.ami_min_score!=null&&(!Number.isInteger(d.ami_min_score)||d.ami_min_score<1)))throw Error('Score ou seuil invalide.');
   const finalized=['passed','failed'].includes(row.result);
   const fields=['result','client_id','dog_id','level','exam_date','ami_grid_reference','ami_score','ami_min_score','ami_eliminatory','ami_traceur_name','ami_exam_location'];
   const changed=!row.id||fields.some(k=>(d[k]??null)!==(row[k]??null));
   if(changed&&['passed','failed'].includes(d.result)){
    if(!d.examiner_name?.trim())throw Error('Renseigne le nom de l’examinateur.');
    const err=v82AmiEvidenceError(d,{authorized:v82AmiAuthValid(auths,d.level,d.exam_date),member:memberships===null||v814ValidAt(memberMap.get(clientMap.get(d.client_id)?.person_id)||[],d.exam_date)});if(err)throw Error(err);
    if(!confirm('Confirmer la décision réelle notée sur la grille officielle AMI ?'))return;
   }
   if(finalized&&(changed||['examiner_name','attempt_number'].some(k=>(d[k]??null)!==(row[k]??null)))&&!d.correction_reason?.trim())throw Error('Nouveau motif de correction obligatoire.');
   if(!d.correction_reason)delete d.correction_reason;
   if(['submitted','recognized'].includes(d.ami_recognition_status)){
    if(d.result!=='passed'||!v845DateOK(d.ami_submission_date)||d.ami_submission_date<d.exam_date||d.ami_submission_date>v82ParisToday())throw Error('Renseigne la date réelle de transmission, comprise entre l’examen et aujourd’hui.');
    if(d.ami_recognition_status==='recognized'&&(!v845DateOK(d.ami_recognition_date)||d.ami_recognition_date<d.ami_submission_date||d.ami_recognition_date>v82ParisToday()))throw Error('Renseigne la date réelle de reconnaissance, comprise entre la transmission et aujourd’hui.');
   }
   if(d.ami_recognition_status&&d.ami_recognition_status!==row.ami_recognition_status&&['submitted','recognized'].includes(d.ami_recognition_status)&&!confirm('Confirmer que cette démarche externe a réellement été effectuée ?'))return;
   await saveRow('certifications',s,row,d);if(live())await render();
  });
  button(panel,'Fermer',()=>box.replaceChildren());panel.scrollIntoView({behavior:'smooth',block:'start'});if(recognition)get.inputs[recognition==='submitted'?'ami_submission_date':'ami_recognition_date'].focus({preventScroll:true});
 }
 const actions=el('div',null,c);actions.className='v82-exam-actions';button(actions,'Nouvel examen AMI',()=>edit());
 if(typeof v812CanUse==='function'&&v812CanUse(s))button(actions,'Règlements officiels AMI',()=>{if(live())return v812Open(s);});
 if(typeof v815CanUse==='function'&&v815CanUse(s))button(actions,'Mes formations BDSP',()=>{if(live())return v815Open(s);});
 if(v814CanUse(s)){
  const membership=el('details',null,c);membership.className='card';el('summary','Adhésions AFC — candidats aux examens',membership);
  el('p','Sélectionne uniquement les élèves qui souhaitent se présenter à un examen. Aucune adhésion à renseigner pour les entraînements ordinaires.',membership).className='v742-caption';
  const who=searchSelect(membership,'Candidat',[['','Choisir'],...clients.filter(x=>x.active&&x.person_id).map(x=>[x.id,person(x)])]);const target=el('div',null,membership);
  function showCandidate(){target.replaceChildren();const cl=clientMap.get(who.value);if(!cl)return;if(memberships===null){el('p','Suivi AFC indisponible. Actualise les données.',target);return;}v814Panel(target,s,cl,memberMap.get(cl.person_id)||[],v82ParisToday(),()=>live()&&who.value===cl.id,async()=>{const fresh=await v814Load(s,cl.person_id);if(!live())return;memberMap.set(cl.person_id,fresh);if(who.value===cl.id)showCandidate();draw();},{candidate:true});}
  who.onchange=showCandidate;
 }
 const filters=el('div',null,c);filters.className='v82-progress-filters';const search=field(filters,'Rechercher un conducteur, chien ou niveau','','search'),kind=select(filters,'Afficher',[['ami','Examens AMI'],['legacy','Diplômes historiques'],['all','Tous']]);const workflow=select(filters,'État de préparation AFC',[['all','Tous les états'],...Object.entries(v845ExamLabels)]);const list=el('div',null,c);
 function draw(){list.replaceChildren();const filtered=(kind.value==='ami'?amiRows:kind.value==='legacy'?legacyRows:rows).filter(r=>workflow.value==='all'||(v82IsAmi(r)&&stateFor(r).key===workflow.value)).filter(r=>matchesSearch([person(clientMap.get(r.client_id)),dogs.find(d=>d.id===r.dog_id)?.name,r.level,r.certification_name].filter(Boolean).join(' '),search.value));
  if(!filtered.length)el('p','Aucun dossier correspondant.',list);
  for(const r of filtered){const card=el('article',null,list);card.className='card';el('h3',[person(clientMap.get(r.client_id)),dogs.find(d=>d.id===r.dog_id)?.name,r.certification_name].filter(Boolean).join(' · '),card);
   const badge=el('span',v743Label(r.result),card);badge.className='v742-status';badge.dataset.state=v743StatusValid(r.result)||'inactive';
   v743Line(card,'Niveau',r.level);v743Line(card,'Organisme',r.issuing_organization);v743Line(card,'Date',r.exam_date?v742Date(r.exam_date):null);v743Line(card,'Examinateur',r.examiner_name);if(!v82IsAmi(r)){v743Line(card,'N° de certificat',r.certificate_number);if(r.expiry_date)v743Line(card,'Expiration',v742Date(r.expiry_date));}
   if(v82IsAmi(r)){if(r.result==='planned'&&v814CanUse(s)){const periods=memberMap.get(clientMap.get(r.client_id)?.person_id)||[];v743Badge(card,'AFC : '+(memberships===null?'contrôle serveur':v814State(periods,r.exam_date)),v814ValidAt(periods,r.exam_date)?'valid':'inactive');}v743Line(card,'Grille',r.ami_grid_reference||'Non renseignée');if(r.ami_score!=null)v743Line(card,'Score',r.ami_score+' / seuil '+(r.ami_min_score??'non renseigné'));v743Line(card,'Reconnaissance',v82Recognition[r.ami_recognition_status]||'Non renseignée');v743Line(card,'Tarif par binôme',v743Money(r.exam_fee));button(card,'Consulter / modifier',()=>edit(r));v845ExamCard(card,r,stateFor(r),edit);v832Dossier(card,s,r,live);}else el('p','Historique conservé — aucune équivalence AMI attribuée automatiquement.',card).className='v742-caption';
   v743Details(card,'Observations',r.observations);if(r.result==='passed'){v742AdminCertificate(card,s,r);button(card,'Ouvrir / imprimer le PDF',()=>v742Download(s,r,true));}
  }
 }
 search.oninput=kind.onchange=workflow.onchange=draw;draw();
}
