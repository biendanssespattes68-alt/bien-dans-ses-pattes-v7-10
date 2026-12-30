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
const v82MembershipStates={unverified:'À vérifier',registered:'Inscription vérifiée',not_registered:'Non inscrit',expired:'Expirée'};
const v82ParisToday=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
const v82ValidMeasure=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
function v82ProgressStats(rows){
 const sorted=[...rows].sort((a,b)=>String(b.training_date||'').localeCompare(String(a.training_date||''))||(Number(b.trail_number)||0)-(Number(a.trail_number)||0));
 const dist=rows.filter(x=>v82ValidMeasure(x.distance_meters)),duration=rows.filter(x=>v82ValidMeasure(x.duration_seconds));
 return {tracks:rows.length,sessions:new Set(rows.map(x=>x.session_id).filter(Boolean)).size,distance:dist.length?dist.reduce((n,r)=>n+Number(r.distance_meters),0):null,distanceCount:dist.length,duration:duration.length?duration.reduce((n,r)=>n+Number(r.duration_seconds),0):null,durationCount:duration.length,last:sorted[0]||null,goal:sorted.find(r=>String(r.next_objectives||'').trim())||null,feedback:sorted.find(r=>String(r.instructor_feedback||'').trim())||null};
}
const v82Duration=n=>{if(n==null)return '—';const h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return [h?h+' h':null,m?m+' min':null,s||(!h&&!m)?s+' s':null].filter(Boolean).join(' ');};
function v82ProgressPanel(parent,rows,options=[]){
 const shell=el('section',null,parent);shell.className='v82-progress';el('h3','Progression enregistrée',shell);
 const filters=el('div',null,shell);filters.className='v82-progress-filters';
 const dog=options.length?select(filters,'Binôme / chien',[['','Tous'],...options]):null;
 const from=field(filters,'Depuis','','date'),to=field(filters,'Jusqu’au','','date');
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
 }
 if(dog)dog.onchange=draw;from.onchange=to.onchange=draw;draw();
}
async function v82PersonalTraining(c,s,g,ids){
 const uid=session?.user?.id;const result=await api('rpc/get_my_training_v82','POST',{p_space_id:s.id});
 if(g!==generation||session?.user?.id!==uid)return;
 if(!Array.isArray(result)||result.some(r=>r.space_id!==s.id||!ids.has(r.client_id)))throw Error('Réponse pédagogique non valide.');
 const dogs=new Map(result.filter(r=>r.dog_id).map(r=>[r.dog_id,r.dog_name||'Chien']));
 v82ProgressPanel(c,result,[...dogs.entries()]);
 for(const r of result){const card=el('article',null,c);card.className='card';el('h3',[r.dog_name||'Binôme',v742Date(r.training_date),r.trail_number?'Piste '+r.trail_number:null].filter(Boolean).join(' · '),card);
 for(const [key,label] of [['distance_meters','Distance (m)'],['duration_seconds','Durée (s)'],['trail_age_minutes','Ancienneté (min)'],['environment','Environnement'],['exercise_type','Exercice'],['objectives','Objectifs'],['result','Résultat'],['instructor_feedback','Bilan de l’instructeur'],['next_objectives','Prochains objectifs']])v743Line(card,label,r[key]);}
}
function v82AmiMemberValid(member,date){return !!(member?.status==='registered'&&member.verified_at&&member.verified_by&&date&&(!member.registration_date||member.registration_date<=date)&&(!member.expiry_date||member.expiry_date>=date));}
function v82AmiAuthValid(authorizations,level,date){
 return !!date&&authorizations.some(a=>a.level===level&&a.active&&(!a.authorization_date||a.authorization_date<=date)&&(!a.expiry_date||a.expiry_date>=v82ParisToday()));
}
function v82AmiMemberEditor(parent,s,client,existing,refresh){
 if(!v81CanManage(s)||s.slug!=='bdsp'||!client?.active||!v742Uuid.test(client.person_id||''))return;
 const box=el('details',null,parent);box.className='v742-history';el('summary',existing?'Mettre à jour l’adhésion AMI':'Renseigner l’adhésion AMI',box);
 el('p','À compléter après vérification dans l’espace AMI. Cet enregistrement ne crée aucune adhésion externe.',box).className='v742-caption';
 const get=formFields(box,[['status','État de l’inscription',null,Object.entries(v82MembershipStates)],['membership_number','N° AMI / référence'],['profile_url','Lien du profil AMI','url'],['registration_date','Date d’inscription','date'],['expiry_date','Date d’expiration','date']],{status:'unverified',...existing});
 const user=session.user.id,g=generation;
 button(box,'Enregistrer la vérification',async()=>{
  if(g!==generation||session?.user?.id!==user||$('space').value!==s.slug)return;const d=get();
  if(d.registration_date&&d.expiry_date&&d.expiry_date<d.registration_date)throw Error('Dates d’adhésion incohérentes.');
  if(d.profile_url){let url;try{url=new URL(d.profile_url)}catch{}if(url?.protocol!=='https:')throw Error('Indiquer un lien HTTPS valide.');}
  if(d.status==='registered'&&!d.membership_number?.trim()&&!d.profile_url)throw Error('Renseigne une référence ou le lien du profil AMI vérifié.');
  if(d.status!=='unverified'&&!confirm('Confirmer que cet état correspond à une vérification réelle auprès de l’AMI ?'))return;
  const result=existing?await api('ami_memberships?person_id=eq.'+client.person_id,'PATCH',d):await api('ami_memberships','POST',{...d,person_id:client.person_id});
  if(!Array.isArray(result)||!result.length)throw Error('Adhésion non enregistrée.');
  if(g===generation&&session?.user?.id===user){await refresh();notice('État AMI enregistré et horodaté.');}
 });
}
function v82AmiEvidenceError(d,{authorized=true,member=true}={}){
 if(!['passed','failed'].includes(d.result))return null;
 if(!d.dog_id||!d.exam_date||d.exam_date>v82ParisToday()||!d.ami_grid_reference?.trim()||!d.ami_traceur_name?.trim()||!d.ami_exam_location?.trim()||d.ami_eliminatory==null)return 'Renseigne le binôme, la date, la grille officielle, le traceur, le lieu et les critères éliminatoires.';
 if(!authorized)return 'Habilitation AMI non valide pour ce niveau et cette date.';
 if(!member)return 'Inscription AMI de l’élève non vérifiée à cette date.';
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
 const dogs=await v743Batch('dogs','client_id',clients.map(x=>x.id),'id,client_id,name,active');
 let memberships=null;
 if(v81CanManage(s)){memberships=[];const persons=[...new Set(clients.map(x=>x.person_id).filter(v743ValidId))];for(let i=0;i<persons.length;i+=40){const part=persons.slice(i,i+40);memberships.push(...await v743Paged('ami_memberships','person_id=in.('+part.join(',')+')&select=person_id,status,membership_number,profile_url,registration_date,expiry_date,verified_at,verified_by','person_id.asc'));if(!live())return;}}
 if(!live())return;
 const memberMap=new Map((memberships||[]).map(x=>[x.person_id,x])),clientMap=new Map(clients.map(x=>[x.id,x]));
 const amiRows=rows.filter(v82IsAmi),legacyRows=rows.filter(r=>!v82IsAmi(r));
 const summary=el('div',null,c);summary.className='v82-progress-metrics';
 for(const [count,label] of [[amiRows.filter(x=>x.result==='planned').length,'Examens AMI prévus'],[amiRows.filter(x=>x.result==='passed').length,'Réussites AMI enregistrées'],[legacyRows.length,'Diplômes historiques']]){const d=el('div',null,summary);el('strong',String(count),d);el('span',label,d);}
 const authorization=el('div',null,c);authorization.className='card';el('h3','Habilitations enregistrées',authorization);
 const active=Object.keys(v82AmiLevels).filter(level=>v82AmiAuthValid(auths,level,v82ParisToday()));el('p',active.length?active.join(' · '):'Aucune habilitation active renseignée.',authorization);el('p','Vérifie ton niveau et ta certification dans l’espace AMI avant toute passation. Les contrôles serveur d’habilitation et d’inscription restent obligatoires.',authorization).className='v742-caption';
 const box=el('div',null,c);
 function edit(row={}){
  if(!live())return;box.replaceChildren();const panel=el('section',null,box);panel.className='card v82-exam-form';el('h3',row.id?'Dossier examen AMI':'Préparer un examen AMI',panel);
  const cl=searchSelect(panel,'Conducteur',[['','Choisir'],...clients.filter(x=>x.active||x.id===row.client_id).map(x=>[x.id,person(x)])]);cl.value=row.client_id||'';
  const dg=select(panel,'Chien',[]);
  function refreshDogs(){const old=dg.value;dg.replaceChildren();for(const [v,t] of [['','Choisir'],...dogs.filter(x=>x.client_id===cl.value&&(x.active||x.id===row.dog_id)).map(x=>[x.id,x.name])]){const o=el('option',t,dg);o.value=v;}if([...dg.options].some(o=>o.value===old))dg.value=old;}
  refreshDogs();dg.value=row.dog_id||'';
  const level=select(panel,'Niveau AMI',Object.keys(v82AmiLevels).map(x=>[x,x]));level.value=Object.hasOwn(v82AmiLevels,row.level)?row.level:'MT1';
  const ref=el('div',null,panel);ref.className='v82-ami-reference';
  const get=formFields(panel,[['exam_date','Date de l’examen','date'],['ami_exam_location','Lieu'],['ami_traceur_name','Nom et prénom du traceur'],['attempt_number','Tentative','number'],['result','Résultat',null,[['planned','Prévu / en cours'],['passed','Réussi'],['failed','Non validé'],['cancelled','Annulé']]],['ami_grid_reference','Référence / version de la grille officielle'],['ami_score','Score obtenu','number'],['ami_min_score','Seuil minimal sur la grille','number'],['ami_eliminatory','Critère éliminatoire constaté',null,[['','Non renseigné'],['false','Non'],['true','Oui']]],['certificate_number','Numéro de certificat (si délivré)'],['expiry_date','Expiration (si applicable)','date'],['ami_recognition_status','Suivi de reconnaissance',null,[['','Non renseigné'],...Object.entries(v82Recognition)]],['ami_submission_date','Date de transmission AMI / AFC','date'],['ami_recognition_date','Date de reconnaissance officielle','date'],['exam_fee','Tarif (€)','number'],['paid','Règlement',null,[['false','Non réglé'],['true','Réglé']]],['observations','Observations partagées'],['private_notes','Notes privées'],['correction_reason','Motif de correction (si résultat déjà enregistré)']],{exam_date:v82ParisToday(),attempt_number:1,exam_fee:0,...row,paid:String(row.paid??false),ami_eliminatory:row.ami_eliminatory==null?'':String(row.ami_eliminatory),correction_reason:''});
  const checks=el('div',null,panel);checks.className='v82-exam-checks';
  const membershipPanel=el('div',null,panel);
  function paintChecks(){
   ref.replaceChildren();const p=v82AmiLevels[level.value];if(p){el('strong',level.value+' · '+p.distance+' m',ref);el('p',[p.age,p.environment,p.blind].join(' · '),ref);el('small','Repères de préparation : formation instructeur certifiant AMI V2.0. Utiliser le règlement et la grille officiels du niveau.',ref);if(typeof v813RuleActions==='function')v813RuleActions(ref,s,level.value,live,true);}
   checks.replaceChildren();const client=clientMap.get(cl.value),member=memberMap.get(client?.person_id),date=get.inputs.exam_date.value;
   el('p','Habilitation configurée : '+(v82AmiAuthValid(auths,level.value,date)?'valide pour la date':'à vérifier'),checks);
   el('p','Inscription AMI : '+(memberships===null?'contrôle serveur à la validation':v82AmiMemberValid(member,date)?'vérifiée pour la date':'non vérifiée pour la date'),checks);
   membershipPanel.replaceChildren();if(client)v82AmiMemberEditor(membershipPanel,s,client,member,async()=>{const fresh=await v743Paged('ami_memberships','person_id=eq.'+client.person_id+'&select=person_id,status,membership_number,profile_url,registration_date,expiry_date,verified_at,verified_by','person_id.asc');if(!live())return;if(fresh[0])memberMap.set(client.person_id,fresh[0]);paintChecks();});
  }
  cl.onchange=()=>{refreshDogs();paintChecks()};level.onchange=get.inputs.exam_date.onchange=paintChecks;if(row.id&&cl.value)cl.dispatchEvent(new Event('change'));else paintChecks();
  el('p','Aucune validation automatique. Recopie uniquement les résultats de la grille officielle du niveau et déclare la transmission ou la reconnaissance seulement après l’action réelle.',panel).className='v742-caption';
  button(panel,'Enregistrer le dossier AMI',async()=>{
   if(!live())return;const d=get();d.client_id=cl.value;d.dog_id=dg.value||null;d.level=level.value;d.issuing_organization=row.issuing_organization||'AMI';d.certification_name=row.certification_name||('Examen AMI '+level.value);if(!row.id)d.certification_name='Examen AMI '+d.level;else if(row.level!==d.level&&row.certification_name==='Examen AMI '+row.level)d.certification_name='Examen AMI '+d.level;
   d.paid=d.paid==='true';d.ami_eliminatory=d.ami_eliminatory==null?null:d.ami_eliminatory==='true';
   if(!d.client_id||!d.dog_id||!Object.hasOwn(v82AmiLevels,d.level)||!d.exam_date||!Number.isInteger(d.attempt_number)||d.attempt_number<1||d.exam_fee<0)throw Error('Vérifier binôme, niveau, date, tentative et tarif.');
   if((d.ami_score!=null&&(!Number.isInteger(d.ami_score)||d.ami_score<0))||(d.ami_min_score!=null&&(!Number.isInteger(d.ami_min_score)||d.ami_min_score<1)))throw Error('Score ou seuil invalide.');
   const finalized=['passed','failed'].includes(row.result);
   const fields=['result','client_id','dog_id','level','exam_date','ami_grid_reference','ami_score','ami_min_score','ami_eliminatory','ami_traceur_name','ami_exam_location'];
   const changed=!row.id||fields.some(k=>(d[k]??null)!==(row[k]??null));
   if(changed&&['passed','failed'].includes(d.result)){
    const err=v82AmiEvidenceError(d,{authorized:v82AmiAuthValid(auths,d.level,d.exam_date),member:memberships===null||v82AmiMemberValid(memberMap.get(clientMap.get(d.client_id)?.person_id),d.exam_date)});if(err)throw Error(err);
    if(!confirm('Confirmer la décision réelle notée sur la grille officielle AMI ?'))return;
   }
   if(finalized&&(changed||['certificate_number','attempt_number'].some(k=>(d[k]??null)!==(row[k]??null)))&&!d.correction_reason?.trim())throw Error('Nouveau motif de correction obligatoire.');
   if(!d.correction_reason)delete d.correction_reason;
   if(d.ami_recognition_status&&d.ami_recognition_status!==row.ami_recognition_status&&['submitted','recognized'].includes(d.ami_recognition_status)&&!confirm('Confirmer que cette démarche externe a réellement été effectuée ?'))return;
   await saveRow('certifications',s,row,d);if(live())await render();
  });
  button(panel,'Fermer',()=>box.replaceChildren());panel.scrollIntoView({behavior:'smooth',block:'start'});
 }
 const actions=el('div',null,c);actions.className='v82-exam-actions';button(actions,'Nouvel examen AMI',()=>edit());
 if(typeof v812CanUse==='function'&&v812CanUse(s))button(actions,'Règlements officiels AMI',()=>{if(live())return v812Open(s);});
 if(v81CanManage(s)){
  const membership=el('details',null,c);membership.className='card';el('summary','Vérifier les inscriptions AMI',membership);
  const who=searchSelect(membership,'Élève',[['','Choisir'],...clients.filter(x=>x.active&&x.person_id).map(x=>[x.id,person(x)])]);const target=el('div',null,membership);
  who.onchange=()=>{target.replaceChildren();const cl=clientMap.get(who.value);if(cl){const member=memberMap.get(cl.person_id);el('p',member?v82MembershipStates[member.status]||member.status:'Pas d’adhésion AMI enregistrée.',target);v82AmiMemberEditor(target,s,cl,member,render)}};
 }
 const filters=el('div',null,c);filters.className='v82-progress-filters';const search=field(filters,'Rechercher un conducteur, chien ou niveau','','search'),kind=select(filters,'Afficher',[['ami','Examens AMI'],['legacy','Diplômes historiques'],['all','Tous']]);const list=el('div',null,c);
 function draw(){list.replaceChildren();const filtered=(kind.value==='ami'?amiRows:kind.value==='legacy'?legacyRows:rows).filter(r=>matchesSearch([person(clientMap.get(r.client_id)),dogs.find(d=>d.id===r.dog_id)?.name,r.level,r.certification_name].filter(Boolean).join(' '),search.value));
  if(!filtered.length)el('p','Aucun dossier correspondant.',list);
  for(const r of filtered){const card=el('article',null,list);card.className='card';el('h3',[person(clientMap.get(r.client_id)),dogs.find(d=>d.id===r.dog_id)?.name,r.certification_name].filter(Boolean).join(' · '),card);
   const badge=el('span',v743Label(r.result),card);badge.className='v742-status';badge.dataset.state=v743StatusValid(r.result)||'inactive';
   v743Line(card,'Niveau',r.level);v743Line(card,'Organisme',r.issuing_organization);v743Line(card,'Date',r.exam_date?v742Date(r.exam_date):null);v743Line(card,'Examinateur',r.examiner_name);v743Line(card,'N° de certificat',r.certificate_number);if(r.expiry_date)v743Line(card,'Expiration',v742Date(r.expiry_date));
   if(v82IsAmi(r)){v743Line(card,'Grille',r.ami_grid_reference||'Non renseignée');if(r.ami_score!=null)v743Line(card,'Score',r.ami_score+' / seuil '+(r.ami_min_score??'non renseigné'));v743Line(card,'Reconnaissance',v82Recognition[r.ami_recognition_status]||'Non renseignée');button(card,'Consulter / modifier',()=>edit(r));}else el('p','Historique conservé — aucune équivalence AMI attribuée automatiquement.',card).className='v742-caption';
   v743Details(card,'Observations',r.observations);if(r.result==='passed'){v742AdminCertificate(card,s,r);button(card,'Ouvrir / imprimer le PDF',()=>v742Download(s,r,true));}
  }
 }
 search.oninput=kind.onchange=draw;draw();
}
