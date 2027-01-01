'use strict';
// V8.40 — on-demand consistency review of the active structure only.
// No API writes, no GPX object access, no persistent copy or automatic correction.
const v840Categories={booking:'Séances et inscriptions',balance:'Présences et forfaits',training:'Pistes pédagogiques et GPX'};
const v840CanUse=s=>!!(s&&v743ValidId(s.id)&&v81CanManage(s));
function v840Check(s,live){if(!v840CanUse(s)||!live())throw Error('Contexte du contrôle modifié.');}
async function v840ReadRows(s,table,query,accept,live){
 const rows=[],seen=new Set(),size=100;
 for(let offset=0;offset<10000;offset+=size){
  v840Check(s,live);
  const page=await api(table+'?'+query+'&order=id.asc&limit='+size+'&offset='+offset,'GET');
  v840Check(s,live);
  if(!Array.isArray(page)||page.length>size||page.some(r=>!r||typeof r!=='object'))throw Error('Lecture incohérente.');
  for(const row of page){
   if(!accept(row))continue;
   if(!v743ValidId(row.id)||seen.has(row.id))throw Error('Pagination incohérente.');
   seen.add(row.id);rows.push(row);
  }
  if(page.length<size)return rows;
 }
 throw Error('Limite de lecture atteinte. Le contrôle ne peut pas être considéré comme complet.');
}
function v840ReadScoped(s,table,fields,live){
 const scope='space_id=eq.'+v743Id(s.id);
 return v840ReadRows(s,table,scope+'&select='+fields,r=>r.space_id===s.id,live);
}
async function v840ReadRelated(s,table,key,ids,fields,live,scoped=false){
 v840Check(s,live);
 const unique=[...new Set(ids.filter(v743ValidId))].sort(),rows=[];
 for(let i=0;i<unique.length;i+=40){
  const batch=unique.slice(i,i+40),allowed=new Set(batch);
  const query=(scoped?'space_id=eq.'+v743Id(s.id)+'&':'')+key+'=in.('+batch.join(',')+')&select='+fields;
  rows.push(...await v840ReadRows(s,table,query,r=>allowed.has(r[key])&&(!scoped||r.space_id===s.id),live));
 }
 return rows;
}
async function v840Load(s,live){
 v840Check(s,live);
 const money=v87CanUse(s);
 const [clients,sessions,participants,packages,gifts]=await Promise.all([
  v840ReadScoped(s,'clients','id,space_id,firstname,lastname,active,archived_at',live),
  v840ReadScoped(s,'sessions','id,space_id,title,activity,status,start_at,end_at,capacity,source',live),
  v840ReadScoped(s,'session_participants','id,space_id,session_id,client_id,dog_id,status,package_id,gift_voucher_id,session_deducted',live),
  money?v840ReadScoped(s,'packages','id,space_id,client_id,total_sessions,used_sessions,remaining_sessions,active',live):Promise.resolve([]),
  money?v840ReadScoped(s,'gift_vouchers','id,space_id,client_id,dog_id,status',live):Promise.resolve([])
 ]);
 v840Check(s,live);
 const ids=participants.map(p=>p.id);
 const [dogs,tracks,reviews]=await Promise.all([
  v840ReadRelated(s,'dogs','client_id',clients.map(c=>c.id),'id,client_id,name,active',live),
  v840ReadRelated(s,'training_records','participant_id',ids,'id,participant_id,training_date,trail_number,gpx_dog_path,gpx_runner_path',live),
  money?v840ReadRelated(s,'attendance_reviews_v810','id',ids,'id,space_id,session_id,client_id,dog_id,disposition',live,true):Promise.resolve([])
 ]);
 v840Check(s,live);
 return v840Analyse(s,{clients,sessions,participants,packages,gifts,dogs,tracks,reviews});
}
function v840Analyse(s,data,now=Date.now()){
 const money=s.slug==='bdsp',scope=rows=>rows.filter(r=>r.space_id===s.id&&v743ValidId(r.id));
 const clients=new Map(scope(data.clients).map(c=>[c.id,c]));
 const sessions=new Map(scope(data.sessions).map(r=>[r.id,r]));
 const participants=new Map(scope(data.participants).map(p=>[p.id,p]));
 const dogs=new Map(data.dogs.filter(d=>v743ValidId(d.id)&&clients.has(d.client_id)).map(d=>[d.id,d]));
 const packages=new Map((money?scope(data.packages):[]).map(p=>[p.id,p]));
 const gifts=new Map((money?scope(data.gifts):[]).map(p=>[p.id,p]));
 const reviews=new Map((money?scope(data.reviews):[]).filter(r=>participants.has(r.id)).map(r=>[r.id,r]));
 const tracks=data.tracks.filter(t=>v743ValidId(t.id)&&participants.has(t.participant_id));
 const issues=[],booked=new Map(),registrations=new Set(),usedGifts=new Set(),trailNumbers=new Set(),dogPaths=new Set();
 const name=c=>[c?.firstname,c?.lastname].filter(Boolean).join(' ');
 function add(group,code,title,p=null,r=null,client=null,extra=''){
  client=client||clients.get(p?.client_id);const dog=dogs.get(p?.dog_id);
  const date=r&&Number.isFinite(Date.parse(r.start_at))?new Date(r.start_at).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}):'';
  issues.push({group,code,title,clientId:client?.id||null,context:[name(client),dog?.client_id===client?.id?dog?.name:null,r?.title,date,extra].filter(Boolean).join(' · ')});
 }
 for(const pack of packages.values()){
  const client=clients.get(pack.client_id);
  if(!client)add('balance','package_client','Forfait lié à un dossier indisponible',null,null,null);
  const {total_sessions:total,used_sessions:used,remaining_sessions:remaining}=pack;
  if(![total,used,remaining].every(Number.isInteger)||total<0||used<0||remaining<0||used>total||remaining!==total-used)
   add('balance','package_balance','Solde de forfait incohérent',null,null,client,'Total '+(total??'—')+' · utilisés '+(used??'—')+' · restants '+(remaining??'—'));
 }
 for(const p of participants.values()){
  const r=sessions.get(p.session_id),client=clients.get(p.client_id),dog=dogs.get(p.dog_id);
  const isBooked=['pending','confirmed','present'].includes(p.status);
  if(!r)add('booking','session_missing','Séance liée indisponible',p);
  if(!client)add('booking','client_missing','Dossier lié indisponible',p,r);
  if(p.dog_id&&(!dog||dog.client_id!==p.client_id))add('booking','dog_mismatch','Chien lié indisponible ou différent du dossier',p,r);
  if(money&&r?.source==='pedagogy_v825'&&(p.session_deducted===true||p.gift_voucher_id))add('balance','historical_charge','Piste historique avec décompte ou bon cadeau à vérifier',p,r);
  if(r&&r.source!=='pedagogy_v825'){
   const future=r.status==='planned'&&Date.parse(r.start_at)>now;
   const ended=Number.isFinite(Date.parse(r.end_at))&&Date.parse(r.end_at)<now;
   if(r.status!=='cancelled'&&isBooked){
    booked.set(r.id,(booked.get(r.id)||0)+1);
    if(p.dog_id){const key=[r.id,p.client_id,p.dog_id].join('|');if(registrations.has(key))add('booking','duplicate_booking','Même binôme inscrit plusieurs fois',p,r);registrations.add(key);}
    if(r.activity==='mantrailing'&&!p.dog_id&&(future||p.status==='present'))add('booking','dog_missing','Chien à associer à la participation',p,r);
   }
   if(future&&isBooked&&client&&(!client.active||client.archived_at))add('booking','inactive_client','Dossier inactif sur une séance à venir',p,r);
   if(future&&isBooked&&dog?.client_id===p.client_id&&dog.active!==true)add('booking','inactive_dog','Chien inactif sur une séance à venir',p,r);
   if(r.status==='cancelled'&&p.status==='present')add('booking','cancelled_presence','Présence déclarée sur une séance annulée',p,r);
   if(money){
    if(p.package_id&&(!packages.has(p.package_id)||packages.get(p.package_id).client_id!==p.client_id))add('balance','package_mismatch','Forfait lié indisponible ou différent du dossier',p,r);
    if(p.gift_voucher_id&&(!gifts.has(p.gift_voucher_id)||gifts.get(p.gift_voucher_id).client_id!==p.client_id||(gifts.get(p.gift_voucher_id).dog_id&&gifts.get(p.gift_voucher_id).dog_id!==p.dog_id)))add('balance','gift_mismatch','Bon cadeau lié à vérifier',p,r);
    if(p.session_deducted===true&&(!p.package_id||p.status!=='present'||p.gift_voucher_id))add('balance','deduction_conflict','Décompte et participation incohérents',p,r);
    if(p.package_id&&p.gift_voucher_id)add('balance','double_billing','Forfait et bon cadeau associés à la même participation',p,r);
    if(p.status==='present'&&p.gift_voucher_id){if(usedGifts.has(p.gift_voucher_id))add('balance','gift_duplicate','Bon cadeau associé à plusieurs présences',p,r);usedGifts.add(p.gift_voucher_id);}
    if(r.activity==='mantrailing'&&r.status!=='cancelled'&&ended){
     const review=reviews.get(p.id),classified=review&&review.session_id===p.session_id&&review.client_id===p.client_id&&review.dog_id===p.dog_id&&['unit','invitation','other'].includes(review.disposition)&&p.status==='present'&&p.session_deducted===false&&!p.package_id&&!p.gift_voucher_id;
     if(['pending','confirmed'].includes(p.status))add('balance','presence_pending','Présence à confirmer après la séance',p,r);
     else if(p.status==='present'&&p.session_deducted!==true&&!p.gift_voucher_id&&!classified)add('balance','presence_unclassified','Présence sans décompte ni classement confirmé',p,r);
    }
   }
  }
 }
 for(const r of sessions.values()){
  if(r.source==='pedagogy_v825'||r.status==='cancelled')continue;
  if(Number.isInteger(r.capacity)&&r.capacity>0&&(booked.get(r.id)||0)>r.capacity)add('booking','capacity','Capacité de séance dépassée',null,r,null,(booked.get(r.id)||0)+' inscriptions / '+r.capacity+' places');
 }
 for(const t of tracks){
  const p=participants.get(t.participant_id),r=sessions.get(p.session_id),extra=[t.training_date,t.trail_number!=null?'Piste '+t.trail_number:null].filter(Boolean).join(' · ');
  if(r&&r.source!=='pedagogy_v825'&&p.status!=='present')add('training','track_presence','Piste liée à une participation non marquée présente',p,r,null,extra);
  if(Number.isInteger(t.trail_number)&&t.trail_number>0){const key=[p.id,t.training_date,t.trail_number].join('|');if(trailNumbers.has(key))add('training','trail_duplicate','Numéro de piste répété pour la même participation et date',p,r,null,extra);trailNumbers.add(key);}
  if(typeof t.gpx_dog_path==='string'&&t.gpx_dog_path){
   if(dogPaths.has(t.gpx_dog_path))add('training','gpx_duplicate','Même trace GPX binôme associée à plusieurs fiches',p,r,null,extra);
   dogPaths.add(t.gpx_dog_path);
   if(t.gpx_dog_path===t.gpx_runner_path)add('training','gpx_same_path','Même fichier GPX associé au binôme et au traceur',p,r,null,extra);
  }
 }
 return {counts:{clients:clients.size,sessions:sessions.size,participants:participants.size,packages:packages.size,tracks:tracks.length},money,issues};
}
function v840Paint(parent,s,result,live){
 if(!live())return;parent.replaceChildren();
 const {counts,issues,money}=result;
 el('p',[counts.clients+' dossier(s)',counts.sessions+' séance(s)',counts.participants+' participation(s)',money?counts.packages+' forfait(s)':null,counts.tracks+' piste(s) liées'].filter(Boolean).join(' · '),parent).className='v840-summary';
 const resultLine=el('strong',issues.length?issues.length+' point(s) à vérifier':'Aucune incohérence détectée dans les contrôles réalisés.',parent);resultLine.className=issues.length?'v840-warning':'v840-ok';resultLine.setAttribute('role','status');
 el('p','Contrôle réalisé le '+new Date().toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+'. Résultat en lecture seule ; aucune donnée modifiée.',parent).className='v742-caption';
 if(!issues.length)return;
 for(const [key,label] of Object.entries(v840Categories)){
  const rows=issues.filter(x=>x.group===key);
  if(!rows.length)continue;
  const section=el('details',null,parent);section.open=true;section.className='v840-group';
  el('summary',label+' · '+rows.length,section);
  v743List(section,rows,(list,x)=>{
   const item=el('article',null,list);item.className='v840-issue';
   el('strong',x.title,item);if(x.context)el('p',x.context,item);
   if(x.clientId)button(item,'Consulter le dossier',()=>{if(live())return v743OpenDossier(s,x.clientId,'audit');});
  },'Aucun point à vérifier.',8);
 }
}
function v840AuditPanel(parent,s,g){
 if(!v840CanUse(s))return;
 const uid=session.user.id,epoch=v821Epoch,live=()=>v743Live(s,g,uid)&&v821Epoch===epoch&&v840CanUse(s)&&current===modules[0]&&panel.isConnected;
 const panel=el('section',null,parent);panel.className='card v840-audit';
 el('h3','Contrôles de cohérence',panel);
 el('p',s.slug==='bdsp'?'Vérifie les inscriptions, présences, forfaits et liens pédagogiques dans cette structure.':'Vérifie les inscriptions et liens pédagogiques dans cette structure.',panel);
 const run=el('button','Lancer le contrôle',panel);run.type='button';
 const status=el('p','',panel);status.setAttribute('role','status');status.className='v840-status';
 const body=el('div',null,panel);body.className='v840-results';
 let running=false;
 run.onclick=async()=>{
  if(running||!live())return;
  running=true;run.disabled=true;body.replaceChildren();status.textContent='Lecture des données autorisées…';
  try{const result=await v840Load(s,live);if(live()){status.textContent='';v840Paint(body,s,result,live);run.textContent='Relancer le contrôle';}}
  catch{if(live()){status.textContent='Contrôle incomplet : données indisponibles ou volume trop important. Aucune conclusion ; réessaie après actualisation.';}}
  finally{running=false;if(live())run.disabled=false;}
 };
}
