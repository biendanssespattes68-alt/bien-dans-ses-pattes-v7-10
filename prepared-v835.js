'use strict';
// V8.35 — directory search and preparation of future BDSP sessions.
// In-memory, scoped to the currently authenticated structure; no booking or balance writes.
let v835DirectoryState=null;
function v835ResetDirectory(){v835DirectoryState=null;}
function v835DiscardDirectory(s,m){
 const d=v835DirectoryState;
 if(d&&(m!==modules[1]||s?.role!=='admin'||d.space!==s?.id||d.user!==session?.user?.id||d.epoch!==v821Epoch))v835ResetDirectory();
}
function v835Directory(s){
 v835DiscardDirectory(s,modules[1]);
 return v835DirectoryState||(v835DirectoryState={space:s.id,user:session.user.id,epoch:v821Epoch,query:'',filter:'active'});
}
function v835DogMap(rows,dogs){
 const map=new Map(rows.filter(r=>v743ValidId(r.id)).map(r=>[r.id,[]]));
 for(const d of dogs)if(map.has(d.client_id)&&v743ValidId(d.id))map.get(d.client_id).push(d);
 for(const values of map.values())values.sort((a,b)=>Number(b.active===true)-Number(a.active===true)||String(a.name||'').localeCompare(String(b.name||''),'fr'));
 return map;
}
async function v835DirectoryDogs(s,rows,live){
 if(!live()||s.role!=='admin')throw Error('Contexte non autorisé.');
 const ids=rows.filter(r=>r.space_id===s.id&&v743ValidId(r.id)).map(r=>r.id);
 const dogs=await v743Batch('dogs','client_id',ids,'id,client_id,name,breed,active');
 if(!live())throw Error('Contexte modifié.');
 return v835DogMap(rows.filter(r=>r.space_id===s.id),dogs);
}
function v835FilterDirectory(rows,dogMap,filter,q,known=true){
 return rows.filter(r=>{
  if(filter==='active'&&r.active!==true||filter==='archived'&&r.active===true||filter==='missing'&&(!known||r.active!==true||(dogMap.get(r.id)||[]).some(d=>d.active===true)))return false;
  const dogs=dogMap.get(r.id)||[],base=[r.firstname,r.lastname,r.email,r.phone].filter(Boolean).join(' ');
  return matchesSearch(base,q)||dogs.some(d=>matchesSearch([base,d.name,d.breed].filter(Boolean).join(' '),q));
 });
}
function v835DogSummary(card,dogs,known){
 if(!known)return;
 const active=dogs.filter(d=>d.active===true);
 if(active.length)el('p','Chiens : '+active.map(d=>[d.name,d.breed].filter(Boolean).join(' · ')).join(' ; '),card).className='v835-dog-names';
 else el('p','Aucun chien actif renseigné',card).className='v835-dog-missing';
 const inactive=dogs.filter(d=>d.active!==true);
 if(inactive.length)el('p','Chiens anciens / inactifs : '+inactive.map(d=>d.name||'Chien').join(' ; '),card).className='v742-caption';
}
function v835FutureSessions(rows,s,now=Date.now(),days=7){
 const from=v84Day(now),to=v84Shift(from,days-1);
 return rows.filter(r=>r.space_id===s.id&&r.status==='planned'&&r.source!=='pedagogy_v825'&&v743ValidId(r.id)&&Number.isFinite(Date.parse(r.start_at))&&Date.parse(r.start_at)>=now&&v84Day(r.start_at)>=from&&v84Day(r.start_at)<=to).sort((a,b)=>Date.parse(a.start_at)-Date.parse(b.start_at)||a.id.localeCompare(b.id));
}
function v835PreparationRows(s,sessions,participants,clients,dogs){
 const clientMap=new Map(clients.filter(c=>c.space_id===s.id).map(c=>[c.id,c]));
 const dogMap=new Map(dogs.filter(d=>clientMap.has(d.client_id)).map(d=>[d.id,d]));
 return sessions.filter(r=>r.space_id===s.id&&r.status==='planned'&&r.source!=='pedagogy_v825').map(r=>{
  const booked=participants.filter(p=>p.space_id===s.id&&p.session_id===r.id&&v84Booked(p));
  const issues=[];
  for(const p of booked){
   const c=clientMap.get(p.client_id),d=dogMap.get(p.dog_id);
   let reason='';
   if(!c||!v84ActiveClient(c))reason='Dossier inactif ou indisponible';
   else if(r.activity==='mantrailing'&&!p.dog_id)reason='Chien non associé';
   else if(p.dog_id&&(!d||!v84ActiveDog(p,c,d)))reason='Chien à vérifier';
   if(reason)issues.push({p,c,reason});
  }
  const cap=Number.isInteger(r.capacity)&&r.capacity>0?r.capacity:null;
  return {r,booked:booked.length,issues,capacity:cap,over:cap!==null&&booked.length>cap,review:r.calendar_sync_status==='review_required'};
 });
}
async function v835LoadPreparation(s,live,now=Date.now()){
 if(!live()||!v84CanUse(s))throw Error('Accès à la préparation non autorisé.');
 const day=v84Day(now),to=v84Shift(day,6),scope='space_id=eq.'+v743Id(s.id),lo=v84Shift(day,-1)+'T00:00:00Z',hi=v84Shift(to,2)+'T00:00:00Z';
 const rows=v835FutureSessions(await v743Paged('sessions',scope+'&start_at=gte.'+lo+'&start_at=lt.'+hi+'&select='+v84SessionFields,'start_at.asc,id.asc'),s,now);
 if(!live())throw Error('Contexte modifié.');
 const ids=rows.map(r=>r.id);
 const ps=(await v743Batch('session_participants','session_id',ids,'id,space_id,session_id,client_id,dog_id,status',scope)).filter(p=>p.space_id===s.id&&ids.includes(p.session_id)&&v84Booked(p));
 if(!live())throw Error('Contexte modifié.');
 const cs=(await v743Batch('clients','id',ps.map(p=>p.client_id),'id,space_id,firstname,lastname,active,archived_at',scope)).filter(c=>c.space_id===s.id);
 if(!live())throw Error('Contexte modifié.');
 const ds=await v743Batch('dogs','id',ps.map(p=>p.dog_id).filter(v743ValidId),'id,client_id,name,active');
 if(!live())throw Error('Contexte modifié.');
 return v835PreparationRows(s,rows,ps,cs,ds);
}
function v835PaintPreparation(parent,s,rows,live){
 if(!live())return;parent.replaceChildren();
 const alerts=rows.filter(x=>x.issues.length||x.over||x.review);
 const count=rows.reduce((n,x)=>n+x.issues.length,0);
 el('p',rows.length+' séance(s) à venir · '+count+' inscription(s) à vérifier',parent).className='v835-prep-total';
 if(!rows.length){el('p','Aucune séance interne prévue dans les sept prochains jours.',parent);return;}
 if(!alerts.length){el('p','Aucun chien non associé ou dossier incohérent signalé dans les prochaines séances.',parent);return;}
 v743List(parent,alerts,(list,x)=>{
  const item=v743Item(list,x.r.title||'Séance',x.booked+' inscription(s) interne(s)',x.over?'inactive':null);
  v743Line(item,'Date / heure',v742Timestamp(x.r.start_at));v743Line(item,'Lieu',x.r.location);if(x.capacity!==null)v743Line(item,'Capacité de la séance',x.capacity+' place(s)');
  if(x.review){el('p','Synchronisation agenda à vérifier : les inscriptions internes ne représentent pas nécessairement les places réservées.',item).className='v835-dog-missing';if(x.r.calendar_sync_error)el('p',x.r.calendar_sync_error,item).className='v742-caption';}
  if(x.over)el('p','Capacité dépassée : vérifier les inscriptions.',item).className='v835-dog-missing';
  for(const {p,c,reason} of x.issues){
   const row=el('div',null,item);row.className='v835-prep-row';
   el('strong',c?person(c)||'Dossier élève':'Dossier indisponible',row);el('span',reason,row);
   if(c&&c.id===p.client_id&&c.space_id===s.id&&v84ActiveClient(c))button(row,'Ouvrir la fiche de '+(person(c)||'cet élève'),()=>{if(live())return v743OpenDossier(s,c.id,'preparation');});
  }
  button(item,'Mode terrain — cette séance',()=>{if(live())return v84OpenTerrain(s,x.r);});
 },'Aucune inscription à vérifier.',4);
}
async function v835Preparation(parent,s,g){
 if(!v84CanUse(s))return;const uid=session.user.id,live=()=>v743Live(s,g,uid)&&v84CanUse(s)&&current===modules[0]&&parent.isConnected;
 const panel=el('section',null,parent);panel.className='card v835-preparation';el('h3','À préparer · 7 prochains jours',panel);
 const body=el('div',null,panel);el('p','Lecture des prochaines inscriptions…',body);
 async function reload(){if(!live())return;body.replaceChildren();el('p','Lecture des prochaines inscriptions…',body);try{const rows=await v835LoadPreparation(s,live);if(live())v835PaintPreparation(body,s,rows,live);}catch(e){if(live()){body.replaceChildren();el('p','Préparation indisponible. Réessaie après actualisation.',body).className='v743-error';}}}
 button(panel,'Actualiser les prochaines séances',reload);await reload();
}
