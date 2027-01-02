'use strict';
// BDSP internal assessment grids v1 (2027), separate from AMI. Never auto-certify.
const v849Criteria={
 traceur:[
 ['Comprend et reformule l’objectif'],['Identifie et manipule prudemment l’article',true],['Pose le parcours prévu et consigne les écarts'],['Respecte les paramètres définis'],['Reste neutre et ne divulgue pas la réponse',true],['Gère l’arrivée et la récompense selon consigne'],['Communique les imprévus et prévoit un plan B'],['Respecte les risques, autorisations et bien-être',true],['Décrit les faits au débriefing'],['Distingue faits, hypothèses et conclusions']],
 instructeur:[
 ['C1 – Objectif pertinent, conditions et préparation'],['C1 – Anticipe risques et plan B',true],['C2 – Trajet adapté au binôme'],['C2 – Article et consignes au traceur maîtrisés',true],['C3 – Décrit les faits comportementaux'],['C3 – Distingue faits, hypothèses et décision'],['C3 – Repère inconfort et fatigue préoccupante',true],['C4 – Briefing clair et respectueux'],['C4 – Gestion de la longe sans contrainte inutile'],['C4 – Débriefing utile et individualisé'],['C5 – Rotations et groupe organisés'],['C5 – Sécurité collective, distances, interactions',true],['C6 – Grille factuelle, y compris non-réussites'],['C6 – Objectif de progression argumenté'],['C6 – Évaluation à l’aveugle correctement décrite'],['C7 – Déontologie et limites du rôle',true],['C7 – Confidentialité et traçabilité'],['C8 – Arrêt et gestion de l’incident',true],['C8 – Compte rendu et suite proportionnée']]
};
const v849Levels=[['NO','Non observé'],['NA','Non acquis'],['EC','En cours'],['A','Acquis']];
const v849Decisions=[['consolidation','À consolider'],['non_validated','Non validé'],['validated','Validé (interne BDSP)']];
const v849CandidateFields='id,space_id,course,candidate_name,started_on,created_at';
const v849AssessmentFields='id,space_id,candidate_id,course,observed_on,theory,ratings,evidence,next_steps,sessions_completed,minimum_complete,decision,created_at';
const v849CanUse=s=>v815CanUse(s);
const v849CourseLabel=c=>c==='traceur'?'Traceur':'Instructeur';
const v849ValidDate=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t)&&Number.isFinite(Date.parse(t))&&new Date(t+'T00:00:00Z').toISOString().slice(0,10)===t;
function v849Today(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function v849MinDate(t){if(!v849ValidDate(t))return '';const [y,m,d]=t.split('-').map(Number),end=new Date(Date.UTC(y,m+2,0)).getUTCDate(); // target month is m+1 (0-based)
 return new Date(Date.UTC(y,m+1,Math.min(d,end))).toISOString().slice(0,10);}
function v849Stats(course,ratings){const defs=v849Criteria[course];if(!defs||!Array.isArray(ratings)||ratings.length!==defs.length||ratings.some(r=>!v849Levels.some(x=>x[0]===r)))throw Error('Grille incohérente.');return {total:defs.length,acquired:ratings.filter(x=>x==='A').length,critical:defs.filter((d,i)=>d[1]&&ratings[i]!=='A').length};}
function v849CandidateOk(r,s){return r&&r.space_id===s.id&&v743ValidId(r.id)&&Object.hasOwn(v849Criteria,r.course)&&typeof r.candidate_name==='string'&&r.candidate_name.trim().length>0&&r.candidate_name.length<=120&&v849ValidDate(r.started_on)&&Number.isFinite(Date.parse(r.created_at));}
function v849Check(candidate,data){
 const stats=v849Stats(candidate.course,data.ratings);
 if(!v849ValidDate(data.observed_on)||data.observed_on<candidate.started_on||data.observed_on>v849Today())throw Error('Date d’observation hors parcours.');
 if(!v849Levels.some(x=>x[0]===data.theory)||!v849Decisions.some(x=>x[0]===data.decision))throw Error('Évaluation incohérente.');
 if(typeof data.evidence!=='string'||!data.evidence.trim()||data.evidence.length>3000||typeof data.next_steps!=='string'||data.next_steps.length>2000)throw Error('Indique les faits observés (3 000 caractères maximum).');
 if(candidate.course==='traceur'){
  if(!Number.isInteger(data.sessions_completed)||data.sessions_completed<0||data.sessions_completed>10||data.minimum_complete!==(data.sessions_completed===10))throw Error('Indique le nombre de séances réalisées (0 à 10).');
 }else if(data.sessions_completed!==null||typeof data.minimum_complete!=='boolean'||(data.minimum_complete&&data.observed_on<v849MinDate(candidate.started_on)))throw Error('Le parcours instructeur dure au moins deux mois.');
 if(data.decision==='validated'&&(stats.acquired!==stats.total||data.theory!=='A'||!data.minimum_complete))throw Error('Validation interne impossible : parcours, théorie et tous les critères doivent être acquis.');
 return stats;
}
function v849AssessmentOk(r,s,c){try{return r&&r.space_id===s.id&&r.candidate_id===c.id&&r.course===c.course&&v743ValidId(r.id)&&Number.isFinite(Date.parse(r.created_at))&&!!v849Check(c,r);}catch{return false;}}
function v849Select(parent,label,items){const control=select(parent,label,items);control.setAttribute('aria-label',label);return control;}
// V8.50: comparison is a read-only view over the same validated, scoped observations.
// NO is missing evidence, not a lower competence score.
function v850Comparison(course,before,after){
 v849Stats(course,before);v849Stats(course,after);
 return v849Criteria[course].map(([label,critical],i)=>{
  const previous=before[i],current=after[i];
  let change;
  if(current==='NO')change='Non observé à la dernière date';
  else if(previous==='NO')change='Observé à la dernière date, pas au point de comparaison';
  else if(previous==='A'&&current==='A')change='Acquis aux deux dates';
  else if(current==='A')change='Acquis à la dernière date';
  else if(previous==='A')change='Acquis antérieur à reconfirmer';
  else if(previous===current)change='Même appréciation';
  else change='Appréciation différente';
  return {label,critical:!!critical,previous,current,change};
 });
}
function v850Longitudinal(parent,c,rows,guard){
 if(!rows.length)return;
 const box=el('details',null,parent);box.className='v850-longitudinal';
 el('summary','Progression dans le temps',box);
 el('p','Comparaison d’observations enregistrées, sans note globale ni validation automatique. « Non observé » ne signifie pas « non acquis ».',box);
 if(rows.length<2){el('p','Une deuxième observation est nécessaire pour comparer.',box);return;}
 const current=rows[0],choices=rows.slice(1);
 const label=r=>r.observed_on+' · saisie '+new Date(r.created_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+' · '+v849Stats(c.course,r.ratings).acquired+'/'+v849Criteria[c.course].length+' acquis';
 const baseline=v849Select(box,'Comparer à',choices.map(r=>[r.id,label(r)]));baseline.value=choices[choices.length-1].id;
 el('p','Dernière observation : '+label(current),box);
 const summary=el('p','',box);summary.className='v850-summary';summary.setAttribute('role','status');
 const criticalNotice=el('p','',box);criticalNotice.className='v850-critical';
 const grid=el('div',null,box);grid.className='v850-comparison';
 const empty=el('p','',box);
 const filter=v849Select(box,'Afficher',[['all','Toutes les compétences'],['critical','Critères critiques'],['recheck','Acquis antérieurs à reconfirmer'],['unobserved','Non observés à la dernière date']]);
 // Keep filters before the results in reading and keyboard order.
 box.insertBefore(filter.parentElement,grid);
 const rating=k=>v849Levels.find(x=>x[0]===k)[1];
 function paint(){
  if(!guard()||!box.isConnected)return;
  grid.replaceChildren();
  const old=choices.find(r=>r.id===baseline.value);
  if(!old){summary.textContent='Observation de comparaison indisponible.';criticalNotice.textContent='';empty.textContent='';return;}
  const result=v850Comparison(c.course,old.ratings,current.ratings);
  const a=v849Stats(c.course,old.ratings),b=v849Stats(c.course,current.ratings);
  const both=result.filter(r=>r.previous==='A'&&r.current==='A').length;
  summary.textContent='Acquis observés : '+a.acquired+'/'+a.total+' → '+b.acquired+'/'+b.total+' · '+both+' acquis aux deux dates. Théorie : '+rating(old.theory)+' → '+rating(current.theory)+'.';
  criticalNotice.textContent=b.critical?b.critical+' critère(s) critique(s) non acquis ou non observés à la dernière date.':'Tous les critères critiques sont indiqués acquis à la dernière date.';
  const displayed=result.filter(r=>filter.value==='all'||(filter.value==='critical'&&r.critical)||(filter.value==='recheck'&&r.previous==='A'&&r.current!=='A'&&r.current!=='NO')||(filter.value==='unobserved'&&r.current==='NO'));
  empty.textContent=displayed.length?'':'Aucune compétence dans ce filtre.';
  for(const r of displayed){
   const item=el('section',null,grid);item.className='v850-criterion';item.dataset.critical=String(r.critical);
   el('strong',r.label+(r.critical?' · Critique':''),item);
   const pair=el('div',null,item);pair.className='v850-pair';
   for(const [caption,value] of [['Avant',r.previous],['Dernière',r.current]]){
    const part=el('div',null,pair);part.dataset.rating=value;el('small',caption,part);el('span',rating(value),part);
   }
   el('small',r.change,item);
  }
 }
 baseline.addEventListener('change',paint);filter.addEventListener('change',paint);paint();
}
// V8.52: optional pilot worksheet, not a new AMI examination or validation gate.
// Only typed notes are transferred. No automatic rating, persistence or certification.
const v852Phases=Object.freeze({
 initial:['Positionnement initial','Acquis et difficultés observables, attentes, état du binôme et contexte.','Hypothèses alternatives, risques, critères d’arrêt et raison de l’objectif choisi.','Objectif observable et première situation adaptée.'],
 plan:['Plan de trois exercices','Exercices prévus sur trois dates distinctes : stabiliser, consolider, vérifier/transférer. Décrire ce qui est prévu, pas ce qui a été démontré.','Justifier les paramètres maintenus/modifiés, les risques et le plan B.','Indicateurs, règles de décision, adaptation prévue.'],
 s1:['Séance 1 · Stabiliser','Conditions initiales, faits observés, aides, résultat et retour de supervision.','Justifier les choix et les hypothèses, sans attribuer une certitude au comportement.','Acquis à consolider et adaptation de la séance suivante.'],
 s2:['Séance 2 · Consolider','Conditions et faits observables, aides, résultat et débriefing.','Comparer seulement des situations pertinentes ; justifier les changements.','Préparer une situation de vérification adaptée.'],
 s3:['Séance 3 · Vérifier / transférer','Faits observés sur l’autonomie, les décisions et les limites ; retour superviseur.','Justifier le transfert et la pertinence des preuves, sans confondre vitesse et compétence.','Suite individualisée et critère à revoir.'],
 non_reussite:['Recherche non aboutie / simulation','Décrire les faits, le contexte et les aides ; préciser si situation réelle, vidéo autorisée ou simulation.','Présenter plusieurs hypothèses et écouter les difficultés sans culpabiliser.','Situation accessible de consolidation, sécurité et preuve à rechercher.'],
 bilan:['Bilan pédagogique','Observations datées, acquis réellement démontrés, difficultés et niveau d’aide ; retours du superviseur.','Justifier la progression, les adaptations et les limites des comparaisons.','Prochaine étape, preuves manquantes et critères critiques à reconfirmer.']
});
function v852PilotNotes(phase,fields,oldEvidence,oldNext){
 const p=v852Phases[phase];
 if(!Object.hasOwn(v852Phases,phase)||!p||!Array.isArray(fields)||fields.length!==3||fields.some(x=>typeof x!=='string')||typeof oldEvidence!=='string'||typeof oldNext!=='string')throw Error('Fiche pilote incohérente.');
 const [facts,reason,next]=fields.map(x=>x.trim());
 if(!facts&&!reason&&!next)throw Error('Rédige au moins un élément avant le report.');
 const prefix='Épreuve intégrée BDSP (pilote) · '+p[0];
 const lines=[facts&&'Éléments factuels / prévus : '+facts,reason&&'Justification / hypothèses : '+reason].filter(Boolean);
 const append=(a,b)=>a&&b?a+'\n\n'+b:a||b;
 const evidence=append(oldEvidence,lines.length?[prefix,...lines].join('\n'):'');
 const steps=append(oldNext,next?prefix+'\nAdaptation / suite : '+next:'');
 if(evidence.length>3000||steps.length>2000)throw Error('Le report dépasserait la limite des champs. Raccourcis les notes ; aucun texte n’a été modifié.');
 return {evidence,steps};
}
function v852Pilot(parent,evidence,next,guard){
 const box=el('details',null,parent);box.className='v852-pilot';
 el('summary','Fiche guidée · épreuve intégrée instructeur (pilote)',box);
 el('p','Facultative, complémentaire au référentiel C1 à C8. Le support BDSP 08 est disponible dans Mes formations. Ne change ni les conditions de validation interne ni les examens AMI.',box);
 const phase=v849Select(box,'Étape pédagogique du pilote',Object.entries(v852Phases).map(([v,p])=>[v,p[0]]));
 const prompts=el('div',null,box);
 const editors=['Éléments factuels ou prévus','Justification et hypothèses','Adaptation et suite'].map(label=>{
  const l=el('label',label,box),t=el('textarea',null,l);t.setAttribute('aria-label',label);t.maxLength=1600;return t;
 });
 function paint(){prompts.replaceChildren();const p=v852Phases[phase.value];if(!p)return;for(let i=1;i<=3;i++){el('p',p[i],prompts);editors[i-1].placeholder=p[i];}}
 const status=el('p','',box);status.setAttribute('role','status');
 let activePhase=phase.value;
 phase.onchange=()=>{if(editors.some(t=>t.value.trim())){phase.value=activePhase;status.textContent='Reporte ou efface les éléments saisis avant de changer d’étape.';return;}activePhase=phase.value;status.textContent='';paint();};paint();
 button(box,'Reporter dans la nouvelle observation',()=>{
  if(!guard()||!box.isConnected)throw Error('Contexte non autorisé.');
  const result=v852PilotNotes(phase.value,editors.map(t=>t.value),evidence.value,next.value);
  evidence.value=result.evidence;next.value=result.steps;
  for(const t of editors)t.value='';
  status.textContent='Éléments ajoutés sans effacer les notes existantes. Vérifie les champs et enregistre la nouvelle observation si nécessaire.';
 });
}
function v849Mount(parent,s,live){
 if(!v849CanUse(s))return;const panel=el('details',null,parent);panel.className='card v849-panel';el('summary','Évaluations et suivi des compétences BDSP',panel);
 const body=el('div',null,panel);el('p','Suivi interne des formations traceur et instructeur. Aucun examen AMI ni forfait modifié. Les observations sont privées et restent historisées.',body);
 const status=el('p','',body);status.setAttribute('role','status');
 const form=el('div',null,body),list=el('div',null,body),editor=el('div',null,body);
 const guard=()=>live()&&panel.isConnected&&panel.open&&v849CanUse(s);
 let candidates=[],selection='',serial=0;
 function safe(){if(!guard())throw Error('Contexte non autorisé.');}
 const scope='space_id=eq.'+v743Id(s.id),course=v849Select(form,'Parcours',[['traceur','Traceur'],['instructeur','Instructeur']]),name=field(form,'Nom du candidat'),start=field(form,'Début du parcours',v849Today(),'date');name.maxLength=120;start.max=v849Today();
 let candidateDraft=crypto.randomUUID();
 button(form,'Créer le dossier de formation',async()=>{
  safe();const data={id:candidateDraft,space_id:s.id,course:course.value,candidate_name:name.value.trim(),started_on:start.value};
  if(!Object.hasOwn(v849Criteria,data.course)||!data.candidate_name||data.candidate_name.length>120||/[\x00-\x1f\x7f]/.test(data.candidate_name)||!v849ValidDate(data.started_on)||data.started_on>v849Today())throw Error('Vérifie nom, parcours et date.');
  const rows=await api('training_candidates_v849?select='+v849CandidateFields,'POST',data);
  if(!guard())return;if(!Array.isArray(rows)||rows.length!==1||!v849CandidateOk(rows[0],s)||rows[0].id!==data.id)throw Error('Création non confirmée. Actualise avant de réessayer.');
  name.value='';candidateDraft=crypto.randomUUID();selection=rows[0].id;await reload();status.textContent='Dossier créé.';
 });
 const choose=v849Select(list,'Dossier de formation',[['','Choisir un candidat']]);
 button(list,'Actualiser les dossiers',reload);
 choose.onchange=()=>{selection=choose.value;void open().catch(e=>{if(guard())status.textContent=e.message;});};
 async function reload(){safe();const n=++serial;editor.replaceChildren();status.textContent='Chargement des dossiers…';
  const rows=await v743Paged('training_candidates_v849',scope+'&select='+v849CandidateFields,'candidate_name.asc,id.asc');
  if(!guard()||serial!==n)return;if(!Array.isArray(rows)||rows.some(r=>!v849CandidateOk(r,s)))throw Error('Dossiers incohérents.');
  candidates=rows;if(rows.some(r=>r.id===candidateDraft)){candidateDraft=crypto.randomUUID();name.value="";}choose.replaceChildren();for(const [v,t] of [['','Choisir un candidat'],...rows.map(r=>[r.id,r.candidate_name+' · '+v849CourseLabel(r.course)+' · '+r.started_on])]){const o=el('option',t,choose);o.value=v;}
  choose.value=rows.some(r=>r.id===selection)?selection:'';selection=choose.value;status.textContent=rows.length+' dossier(s) de formation.';
  await open();
 }
 async function open(){safe();const n=++serial,c=candidates.find(r=>r.id===selection);editor.replaceChildren();if(!c)return;
  const rows=await v743Paged('training_assessments_v849',scope+'&candidate_id=eq.'+v743Id(c.id)+'&select='+v849AssessmentFields,'observed_on.desc,created_at.desc,id.desc');
  if(!guard()||n!==serial)return;if(!Array.isArray(rows)||rows.some(r=>!v849AssessmentOk(r,s,c)))throw Error('Historique incohérent.');
  el('h3',c.candidate_name+' · '+v849CourseLabel(c.course),editor);
  const recent=rows[0];if(recent){const stats=v849Stats(c.course,recent.ratings);el('p','Dernière observation : '+recent.observed_on+' · '+stats.acquired+'/'+stats.total+' acquis · '+stats.critical+' critère(s) critique(s) à revoir · '+v849Decisions.find(x=>x[0]===recent.decision)[1],editor);}
  else el('p','Aucune évaluation enregistrée.',editor);
  v850Longitudinal(editor,c,rows,()=>guard()&&n===serial);
  const draft=el('details',null,editor);el('summary','Nouvelle observation',draft);const date=field(draft,'Date d’observation',v849Today(),'date');date.min=c.started_on;date.max=v849Today();
  const theory=v849Select(draft,'Théorie',v849Levels);
  let count,minimum;if(c.course==='traceur'){count=field(draft,'Séances réalisées (0 à 10)','0','number');count.min=0;count.max=10;count.step=1;}else{minimum=field(draft,'Parcours d’au moins deux mois terminé','','checkbox');}
  const grid=el('div',null,draft);grid.dataset.v849Grid='';
  const ratings=v849Criteria[c.course].map(([label,critical],i)=>v849Select(grid,(i+1)+'. '+label+(critical?' · Critique':''),v849Levels));
  const evidence=el('textarea',null,el('label','Faits observés / preuves',draft));evidence.maxLength=3000;
  const next=el('textarea',null,el('label','Remédiation et prochaine situation',draft));next.maxLength=2000;
  if(c.course==='instructeur')v852Pilot(draft,evidence,next,()=>guard()&&n===serial);
  const decision=v849Select(draft,'Décision interne',v849Decisions);const summary=el('p','',draft);summary.setAttribute('role','status');
  const make=()=>{const completed=c.course==='traceur'?(count.value===''?NaN:Number(count.value)):null;return {observed_on:date.value,theory:theory.value,ratings:ratings.map(r=>r.value),evidence:evidence.value.trim(),next_steps:next.value.trim(),sessions_completed:completed,minimum_complete:c.course==='traceur'?completed===10:minimum.checked,decision:decision.value};};
  const paint=()=>{const d=make(),stats=v849Stats(c.course,d.ratings);const valid=stats.acquired===stats.total&&d.theory==='A'&&d.minimum_complete&&(c.course==='traceur'||d.observed_on>=v849MinDate(c.started_on));decision.options[2].disabled=!valid;if(!valid&&decision.value==='validated')decision.value='consolidation';summary.textContent=stats.acquired+'/'+stats.total+' acquis · '+stats.critical+' critique(s) à revoir. '+(valid?'Validation interne possible, décision du responsable.':'Validation interne non disponible.');};draft.addEventListener('change',paint);paint();
  const id=crypto.randomUUID();
  button(draft,'Enregistrer l’observation',async()=>{safe();if(n!==serial)throw Error('Dossier modifié.');const data=make();v849Check(c,data);if(!confirm('Enregistrer cette observation dans l’historique ? Une correction sera une nouvelle observation.'))return;
   const posted=await api('training_assessments_v849?select='+v849AssessmentFields,'POST',{id,space_id:s.id,candidate_id:c.id,course:c.course,...data});
   if(!guard()||n!==serial)return;if(!Array.isArray(posted)||posted.length!==1||posted[0].id!==id||!v849AssessmentOk(posted[0],s,c))throw Error('Enregistrement non confirmé. Actualise avant de réessayer.');await open();status.textContent='Observation enregistrée.';
  });
  const history=el('div',null,editor);el('h4','Historique des observations',history);
  for(const r of rows){const d=el('details',null,history),stats=v849Stats(c.course,r.ratings);el('summary',r.observed_on+' · '+stats.acquired+'/'+stats.total+' acquis · '+v849Decisions.find(x=>x[0]===r.decision)[1],d);
   el('p','Enregistré le '+new Date(r.created_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+' · Théorie : '+v849Levels.find(x=>x[0]===r.theory)[1],d);
   el('p',c.course==='traceur'?'Séances : '+r.sessions_completed+'/10':'Parcours minimum : '+(r.minimum_complete?'terminé':'à compléter'),d);
   v849Criteria[c.course].forEach(([label,critical],i)=>el('p',label+(critical?' (critique)':'')+' : '+v849Levels.find(x=>x[0]===r.ratings[i])[1],d));
   el('p','Faits : '+r.evidence,d);if(r.next_steps)el('p','Suite : '+r.next_steps,d);
  }
 }
 panel.addEventListener('toggle',()=>{if(panel.open&&guard())void reload().catch(e=>{if(guard())status.textContent='Suivi indisponible : '+e.message;});else{serial++;candidates=[];choose.replaceChildren();editor.replaceChildren();name.value='';selection='';status.textContent='';}});
}
