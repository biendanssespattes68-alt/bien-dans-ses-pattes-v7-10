'use strict';
// V8.10: explicit non-package attendance, never a financial receipt.
const v810Labels={unit:'Séance à l’unité',invitation:'Invitation / séance offerte',other:'Autre participation sans forfait'};
const v810ReviewFields='id,space_id,session_id,client_id,dog_id,disposition,note,revision,updated_at,history';
function v810AttachReviewRows(s,participants,rows){
 const byId=new Map(rows.filter(r=>r.space_id===s.id).map(r=>[r.id,r]));
 return participants.filter(p=>p.space_id===s.id).map(p=>{
  const r=byId.get(p.id);
  // A retired revision still participates in optimistic locking.
  const review=r&&r.session_id===p.session_id&&r.client_id===p.client_id&&r.dog_id===p.dog_id?r:r&&r.disposition==null?r:null;
  return {...p,review:review||null};
 });
}
async function v810AttachReviews(s,participants){
 if(!v84CanUse(s))throw Error('Accès au classement non autorisé.');
 const scope='space_id=eq.'+v743Id(s.id),ids=participants.filter(p=>p.space_id===s.id).map(p=>p.id);
 const rows=await v743Batch('attendance_reviews_v810','id',ids,v810ReviewFields,scope);
 return v810AttachReviewRows(s,participants,rows);
}
const v810ActiveReview=p=>!!(p.review&&Object.hasOwn(v810Labels,p.review.disposition)&&p.status==='present'&&v84Uncharged(p)&&!p.package_id);
function v810CanClassify(r,p,c,d,now=Date.now()){
 return v84Started(r,now)&&r.activity==='mantrailing'&&r.space_id===p.space_id&&r.id===p.session_id&&v84Uncharged(p)&&v84ActiveDog(p,c,d)&&
 (v84Pending(p)||(p.status==='present'&&!p.package_id));
}
function v810Draft(r,p,c,d,action,disposition,note,now=Date.now()){
 if(!['classify','reopen'].includes(action))throw Error('Action invalide.');
 if(!v810CanClassify(r,p,c,d,now))throw Error('Ce binôme ou cette séance ne peut pas être classé.');
 note=String(note??'').trim();
 if(note.length>450)throw Error('Note trop longue.');
 if(action==='reopen'){
  if(!v810ActiveReview(p)||!note)throw Error('Indique le motif de la réouverture.');
  disposition=null;
 }else if(!Object.hasOwn(v810Labels,disposition))throw Error('Choisis le type de participation.');
 return {p_participant_id:p.id,p_action:action,p_disposition:disposition,p_note:note||null,p_expected_status:p.status,p_expected_dog_id:p.dog_id,p_expected_start_at:r.start_at,p_expected_revision:p.review?.revision??null};
}
async function v810Save(r,p,c,d,action,disposition,note){
 const draft=v810Draft(r,p,c,d,action,disposition,note);
 const saved=await api('rpc/save_attendance_review_v810','POST',draft);
 if(saved?.id!==p.id||saved.space_id!==p.space_id||saved.disposition!==draft.p_disposition||!saved.revision)throw Error('Classement non confirmé. Actualise avant de réessayer.');
}
function v810Counts(data){
 const totals={package:0,gift:0,unit:0,invitation:0,other:0,check:0,absent:0};
 for(const p of data.participants){
  if(p.status==='absent'){totals.absent++;continue;}
  if(p.status==='present'&&p.gift_voucher_id)totals.gift++;
  else if(p.status==='present'&&p.session_deducted)totals.package++;
  else if(v810ActiveReview(p))totals[p.review.disposition]++;
  else if(v89NeedsReview(p))totals.check++;
 }
 return totals;
}
function v810Summary(parent,data){
 const r=data.r;if(r.activity!=='mantrailing'||!v84Started(r))return;
 const counts=v810Counts(data),box=el('div',null,parent);box.className='v810-summary';
 const labels={package:'Sous forfait',gift:'Bons cadeaux',unit:'À l’unité',invitation:'Invités',other:'Autres',check:'À vérifier',absent:'Absents'};
 for(const [key,label] of Object.entries(labels)){
  const cell=el('div',null,box);cell.dataset.kind=key;el('strong',String(counts[key]),cell);el('span',label,cell);
 }
 if(data.participants.some(p=>v84Booked(p))&&counts.check===0)el('p','Toutes les participations inscrites sont traitées. Les règlements à l’unité restent distincts.',parent).className='v810-complete';
}
async function v810PaymentFromTerrain(parent,s,p,live,reload){
 if(!live()||!v87CanUse(s)||!v810ActiveReview(p)||p.review.disposition!=='unit')return;
 const data=await v87Load(s);if(!live()||!parent.isConnected)return;
 const recent=data.payments.filter(x=>x.space_id===s.id&&x.client_id===p.client_id&&!x.package_id).slice(0,8);
 parent.replaceChildren();
 el('h4','Règlements hors forfait du dossier',parent);
 el('p','Vérifie si ce règlement existe déjà. La présence ne prouve pas qu’un paiement a été reçu.',parent).className='v85-muted';
 for(const x of recent)el('p',[v742Date(x.payment_date),v87Euro(v87Cents(x.amount)||0),v87Methods[x.payment_method]||x.payment_method,v87Statuses[x.status]||x.status,x.reference].filter(Boolean).join(' · '),parent);
 if(!recent.length)el('p','Aucun règlement hors forfait détaillé trouvé.',parent);
 v88PaymentPanel(parent,s,data,{clientId:p.client_id,packageId:'__unit',live:()=>live()&&parent.isConnected,reload});
}
function v810Panel(parent,s,r,p,c,d,name,live,mutate,reload,drafts){
 if(!v84CanUse(s)||!v810CanClassify(r,p,c,d))return;
 const active=v810ActiveReview(p),wrap=el('section',null,parent);wrap.className='v810-review';
 if(active){
  el('strong','Présence classée · '+v810Labels[p.review.disposition],wrap).className='v810-reviewed';
  if(p.review.note)el('p',p.review.note,wrap);
 }
 const details=el('details',null,wrap);el('summary',active?'Modifier / réouvrir le classement':'Présence sans décompte de forfait',details);
 const mode=select(details,'Type de participation',[['','Choisir'],...Object.entries(v810Labels)]);mode.value=active?p.review.disposition:'';
 const note=field(details,active?'Motif (obligatoire pour réouvrir)':'Note (facultative)','');note.maxLength=450;
 const draftKey=drafts?v842DraftKey('attendance:'+p.status+':'+(p.review?.revision??'none'),r,p):null;if(drafts?.bind(draftKey,{mode,note}))details.open=true;
 el('p','Ce classement confirme la présence sans utiliser de forfait ni de bon cadeau. Un règlement réellement reçu se saisit séparément.',details).className='v85-muted';
 if(p.package_id&&!p.session_deducted)el('p','Le forfait pré-associé sera détaché sans décompte.',details).className='v85-warning';
 button(details,active?'Enregistrer le classement corrigé':'Confirmer la présence sans décompte',async()=>{
  if(!live())return;
  const draft=v810Draft(r,p,c,d,'classify',mode.value,note.value);
  if(!confirm(name+' & '+d.name+' : '+v810Labels[draft.p_disposition]+' ? Aucun règlement ni décompte créé.'))return;
  await mutate(p,async({r:rr,p:pp,c:cc,dog:dd})=>v810Save(rr,pp,cc,dd,'classify',draft.p_disposition,draft.p_note),'Présence classée sans décompte.',()=>drafts?.clear(draftKey));
 }).className='v84-positive';
 if(active)button(details,'Réouvrir pour corriger / décompter',async()=>{
  if(!live())return;const draft=v810Draft(r,p,c,d,'reopen',null,note.value);
  if(!confirm('Réouvrir la présence de '+name+' ? Aucun règlement ni forfait ne sera modifié.'))return;
  await mutate(p,async({r:rr,p:pp,c:cc,dog:dd})=>v810Save(rr,pp,cc,dd,'reopen',null,draft.p_note),'Classement réouvert. Choisis ensuite le traitement approprié.',()=>drafts?.clear(draftKey));
 }).className='v84-secondary';
 if(p.review?.history?.length){
  const hist=el('details',null,wrap);el('summary','Historique du classement',hist);
  for(const entry of [...p.review.history].reverse()){
   const line=el('div',null,hist);line.className='v88-revision';
   el('strong',v88DateAndTime(entry.at)+' · '+({classify:'Classement',reopen:'Réouverture',invalidated:'Classement retiré'}[entry.action]||'Modification'),line);
   el('p',(v810Labels[entry.before]||'À vérifier')+' → '+(v810Labels[entry.after]||'À vérifier'),line);
   if(entry.note)el('p',entry.note,line);
  }
 }
 if(active&&p.review.disposition==='unit'){
  const ledger=el('div',null,wrap);
  button(wrap,'Vérifier / saisir un règlement',()=>v810PaymentFromTerrain(ledger,s,p,live,reload));
 }
}
