'use strict';
// V8.4: owner-only field workflow. Attendance and balance changes use the existing atomic RPC.
const v84FieldModule='Mode terrain';
const v84CanUse=s=>s?.slug==='bdsp'&&v81CanManage(s);
const v84PassNames={'03e1c125-32d8-47f7-beb1-2949bd5defd5':'Pass Initiation','c256beb6-f2be-472e-9bb0-554212a22ce2':'Pass Mantraileur','b7f675a9-9f72-4558-8c1c-1ff3b9095aba':'Pass Pisteur'};
const v84Day=(date=new Date())=>new Date(date).toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
function v84Shift(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
const v84Time=t=>new Date(t).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'});
const v84Date=t=>new Date(t).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'long',day:'numeric',month:'long'});
const v84Booked=p=>['pending','confirmed','present'].includes(p.status);
const v84Pending=p=>['pending','confirmed'].includes(p.status);
const v84Started=(r,now=Date.now())=>r.status==='planned'&&Number.isFinite(Date.parse(r.start_at))&&Date.parse(r.start_at)<=now;
const v84ActiveClient=c=>!!(c?.active&&!c.archived_at);
const v84ActiveDog=(p,c,d)=>v84ActiveClient(c)&&d?.active===true&&d.client_id===p.client_id;
const v84Uncharged=p=>p.session_deducted===false&&!p.gift_voucher_id;
const v84CanAssociate=(r,p,c)=>r.status==='planned'&&(v84Pending(p)||(p.status==='present'&&!p.package_id))&&v84Uncharged(p)&&!p.dog_id&&v84ActiveClient(c);
const v84ValidPass=(p,client,day=v84Day())=>!!(v84PassNames[p.service_id]&&v84ActiveClient(client)&&p.client_id===client.id&&p.active&&Number(p.remaining_sessions)>0&&(!p.purchase_date||p.purchase_date<=day)&&(!p.expiry_date||p.expiry_date>=day));
function v84ValidGift(v,r,p){
 const day=v84Day(r.start_at),duration=(Date.parse(r.end_at)-Date.parse(r.start_at))/60000;
 return v.status==='available'&&v.client_id===p.client_id&&v.dog_id===p.dog_id&&v.eligible_activity===r.activity&&v.issued_date<=day&&(!v.expiry_date||v.expiry_date>=day)&&duration>0&&duration<=v.max_duration_minutes;
}
const v84Same=(a,b)=>a&&b&&['id','space_id','session_id','client_id','dog_id','status','package_id','gift_voucher_id','session_deducted'].every(k=>a[k]===b[k]);
let v84Selection=null;
function v84Reset(){v84Selection=null;}
function v84OpenTerrain(s,r){if(!v84CanUse(s))return;v84Selection=r?{user:session.user.id,space:s.id,day:v84Day(r.start_at),id:r.id}:null;current=v84FieldModule;return render();}
function v84DashboardLink(grid,s){if(!v84CanUse(s))return;const b=button(grid,'',()=>v84OpenTerrain(s));b.className='card v8-stat v81-dashboard-link v84-dashboard';el('strong','Mode terrain',b);el('span','Présences, forfaits et pistes',b);}
const v84SessionFields='id,space_id,title,activity,status,start_at,end_at,location,meeting_instructions,capacity,source,calendar_sync_status,calendar_sync_error';
const v84ParticipantFields='id,space_id,session_id,client_id,dog_id,package_id,gift_voucher_id,status,session_deducted,calendar_managed';
async function v84LoadDetail(s,id){
 if(!v84CanUse(s))throw Error('Accès non autorisé.');
 const scope='space_id=eq.'+v743Id(s.id),sid=v743Id(id);
 const [rs,ps]=await Promise.all([v743Paged('sessions',scope+'&id=eq.'+sid+'&select='+v84SessionFields),v743Paged('session_participants',scope+'&session_id=eq.'+sid+'&select='+v84ParticipantFields)]);
 const r=rs.find(x=>x.id===id&&x.space_id===s.id);if(!r||r.source==='pedagogy_v825')throw Error('Séance introuvable.');
 let participants=ps.filter(x=>x.space_id===s.id&&x.session_id===id);
 if(typeof v810AttachReviews==='function')participants=await v810AttachReviews(s,participants);
 const ids=participants.map(x=>x.client_id);
 const clients=(await v743Batch('clients','id',ids,'id,space_id,firstname,lastname,active,archived_at',scope)).filter(x=>x.space_id===s.id);
 const allowed=clients.map(x=>x.id);
 const [dogs,passes,gifts,tracks]=await Promise.all([
  v743Batch('dogs','client_id',allowed,'id,client_id,name,active'),
  v743Batch('packages','client_id',allowed,'id,space_id,client_id,service_id,purchase_date,total_sessions,remaining_sessions,expiry_date,active',scope),
  v743Batch('gift_vouchers','client_id',allowed,'id,space_id,client_id,dog_id,title,issued_date,expiry_date,status,eligible_activity,max_duration_minutes',scope),
  v743Batch('training_records','participant_id',participants.filter(x=>x.status==='present').map(x=>x.id),'id,participant_id,training_date,trail_number,distance_meters,duration_seconds,result')
 ]);
 return {r,participants,clients,dogs,passes:passes.filter(x=>x.space_id===s.id),gifts:gifts.filter(x=>x.space_id===s.id),tracks};
}
function v84Context(data,id){
 const p=data.participants.find(x=>x.id===id);if(!p)throw Error('Participation introuvable.');
 const c=data.clients.find(x=>x.id===p.client_id),dog=data.dogs.find(x=>x.id===p.dog_id&&x.client_id===p.client_id);
 return {r:data.r,p,c,dog,name:c?[c.firstname,c.lastname].filter(Boolean).join(' '):'Élève indisponible'};
}
function v84PatchPath(s,p){
 const value=x=>x==null?'is.null':'eq.'+x;
 return 'session_participants?space_id=eq.'+v743Id(s.id)+'&session_id=eq.'+v743Id(p.session_id)+'&id=eq.'+v743Id(p.id)+'&client_id=eq.'+v743Id(p.client_id)+'&status=eq.'+p.status+'&dog_id='+value(p.dog_id)+'&package_id='+value(p.package_id)+'&gift_voucher_id='+value(p.gift_voucher_id)+'&session_deducted=eq.'+p.session_deducted;
}
async function v84Patch(s,p,body){
 const rows=await api(v84PatchPath(s,p),'PATCH',body);
 if(!Array.isArray(rows)||rows.length!==1||rows[0].id!==p.id||rows[0].space_id!==s.id||Object.keys(body).some(k=>rows[0][k]!==body[k]))throw Error('Modification non confirmée. Actualise avant de réessayer.');
}
const v84TrailDefinitions=[['trail_number','Numéro de piste','number'],['distance_meters','Distance (m)','number'],['duration_seconds','Durée (secondes)','number'],['exercise_type','Exercice'],['result','Résultat'],['instructor_feedback','Bilan partagé avec l’élève'],['next_objectives','Prochains objectifs'],['private_notes','Notes privées']];
function v84TrailData(values,r,p,uid,tracks){
 if(!Number.isInteger(values.trail_number)||values.trail_number<1||['distance_meters','duration_seconds'].some(k=>values[k]!=null&&(!Number.isInteger(values[k])||values[k]<0)))throw Error('Vérifie le numéro, la distance et la durée.');
 if(tracks.some(t=>t.participant_id===p.id&&Number(t.trail_number)===values.trail_number))throw Error('Ce numéro de piste existe déjà pour ce binôme.');
 if(!['distance_meters','duration_seconds','exercise_type','result','instructor_feedback','next_objectives','private_notes'].some(k=>values[k]!=null&&String(values[k]).trim()!==''))throw Error('Renseigne au moins une mesure ou une observation.');
 return {...Object.fromEntries(v84TrailDefinitions.map(([k])=>[k,values[k]??null])),participant_id:p.id,instructor_id:uid,training_date:v84Day(r.start_at)};
}
async function v84Terrain(c,s,g){
 if(!v84CanUse(s))throw Error('Accès non autorisé.');
 const uid=session.user.id,live=()=>v743Live(s,g,uid)&&v84CanUse(s)&&current===v84FieldModule&&c.isConnected;
 const today=v84Day();
 if(!v84Selection||v84Selection.user!==uid||v84Selection.space!==s.id)v84Selection={user:uid,space:s.id,day:'',id:null};
 const state=v84Selection;
 const shell=el('section',null,c);shell.className='v84-terrain';
 if(typeof v846Mount==='function')v846Mount(shell,s,live,true);
 const filter=el('div',null,shell);filter.className='card v84-filter';
 const nav=el('div',null,filter);nav.className='v84-actions';
 const date=field(filter,'Choisir une date',state.day,'date');
 const picker=el('div',null,shell),recovery=el('section',null,shell),detail=el('div',null,shell);
 recovery.className='v842-recovery';recovery.hidden=true;
 const recoveryText=el('p','',recovery);recoveryText.setAttribute('role','status');
 let retryMode='detail';
 const retry=button(recovery,'Vérifier la séance sans renvoyer',()=>retryMode==='list'?list():load());
 const drafts=v842DraftBook();let seq=0,detailSeq=0,loadSeq=0,renderedId=null,blocked=false,refreshing=false;
 const lockDetail=()=>{blocked=true;detail.dataset.v842Blocked='true';for(const b of detail.querySelectorAll('button'))b.disabled=true;};
 const lockPicker=()=>{picker.dataset.v842Blocked='true';for(const b of picker.querySelectorAll('button'))b.disabled=true;};
 const requireReview=(message,mode='detail')=>{if(!live())return;lockDetail();
  retryMode=mode;retry.textContent=mode==='list'?'Réessayer la liste des séances':'Vérifier la séance sans renvoyer';retry.disabled=false;
  if(mode==='list')lockPicker();
  recovery.hidden=false;recoveryText.textContent=message;
  recovery.scrollIntoView({block:'nearest',behavior:'auto'});
 };
 detail.addEventListener('click',e=>{if(blocked&&e.target.closest?.('button')){e.preventDefault();e.stopImmediatePropagation();notice('Vérifie d’abord les données sans renvoyer.');}},true);
 picker.addEventListener('click',e=>{if(picker.dataset.v842Blocked==='true'&&e.target.closest?.('button')){e.preventDefault();e.stopImmediatePropagation();notice('Actualise d’abord la liste des séances.');}},true);
 const chooseDay=async day=>{if(!live())return;state.past=false;state.day=day;date.value=day;state.id=null;await list();};
 button(nav,"Aujourd’hui",()=>chooseDay(today));button(nav,'Demain',()=>chooseDay(v84Shift(today,1)));button(nav,'7 prochains jours',()=>chooseDay(''));button(nav,'Séances à régulariser (30 jours)',async()=>{if(!live())return;state.past=true;state.day='';date.value='';state.id=null;await list();});
 date.onchange=()=>{if(!busy)void chooseDay(date.value).catch(e=>{if(live())notice(e.message)});else date.value=state.day;};
 async function list(){
  // Do not discard the last visible session or draft until the requested list is confirmed.
  const mine=++seq;++detailSeq;++loadSeq;refreshing=true;lockDetail();lockPicker();
  retryMode='list';retry.textContent='Réessayer la liste des séances';retry.disabled=true;
  recovery.hidden=false;recoveryText.textContent='Chargement de la période… Les résultats précédents restent non modifiables.';
  const listing=()=>live()&&mine===seq;
  const from=state.past?v84Shift(today,-29):state.day||today,to=state.past?today:state.day||v84Shift(today,6);
  let sessions,ps;
  try{
   if(!/^\d{4}-\d{2}-\d{2}$/.test(from))throw Error('Date invalide.');
   const scope='space_id=eq.'+v743Id(s.id),lo=v84Shift(from,-1)+'T00:00:00Z',hi=v84Shift(to,2)+'T00:00:00Z';
   sessions=(await v743Paged('sessions',scope+'&start_at=gte.'+lo+'&start_at=lt.'+hi+'&select='+v84SessionFields,'start_at.asc,id.asc')).filter(r=>r.source!=='pedagogy_v825'&&r.space_id===s.id&&v84Day(r.start_at)>=from&&v84Day(r.start_at)<=to);
   if(!listing())return;
   ps=(await v743Batch('session_participants','session_id',sessions.map(x=>x.id),'id,space_id,session_id,client_id,status,dog_id,session_deducted,gift_voucher_id,package_id',scope)).filter(x=>x.space_id===s.id);
   if(!listing())return;
   if(typeof v810AttachReviews==='function')ps=await v810AttachReviews(s,ps);
   if(!listing())return;
  }catch(e){if(listing()){refreshing=false;requireReview('Liste des séances non actualisée. Les anciens résultats et saisies restent visibles, sans validation possible. Réessaie de charger la période.','list');notice(e.message);}return;}
  renderedId=null;blocked=false;refreshing=false;delete detail.dataset.v842Blocked;delete picker.dataset.v842Blocked;recovery.hidden=true;detail.hidden=false;picker.replaceChildren();detail.replaceChildren();
  if(state.past){
   const wanted=typeof v89ReviewSessions==='function'?v89ReviewSessions(sessions,ps):[];
   sessions=wanted.map(x=>x.r);
   el('p','Séances commencées au cours des 30 derniers jours, avec inscriptions ou présences sans décompte à vérifier. Pour une séance plus ancienne, choisis sa date.',picker).className='v85-muted';
  }
  if(!sessions.length){state.id=null;el('p',state.past?'Aucune participation à vérifier pour cette période.':'Aucune séance pour cette période.',picker);return;}
  const choices=el('div',null,picker);choices.className='v84-sessions';
  const cards=[];
  for(const r of sessions){
   const parts=ps.filter(p=>p.session_id===r.id&&v84Booked(p)),missing=parts.filter(p=>!p.dog_id).length;
   const b=button(choices,'',async()=>{state.id=r.id;mark();await load();});b.className='v84-session';b.dataset.v842Session=r.id;
   el('strong',r.title,b);el('span',v84Date(r.start_at)+' · '+v84Time(r.start_at)+' – '+v84Time(r.end_at),b);el('span',parts.length+' dossier(s) / '+r.capacity+' places · '+parts.filter(p=>p.status==='present').length+' présents'+(missing?' · '+missing+' chien(s) à associer':'')+(r.status==='cancelled'?' · Annulée':'')+(state.past&&typeof v89NeedsReview==='function'?' · '+parts.filter(v89NeedsReview).length+' à vérifier':''),b);cards.push([b,r.id]);
  }
  if(!sessions.some(x=>x.id===state.id))state.id=(sessions.find(x=>x.status==='planned')||sessions[0]).id;
  function mark(){for(const [b,id] of cards){b.dataset.selected=String(id===state.id);b.setAttribute('aria-pressed',String(id===state.id));}}
  mark();await load();
 }
 async function load(){
  const id=state.id,attempt=++loadSeq;refreshing=true;
  const stillLoading=()=>live()&&state.id===id&&loadSeq===attempt;
  if(renderedId!==id)detail.hidden=true;
  let data;
  try{data=await v84LoadDetail(s,id);}
  catch(e){if(stillLoading()){refreshing=false;requireReview('Séance non actualisée. Saisies présentes conservées dans cet écran ; vérifie la connexion et relance la lecture.');}throw e;}
  if(!stillLoading())return;
  const mine=++detailSeq;renderedId=id;blocked=false;delete detail.dataset.v842Blocked;refreshing=false;recovery.hidden=true;detail.hidden=false;
  const active=()=>live()&&state.id===id&&detailSeq===mine&&!blocked&&!refreshing;
  const r=data.r;
  detail.replaceChildren();const head=el('div',null,detail);head.className='card v84-heading';
  el('h3',r.title,head);const booked=data.participants.filter(v84Booked);
  el('strong',booked.length+' dossier(s) / '+r.capacity+' places · '+booked.filter(p=>p.status==='present').length+' présents',head);
  const selected=[...picker.querySelectorAll('[data-v842-session]')].find(x=>x.dataset.v842Session===id);
  if(selected){const spans=selected.querySelectorAll('span');if(spans[1])spans[1].textContent=booked.length+' dossier(s) / '+r.capacity+' places · '+booked.filter(p=>p.status==='present').length+' présents'+(booked.some(p=>!p.dog_id)?' · '+booked.filter(p=>!p.dog_id).length+' chien(s) à associer':'')+(r.status==='cancelled'?' · Annulée':'')+(state.past&&typeof v89NeedsReview==='function'?' · '+booked.filter(v89NeedsReview).length+' à vérifier':'');}
  el('p',[v84Date(r.start_at),v84Time(r.start_at)+' – '+v84Time(r.end_at),r.location].filter(Boolean).join(' · '),head);
  if(r.meeting_instructions)el('p',r.meeting_instructions,head);
  if(r.calendar_sync_status==='review_required')el('p',r.calendar_sync_error||'Réservations ou chiens à vérifier.',head).className='v85-muted';
  if(v84Day(r.start_at)<today&&v84Started(r))el('p','Régularisation : le décompte utilise la date de cette séance, pas celle de la saisie.',head).className='v85-muted';
  if(r.status!=='planned')el('p','Séance '+v743Label(r.status).toLowerCase()+' : aucune validation disponible.',head);
  else if(!v84Started(r))el('p','Préparation possible. Les présences et décomptes sont disponibles à partir du début de la séance.',head);
  button(head,'Actualiser la séance',()=>load());button(head,'Agenda complet',()=>{current='Agenda';return render()});
  const preparation=typeof v85Prepare==='function'?v85Prepare(head,data,active):null;
  if(typeof v810Summary==='function')v810Summary(head,data);
  const staffFilter=preparation?v85Filter(detail,preparation,active):null;
  const fresh=async p=>{if(!active())throw Error('Séance changée.');const newest=await v84LoadDetail(s,id);if(!active())throw Error('Séance changée.');const x=v84Context(newest,p.id);if(!v84Same(x.p,p)||(x.p.review?.revision??null)!==(p.review?.revision??null)||x.r.status!==r.status||x.r.start_at!==r.start_at||x.r.activity!==r.activity)throw Error('Données modifiées ailleurs. Actualise la séance.');return {newest,...x};};
  async function mutate(p,action,success,onConfirmed){
   if(!active())return;
   let started=false;
   try{const latest=await fresh(p);started=true;await action(latest);}
   catch(e){if(live()&&state.id===id){requireReview((started?'Résultat de la validation non confirmé. Vérifie ce qui a été enregistré avant toute nouvelle opération.':'La validation n’a pas été lancée : données non vérifiées.')+' Saisie conservée dans cet écran.');notice(e.message);}return;}
   if(active()){onConfirmed?.();try{await load();if(live())notice(success);}catch{if(live()&&state.id===id){requireReview(success+' Actualisation indisponible. Vérifie les données avant toute nouvelle opération.');notice(success);}}}
  }
  const sorted=[...data.participants].sort((a,b)=>v84Context(data,a.id).name.localeCompare(v84Context(data,b.id).name,'fr'));
  if(!sorted.length)el('p','Aucun participant enregistré.',detail);
  for(const p of sorted){
   const {c:client,dog,name}=v84Context(data,p.id);
   const card=el('article',null,detail);card.className='card v84-participant';
   const row=el('div',null,card);row.className='v84-team';
   el('h3',name+(dog?' & '+dog.name:''),row);v743Badge(row,v743Label(p.status),p.status==='present'?'valid':'neutral');
   staffFilter?.register(card,p);
   if(typeof v85ParticipantTools==='function')v85ParticipantTools(card,s,data,p,active);
   if(!dog)el('p','Chien non associé',card);
   const dogOptions=typeof v87DogOptions==='function'?v87DogOptions(data,p):{available:data.dogs.filter(d=>v84ActiveDog(p,client,d)),suggested:null};
   const activeDogs=dogOptions.available;
   if(v84CanAssociate(r,p,client)){
    if(activeDogs.length){
     const choice=select(card,'Associer le chien',[['','Choisir le chien'],...activeDogs.map(d=>[d.id,d.name])]);choice.value=dogOptions.suggested?.id||'';
     if(dogOptions.suggested)el('p','Chien proposé : '+dogOptions.suggested.name+' — seul chien actif. Confirme pour enregistrer.',card).className='v85-muted';
     else if(activeDogs.length>1&&typeof v87LastDog==='function'){
      const hint=el('p','',card);hint.className='v85-muted';
      button(card,'Proposer le dernier chien utilisé',async()=>{if(!active())return;hint.textContent='Recherche…';try{const last=await v87LastDog(s,r,p,activeDogs);if(!active())return;if(last?.dog){choice.value=last.dog.id;hint.textContent='Proposé : '+last.dog.name+' (dernière présence le '+v85DateLabel(last.date)+'). Vérifie avant de confirmer.';}else hint.textContent='Aucun dernier chien certain. Choisis le chien présent.';}catch{if(active())hint.textContent='Historique indisponible. Choisis le chien manuellement.';}});
     }
     button(card,'Confirmer le binôme',async()=>{const chosen=activeDogs.find(d=>d.id===choice.value);if(!chosen)throw Error('Choisis le chien du participant.');
      if(!confirm('Associer '+chosen.name+' à '+name+' pour cette séance ? Aucun décompte.'))return;
      await mutate(p,async({newest,r:rr,p:pp,c:cc})=>{if(!v84CanAssociate(rr,pp,cc)||!newest.dogs.some(d=>d.id===chosen.id&&v84ActiveDog(pp,cc,d))||newest.participants.some(x=>x.id!==pp.id&&x.dog_id===chosen.id))throw Error('Association non autorisée.');await v84Patch(s,pp,{dog_id:chosen.id});},'Binôme associé. Aucun forfait décompté.');});
    }else el('p','Aucun chien actif disponible pour cette participation. Vérifie la fiche élève et les autres inscriptions.',card);
   }
   const passes=data.passes.filter(q=>q.client_id===p.client_id&&v84PassNames[q.service_id]&&q.active);
   if(passes.length){const bal=el('div',null,card);bal.className='v84-balances';
    for(const q of passes){const valid=v84ValidPass(q,client,v84Day(r.start_at));const box=el('div',null,bal);box.dataset.low=String(q.remaining_sessions<=2);el('strong',q.remaining_sessions+' / '+q.total_sessions,box);el('span',v84PassNames[q.service_id]+(valid?(q.remaining_sessions<=2?' · solde faible':''):' · non utilisable'),box);el('small','Expiration : '+(q.expiry_date||'non renseignée'),box);}}
   else el('p','Aucun forfait mantrailing actif.',card);
   if(typeof v810Panel==='function')v810Panel(card,s,r,p,client,dog,name,active,mutate,load,drafts);
   if(p.status==='present'){
    el('p',p.gift_voucher_id?'Cadeau utilisé':p.session_deducted?'Forfait décompté':p.review?.disposition?'Présence traitée hors forfait':'Présence enregistrée sans décompte',card);
    if(v84Started(r)&&r.activity==='mantrailing'&&v84ActiveDog(p,client,dog))button(card,'Corriger la présence / le décompte',async()=>{
     if(!confirm('Corriger la présence de '+name+' ? Le système restaurera le forfait ou le cadeau si nécessaire. Les pistes déjà saisies restent conservées.'))return;
     await mutate(p,async({r:rr,p:pp,c:cc,dog:dd})=>{if(!v84Started(rr)||rr.activity!=='mantrailing'||pp.status!=='present'||!v84ActiveDog(pp,cc,dd))throw Error('Correction non autorisée.');if(await api('rpc/validate_bdsp_attendance','POST',{p_participant_id:pp.id,p_mode:'restore',p_reference_id:null})!==true)throw Error('Correction non confirmée.');},'Présence corrigée.');});
    if(typeof v89EligiblePresent==='function'&&v89EligiblePresent(r,p,client,dog)){
     for(const q of passes.filter(x=>v84ValidPass(x,client,v84Day(r.start_at))))button(card,'Régulariser · '+v84PassNames[q.service_id]+' ('+q.remaining_sessions+' → '+(q.remaining_sessions-1)+')',async()=>{
      if(!confirm(name+' & '+dog.name+' : décompter une séance du '+v84PassNames[q.service_id]+' pour la présence déjà enregistrée le '+v84Date(r.start_at)+' ? Ne confirme pas si elle était réglée autrement.'))return;
      await mutate(p,async({newest,r:rr,p:pp,c:cc,dog:dd})=>{
       if(!v89EligiblePresent(rr,pp,cc,dd))throw Error('Présence déjà traitée ou non éligible.');
       const currentPass=newest.passes.find(x=>x.id===q.id&&v84ValidPass(x,cc,v84Day(rr.start_at))&&Number(x.remaining_sessions)===Number(q.remaining_sessions));
       if(!currentPass)throw Error('Forfait modifié ou indisponible. Actualise.');
       await v89Deduct(rr,pp,currentPass);
      },'Décompte régularisé à la date de la séance.');
     }).className='v84-positive';
    }
    const tracks=data.tracks.filter(t=>t.participant_id===p.id);
    for(const t of tracks)el('p',['Piste '+t.trail_number,t.distance_meters==null?'':t.distance_meters+' m',t.duration_seconds==null?'':t.duration_seconds+' s',t.result].filter(Boolean).join(' · '),card);
    if(v84Started(r)&&r.activity==='mantrailing'&&v84ActiveDog(p,client,dog)){
     const form=el('details',null,card);form.className='v84-piste';el('summary','+ Saisir une piste',form);
     el('p','Saisie rapide · '+v84Day(r.start_at)+' · Les tracés GPX restent disponibles dans Suivi pédagogique.',form);
     const get=formFields(form,v84TrailDefinitions,{trail_number:Math.max(0,...tracks.map(t=>Number(t.trail_number)||0))+1});
     const draftKey=v842DraftKey('trail',r,p),restored=drafts.bind(draftKey,get.inputs);
     el('p','Brouillon temporaire dans cet écran. Ne ferme pas l’application avant confirmation.',form).className='v842-draft';
     if(restored)form.open=true;
     const conflict=restored&&tracks.some(t=>Number(t.trail_number)===Number(get.inputs.trail_number.value));
     if(conflict){
      el('p','Une piste de ce numéro est déjà enregistrée. Vérifie son contenu ; ce brouillon ne sera pas renvoyé.',form).className='v842-conflict';
      button(form,'Abandonner ce brouillon',async()=>{drafts.clear(draftKey);await load();});
     }else button(form,'Enregistrer la piste',async()=>{const values=get();v84TrailData(values,r,p,uid,tracks);
      await mutate(p,async({newest,r:rr,p:pp,c:cc,dog:dd})=>{if(!v84Started(rr)||rr.activity!=='mantrailing'||pp.status!=='present'||!v84ActiveDog(pp,cc,dd))throw Error('Présence ou binôme non valide.');const d=v84TrailData(values,rr,pp,uid,newest.tracks);const saved=await api('training_records','POST',d);if(!Array.isArray(saved)||saved.length!==1||saved[0].participant_id!==pp.id||saved[0].training_date!==d.training_date)throw Error('Enregistrement non confirmé.');},'Piste enregistrée. Aucun décompte supplémentaire.',()=>drafts.clear(draftKey));});
    }
    button(card,'Suivi pédagogique complet',()=>{current=modules[4];return render()});
   }else if(v84Pending(p)&&v84Started(r)){
    const eligible=data.gifts.filter(v=>v84ValidGift(v,r,p));
    if(r.activity==='mantrailing'&&v84ActiveDog(p,client,dog)&&v84Uncharged(p)){
     const act=async(mode,ref,label)=>{if(!confirm(name+' & '+dog.name+' : '+label+' ?'))return;
      await mutate(p,async({newest,r:rr,p:pp,c:cc,dog:dd})=>{
       if(!v84Started(rr)||rr.activity!=='mantrailing'||!v84Pending(pp)||!v84Uncharged(pp)||!v84ActiveDog(pp,cc,dd))throw Error('Validation non autorisée.');
       const ok=mode==='package'?newest.passes.some(q=>q.id===ref&&v84ValidPass(q,cc,v84Day(rr.start_at))&&Number(q.remaining_sessions)===Number(passes.find(x=>x.id===ref)?.remaining_sessions)):newest.gifts.some(v=>v.id===ref&&v84ValidGift(v,rr,pp));
       if(!ok)throw Error('Solde ou cadeau modifié. Actualise avant de choisir.');
       if(mode==='package'&&typeof v89Deduct==='function')await v89Deduct(rr,pp,newest.passes.find(q=>q.id===ref));
       else if(await api('rpc/validate_bdsp_attendance','POST',{p_participant_id:pp.id,p_mode:mode,p_reference_id:ref})!==true)throw Error('Décompte non confirmé.');
      },'Présence et décompte enregistrés.');};
     for(const q of passes.filter(q=>v84ValidPass(q,client,v84Day(r.start_at))))button(card,'Présent · '+v84PassNames[q.service_id]+' ('+q.remaining_sessions+' → '+(q.remaining_sessions-1)+')',()=>act('package',q.id,'valider la présence et décompter une séance du '+v84PassNames[q.service_id])).className='v84-positive';
     for(const v of eligible)button(card,'Présent · cadeau : '+v.title,()=>act('gift',v.id,'valider la présence et utiliser le cadeau '+v.title)).className='v84-positive';
     if(!passes.some(q=>v84ValidPass(q,client,v84Day(r.start_at)))&&!eligible.length)el('p','Aucun forfait ou cadeau éligible. Utilise le classement hors forfait si la présence est confirmée.',card);
    }else if(r.activity!=='mantrailing'&&v84Uncharged(p)&&!p.package_id&&v84ActiveClient(client)){
     button(card,'Présent · sans forfait',async()=>{if(!confirm('Valider la présence de '+name+' sans décompte ?'))return;await mutate(p,async({r:rr,p:pp,c:cc})=>{if(!v84Started(rr)||rr.activity==='mantrailing'||!v84Pending(pp)||!v84Uncharged(pp)||pp.package_id||!v84ActiveClient(cc))throw Error('Validation non autorisée.');await v84Patch(s,pp,{status:'present'});},'Présence enregistrée.');});
    }else el('p','Vérifie le binôme ou l’association du forfait dans Agenda.',card);
    if(v84Uncharged(p)&&v84ActiveClient(client))button(card,'Marquer absent',async()=>{if(!confirm('Marquer '+name+' absent ? Aucun décompte.'))return;await mutate(p,async({r:rr,p:pp,c:cc})=>{if(!v84Started(rr)||!v84Pending(pp)||!v84Uncharged(pp)||!v84ActiveClient(cc))throw Error('Modification non autorisée.');await v84Patch(s,pp,{status:'absent'});},'Absence enregistrée.');}).className='v84-secondary';
   }
  }
 }
 await list();
}
