'use strict';
// V8.41 — status recorded by the existing queue, not proof of handset delivery.
// Read-only, owner BDSP, no SMS content, phone numbers, errors, or gateway credentials.
const v841CanUse=s=>s?.slug==='bdsp'&&v840CanUse(s);
const v841States={sent:'Marqués envoyés',pending:'Planifiés / en attente',late:'Échéance passée',processing:'En cours',failed:'Échecs',cancelled:'Annulés',check:'À vérifier'};
const v841Date=t=>Number.isFinite(Date.parse(t))?new Date(t).toLocaleString('fr-FR',{timeZone:'Europe/Paris',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
function v841Type(t){
 const labels={appointment_reminder:'Rappel séance',package_renewal_2:'Rappel forfait',package_renewal_0:'Forfait terminé',test:'Test'};
 if(Object.hasOwn(labels,t))return labels[t];
 if(/^new_year_greetings_\d{4}$/.test(t||''))return 'Vœux '+t.slice(-4);
 return typeof t==='string'&&t.trim()?t.replaceAll('_',' ').slice(0,100):'Autre SMS';
}
function v841Cutoff(days,now=Date.now()){if(days==='all')return null;if(!['30','90'].includes(days))throw Error('Période invalide');return new Date(now-Number(days)*86400000).toISOString();}
function v841State(r,now){
 const hasSent=r.sent_at!=null,validSent=Number.isFinite(Date.parse(r.sent_at));
 if(!Number.isFinite(Date.parse(r.scheduled_at))||!Number.isInteger(r.attempts)||r.attempts<0)return 'check';
 if(r.status==='sent')return validSent?'sent':'check';
 if(hasSent)return 'check';
 if(r.status==='pending')return Date.parse(r.scheduled_at)<now?'late':'pending';
 return ['processing','failed','cancelled'].includes(r.status)?r.status:'check';
}
function v841Snapshot(s,rows,clients,now=Date.now()){
 const clientMap=new Map(clients.filter(c=>c.space_id===s.id&&v743ValidId(c.id)).map(c=>[c.id,[c.firstname,c.lastname].filter(Boolean).join(' ')]));
 const seen=new Set(),counts=Object.fromEntries(Object.keys(v841States).map(k=>[k,0])),items=[];
 for(const r of rows){
  if(r.space_id!==s.id||r.channel!=='sms'||!v743ValidId(r.id)||seen.has(r.id))continue;
  seen.add(r.id);const key=v841State(r,now);counts[key]++;
  items.push({id:r.id,type:r.notification_type,label:v841Type(r.notification_type),key,client:clientMap.get(r.client_id)||'Dossier non associé ou indisponible',scheduled:r.scheduled_at,sent:r.sent_at,attempts:r.attempts});
 }
 items.sort((a,b)=>(Date.parse(b.scheduled)||0)-(Date.parse(a.scheduled)||0)||a.id.localeCompare(b.id));
 return {counts,items,now};
}
async function v841Load(s,period,live,now=Date.now()){
 const valid=()=>v841CanUse(s)&&live();
 v840Check(s,valid);
 const cutoff=v841Cutoff(period,now);
 const query='space_id=eq.'+v743Id(s.id)+'&channel=eq.sms&select=id,space_id,channel,client_id,notification_type,scheduled_at,sent_at,status,attempts'+(cutoff?'&scheduled_at=gte.'+encodeURIComponent(cutoff):'');
 const rows=await v840ReadRows(s,'notifications',query,r=>r.space_id===s.id&&r.channel==='sms'&&(!cutoff||Date.parse(r.scheduled_at)>=Date.parse(cutoff)),valid);
 const clients=await v840ReadRelated(s,'clients','id',rows.map(r=>r.client_id),'id,space_id,firstname,lastname',valid,true);
 v840Check(s,valid);return v841Snapshot(s,rows,clients,now);
}
function v841Paint(parent,result){
 parent.replaceChildren();
 const {items,now}=result;
 el('p',items.length+' SMS dans la période · relevé du '+v841Date(new Date(now).toISOString()),parent).className='v742-caption';
 const filters=el('div',null,parent);filters.className='v841-filters';
 const kind=select(filters,'Type de SMS',[['all','Tous les types'],...[...new Set(items.map(x=>x.type))].filter(t=>typeof t==='string'&&t).sort().map(t=>[t,v841Type(t)])]);
 const state=select(filters,'Statut',[['all','Tous les statuts'],...Object.entries(v841States)]);
 const summary=el('div',null,parent);summary.className='v841-summary';
 const list=el('div',null,parent);list.className='v841-list';
 function paint(){
  const typed=items.filter(x=>kind.value==='all'||x.type===kind.value),counts=Object.fromEntries(Object.keys(v841States).map(k=>[k,0]));
  for(const x of typed)counts[x.key]++;
  summary.replaceChildren();
  for(const [k,label] of Object.entries(v841States)){
   const tile=el('button',null,summary);tile.type='button';tile.className='v841-tile';tile.dataset.state=k;tile.setAttribute('aria-pressed',String(state.value===k));el('strong',String(counts[k]),tile);el('span',label,tile);tile.onclick=()=>{state.value=state.value===k?'all':k;paint();summary.querySelector('[data-state="'+k+'"]').focus();};
  }
  list.replaceChildren();const visible=typed.filter(x=>state.value==='all'||x.key===state.value);
  el('p',visible.length+' SMS affiché(s)',list).className='v742-caption';
  v743List(list,visible,(dest,x)=>{
   const item=el('article',null,dest);item.className='v841-row';
   const head=el('div',null,item);head.className='v841-row-head';
   el('strong',x.client,head);const badge=el('span',v841States[x.key],head);badge.className='v841-badge';badge.dataset.state=x.key;
   el('p',x.label,item);
   el('p','Prévu : '+v841Date(x.scheduled)+(x.sent?' · Horodatage d’envoi : '+v841Date(x.sent):'')+' · Tentative(s) : '+(Number.isInteger(x.attempts)&&x.attempts>=0?x.attempts:'—'),item).className='v742-caption';
  },'Aucun SMS pour ces filtres.',10);
 }
 state.onchange=paint;kind.onchange=paint;paint();
}
function v841SmsPanel(parent,s,g){
 if(!v841CanUse(s))return;
 const panel=el('section',null,parent);panel.className='card v841-sms';
 const uid=session.user.id,epoch=v821Epoch,live=()=>v841CanUse(s)&&v743Live(s,g,uid)&&v821Epoch===epoch&&current==='Communication'&&panel.isConnected;
 el('h3','Suivi des SMS automatiques',panel);
 el('p','Les statuts et horaires correspondent à la file d’envoi enregistrée par l’application. « Marqués envoyés » ne prouve pas la réception sur le téléphone. Les SMS préparés manuellement ne figurent pas ici.',panel);
 const controls=el('div',null,panel);controls.className='v841-controls';
 const period=select(controls,'Date programmée',[['30','Depuis 30 jours + à venir'],['90','Depuis 90 jours + à venir'],['all','Toutes les dates']]);
 const run=el('button','Consulter le journal',controls);run.type='button';
 const status=el('p','',panel);status.setAttribute('role','status');status.className='v841-status';
 const body=el('div',null,panel);
 let running=false;
 async function load(){
  if(running||!live())return;running=true;run.disabled=true;period.disabled=true;body.replaceChildren();status.textContent='Lecture du journal SMS…';
  try{const result=await v841Load(s,period.value,live);if(live()){status.textContent='';v841Paint(body,result);run.textContent='Actualiser le journal';}}
  catch{if(live())status.textContent='Journal indisponible ou incomplet. Aucun statut confirmé par cette consultation. Réessaie après actualisation.';}
  finally{running=false;if(live()){run.disabled=false;period.disabled=false;}}
 }
 run.onclick=load;period.onchange=()=>{body.replaceChildren();status.textContent='Période modifiée : consulte le journal pour afficher les résultats.';};
}
