'use strict';
// V8.5 — preparation/read-only tools for the owner. No attendance, balance or booking writes.
function v85State(data,p){
 const {r,c,dog}=v84Context(data,p.id);
 if(r.status!=='planned')return 'closed';
 if(p.status==='present')return typeof v810ActiveReview==='function'&&r.activity==='mantrailing'&&v84Started(r)&&v84Uncharged(p)&&!v810ActiveReview(p)?'unclassified':'present';
 if(p.status==='absent')return 'absent';
 if(p.status==='cancelled')return 'cancelled';
 if(!v84Pending(p)||!v84ActiveClient(c))return 'client';
 if(r.activity==='mantrailing'){
  if(!v84ActiveDog(p,c,dog))return 'dog';
  if(!v84Uncharged(p))return 'billing';
  const date=v84Day(r.start_at);
  const valid=data.passes.some(x=>x.space_id===r.space_id&&v84ValidPass(x,c,date))||data.gifts.some(x=>x.space_id===r.space_id&&v84ValidGift(x,r,p));
  return valid?'ready':'billing';
 }
 return v84Uncharged(p)&&!p.package_id?'ready':'billing';
}
const v85Labels={closed:'Séance inactive',present:'Présence validée',absent:'Absent',cancelled:'Annulé',client:'Dossier à vérifier',dog:'Chien à associer / vérifier',billing:'Forfait ou cadeau à vérifier',unclassified:'Présence sans forfait à classer',ready:'Prêt à valider'};
const v85NeedsCheck=x=>['client','dog','billing','unclassified'].includes(x);
function v85Summary(data){
 const rows=data.participants.map(p=>({p,state:v85State(data,p),...v84Context(data,p.id)}));
 const pending=rows.filter(x=>v84Pending(x.p)), booked=rows.filter(x=>v84Booked(x.p));
 return {rows,booked:booked.length,pending:pending.length,ready:rows.filter(x=>x.state==='ready').length,check:rows.filter(x=>v85NeedsCheck(x.state)).length,present:rows.filter(x=>x.p.status==='present').length,absent:rows.filter(x=>x.p.status==='absent').length,tracks:data.tracks.filter(t=>data.participants.some(p=>p.id===t.participant_id&&p.status==='present')).length};
}
function v85Prepare(head,data,active){
 const sum=v85Summary(data),metrics=el('div',null,head);metrics.className='v85-metrics';
 for(const [name,value,state] of [['À valider',sum.pending,'pending'],['Prêts',sum.ready,'ready'],['À vérifier',sum.check,'check'],['Présents',sum.present,'present'],['Absents',sum.absent,'absent'],['Pistes saisies',sum.tracks,'tracks']]){
  const m=el('div',null,metrics);m.dataset.state=state;el('strong',value,m);el('span',name,m);
 }
 if(data.r.status==='planned'&&sum.check)el('p',sum.check+' binôme(s) à vérifier avant validation.',head).className='v85-warning';
 if(data.r.status==='planned'&&sum.ready&&data.r.activity==='mantrailing')el('p','Contrôles préliminaires : le solde réel est revérifié à chaque décompte.',head).className='v85-muted';
 const shared=new Set();for(const x of sum.rows.filter(x=>v84Pending(x.p))){if(sum.rows.filter(y=>v84Pending(y.p)&&y.p.client_id===x.p.client_id).length>1)shared.add(x.p.client_id);}
 if(shared.size&&data.r.activity==='mantrailing')el('p','Attention : certains élèves ont plusieurs chiens inscrits. Leurs forfaits éventuels sont partagés.',head).className='v85-warning';
 button(head,'Imprimer la fiche de séance',()=>{if(!active())return;v85Print(data);});
 return sum;
}
function v85Filter(parent,sum,active){
 const panel=el('div',null,parent);panel.className='v85-filters';
 el('span','Afficher',panel);
 const cards=[];let selected='all';const controls=[];
 const options=[['all','Tous ('+sum.rows.length+')'],['pending','À valider ('+sum.pending+')'],['check','À vérifier ('+sum.check+')'],['present','Présents ('+sum.present+')']];
 function draw(){for(const {card,row} of cards){card.hidden=!(selected==='all'||(selected==='pending'&&v84Pending(row.p))||(selected==='check'&&v85NeedsCheck(row.state))||(selected==='present'&&row.p.status==='present'));}for(const [id,b] of controls){b.dataset.selected=String(id===selected);b.setAttribute('aria-pressed',String(id===selected));}}
 for(const [id,label] of options){const b=button(panel,label,()=>{if(active()){selected=id;draw();}});controls.push([id,b]);}
 draw();return {register(card,p){const row=sum.rows.find(x=>x.p.id===p.id);if(row){cards.push({card,row});draw();}}};
}
async function v85Previous(s,r,p){
 if(!v84CanUse(s)||r.space_id!==s.id||p.space_id!==s.id||p.session_id!==r.id||!p.dog_id)throw Error('Contexte non autorisé.');
 const scope='space_id=eq.'+v743Id(s.id),client=v743Id(p.client_id),dog=v743Id(p.dog_id);
 const rows=(await v743Paged('session_participants',scope+'&client_id=eq.'+client+'&dog_id=eq.'+dog+'&status=eq.present&select=id,space_id,client_id,dog_id,session_id,status')).filter(x=>x.space_id===s.id&&x.client_id===p.client_id&&x.dog_id===p.dog_id&&x.status==='present'&&x.session_id!==r.id);
 const sessions=(await v743Batch('sessions','id',rows.map(x=>x.session_id),'id,space_id,title,start_at,status,activity',scope)).filter(x=>x.space_id===s.id&&x.activity==='mantrailing'&&x.status!=='cancelled'&&Date.parse(x.start_at)<Date.parse(r.start_at));
 const smap=new Map(sessions.map(x=>[x.id,x])),pmap=new Map(rows.filter(x=>smap.has(x.session_id)).map(x=>[x.id,x]));
 const tracks=(await v743Batch('training_records','participant_id',[...pmap.keys()],'id,participant_id,training_date,trail_number,distance_meters,duration_seconds,result,instructor_feedback,next_objectives')).filter(t=>pmap.has(t.participant_id)).map(t=>({...t,previous:smap.get(pmap.get(t.participant_id).session_id)}));
 tracks.sort((a,b)=>Date.parse(b.previous.start_at)-Date.parse(a.previous.start_at)||(Number(b.trail_number)||0)-(Number(a.trail_number)||0)||String(b.id).localeCompare(String(a.id)));
 const last=tracks[0],goal=tracks.find(t=>typeof t.next_objectives==='string'&&t.next_objectives.trim());
 return {last,goal};
}
function v85ParticipantTools(card,s,data,p,active){
 const {r,c,dog}=v84Context(data,p.id);
 const wrap=el('div',null,card);wrap.className='v85-participant-tools';
 const state=v85State(data,p);if(v84Pending(p))el('p',v85Labels[state]||'À vérifier',wrap).className='v85-state '+(v85NeedsCheck(state)?'v85-warning':'v85-muted');
 if(!c)return;
 button(wrap,'Fiche élève complète',()=>{if(active())return v743OpenDossier(s,p.client_id,'terrain');}).className='v85-tool';
 if(!dog||r.activity!=='mantrailing')return;
 const panel=el('div',null,wrap);panel.className='v85-last';
 button(wrap,'Dernier suivi / objectifs',async()=>{
  if(!active())return;panel.replaceChildren();el('p','Recherche du dernier suivi…',panel);
  try{const {last,goal}=await v85Previous(s,r,p);if(!active()||!panel.isConnected)return;panel.replaceChildren();
   if(!last){el('p','Aucune piste antérieure enregistrée pour ce chien.',panel);return;}
   el('strong','Dernière piste · '+v85DateLabel(last.previous.start_at),panel);
   el('p',[last.previous.title,last.distance_meters==null?null:last.distance_meters+' m',last.duration_seconds==null?null:last.duration_seconds+' s',last.result].filter(Boolean).join(' · '),panel);
   if(last.instructor_feedback)el('p',last.instructor_feedback,panel);
   if(goal){const block=el('div',null,panel);block.className='v85-goal';el('strong','Dernier objectif renseigné · '+v85DateLabel(goal.previous.start_at),block);el('p',goal.next_objectives,block);}
   else el('p','Aucun prochain objectif renseigné.',panel);
  }catch{if(active()&&panel.isConnected){panel.replaceChildren();el('p','Suivi indisponible. Réessaie ou ouvre la fiche complète.',panel);}}
 }).className='v85-tool';
}
const v85DateLabel=x=>new Date(x).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'});
function v85PrintRows(data){
 return v85Summary(data).rows.filter(x=>x.p.status!=='cancelled').sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(x=>({
  name:x.name,dog:x.dog?.name||'À associer',status:v743Label(x.p.status),check:x.p.status==='present'?(x.p.session_deducted?'Forfait décompté':x.p.gift_voucher_id?'Bon cadeau utilisé':typeof v810ActiveReview==='function'&&v810ActiveReview(x.p)?v810Labels[x.p.review.disposition]:v85Labels[x.state]):v85Labels[x.state],
  pistes:data.tracks.filter(t=>t.participant_id===x.p.id&&x.p.status==='present').length
 }));
}
function v85Print(data){
 const w=window.open('','_blank');if(!w)throw Error('Autorise les fenêtres contextuelles pour imprimer la fiche.');
 w.opener=null;
 const d=w.document;d.title='Fiche de séance — BDSP';
 const add=(tag,text,parent=d.body)=>{const n=d.createElement(tag);if(text!=null)n.textContent=String(text);parent.append(n);return n;};
 add('style','@page{size:A4;margin:13mm}body{font:12pt Arial,sans-serif;color:#1b2926;max-width:185mm;margin:20px auto;padding:10px}h1{font-size:22pt;margin:10px 0}h2{font-size:14pt}p{white-space:pre-wrap;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;font-size:10pt}th,td{text-align:left;padding:9px 5px;border-bottom:1px solid #aeb8b2;white-space:normal;overflow-wrap:anywhere}thead{display:table-header-group}tr{break-inside:avoid}button{padding:10px 15px;margin-bottom:12px}@media print{body{margin:0;padding:0}button{display:none}}',d.head);
 const print=add('button','Imprimer / Enregistrer en PDF');print.onclick=()=>w.print();
 add('h1',data.r.title);add('p','Bien dans ses pattes — feuille de séance interne');
 add('p',[v85DateLabel(data.r.start_at),v84Time(data.r.start_at)+' – '+v84Time(data.r.end_at),data.r.location].filter(Boolean).join(' · '));
 const m=v85Summary(data);add('p',m.booked+'/'+data.r.capacity+' inscrits · '+m.present+' présences validées · '+m.absent+' absent(s) · '+m.tracks+' piste(s) saisie(s)');
 add('p','État au '+v742Timestamp(new Date().toISOString())+' — '+v743Label(data.r.status));
 const rows=v85PrintRows(data);if(rows.length){const table=add('table');const hr=add('tr',null,add('thead',null,table));for(const l of ['Conducteur','Chien','Statut','Traitement / préparation','Pistes'])add('th',l,hr);const body=add('tbody',null,table);
 for(const row of rows){const tr=add('tr',null,body);for(const v of [row.name,row.dog,row.status,row.check,row.pistes])add('td',v,tr);}
 }else add('p','Aucun participant non annulé.');
 add('h2','Observations terrain');for(let i=0;i<5;i++)add('p','________________________________________________________________________________');
 add('p','Document de travail interne. Les changements effectués après impression ne sont pas repris automatiquement.');
}
