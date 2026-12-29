'use strict';
// V8.6 — list official PDFs already deposited. Existing authenticated Storage
// download and upload functions remain the only mechanisms for file handling.
const v86CertModule='Registre des certificats';
const v86CanUse=s=>v81CanManage(s);
function v86Rows(rows,s){
 if(!Array.isArray(rows))throw Error('Réponse de registre invalide.');
 const ids=new Set();
 for(const r of rows){
  if(r.space_id!==s.id||!v743ValidId(r.certification_id)||!v743ValidId(r.client_id)||(r.dog_id!=null&&!v743ValidId(r.dog_id))||r.result!=='passed'||typeof r.has_pdf!=='boolean'||ids.has(r.certification_id))throw Error('Réponse de registre incohérente. Actualise.');
  ids.add(r.certification_id);
 }
 return rows;
}
function v86Access(row,accounts){
 if(row.client_active!==true)return 'inactive';
 if(!accounts)return 'unknown';
 const a=accounts.get(row.client_id);
 return a?.status==='already_linked'?'ready':a?.status?'pending':'unknown';
}
function v86Tally(rows,accounts){
 return {all:rows.length,pdf:rows.filter(r=>r.has_pdf).length,missing:rows.filter(r=>!r.has_pdf).length,ready:rows.filter(r=>r.has_pdf&&v86Access(r,accounts)==='ready').length,access:rows.filter(r=>r.has_pdf&&['pending','unknown'].includes(v86Access(r,accounts))).length};
}
function v86Filter(rows,accounts,mode,q){
 const needle=v81Normalize(q);
 return rows.filter(r=>(mode==='all'||mode==='pdf'&&r.has_pdf||mode==='missing'&&!r.has_pdf||mode==='ready'&&r.has_pdf&&v86Access(r,accounts)==='ready'||mode==='access'&&r.has_pdf&&['pending','unknown'].includes(v86Access(r,accounts)))&&v81Normalize([r.holder_name,r.dog_name,r.certification_name,r.issuing_organization,r.level].filter(Boolean).join(' ')).includes(needle));
}
function v86DashboardLink(grid,s){
 if(!v86CanUse(s))return;const b=button(grid,'',()=>{current=v86CertModule;return render();});b.className='card v8-stat v81-dashboard-link';el('span','📄',b).className='v8-stat-icon';el('strong','Certificats',b);el('span','PDF déposés et accès élèves',b);
}
async function v86Registry(c,s,g){
 if(!v86CanUse(s))throw Error('Accès non autorisé.');
 const user=session.user.id,live=()=>v743Live(s,g,user)&&v86CanUse(s)&&current===v86CertModule&&c.isConnected;
 let rows=[],accounts=null,limit=25,seq=0,loading=false;
 const metrics=el('div',null,c);metrics.className='v81-account-metrics v86-metrics';
 const tools=el('div',null,c);tools.className='v81-account-tools';
 const q=field(tools,'Rechercher un titulaire, un chien ou un examen','','search');
 const filters=[['all','Tous les certificats obtenus'],['pdf','PDF déposé'],['missing','PDF manquant'],['ready','PDF + accès confirmé'],['access','Accès à vérifier']];
 const filter=select(tools,'Afficher',filters);filter.value='all';
 const msg=el('p','Chargement du registre…',c);msg.setAttribute('role','status');
 const list=el('div',null,c);list.className='v81-account-list';
 const more=button(c,'Afficher plus',()=>{limit+=25;draw()});more.hidden=true;
 button(tools,'Actualiser le registre',reload);
 function draw(){
  if(!live()||loading)return;metrics.replaceChildren();list.replaceChildren();const count=v86Tally(rows,accounts);
  for(const [key,label] of filters){const b=button(metrics,'',()=>{filter.value=key;limit=25;draw()});b.className='v81-metric';b.dataset.group=key==='missing'?'check':key==='ready'?'ready':'pending';b.setAttribute('aria-pressed',String(filter.value===key));el('strong',count[key],b);el('span',label,b);}
  const shown=v86Filter(rows,accounts,filter.value,q.value);
  msg.textContent=shown.length+' certificat(s) · '+(accounts?'état des comptes vérifié':'état des comptes indisponible')+' · '+v742Timestamp(new Date().toISOString());
  more.hidden=shown.length<=limit;if(!shown.length){el('p','Aucun certificat correspondant.',list);return;}
  for(const r of shown.slice(0,limit)){
   const a=v86Access(r,accounts),card=el('article',null,list);card.className='card v81-account-card v86-cert';
   const head=el('div',null,card);head.className='v81-account-head';el('h3',r.holder_name+(r.dog_name?' & '+r.dog_name:''),head);v743Badge(head,r.has_pdf?'PDF déposé':'PDF à déposer',r.has_pdf?'valid':'inactive');
   el('strong',r.certification_name,card);el('p',[r.issuing_organization,r.level,r.exam_date?v742Date(r.exam_date):null].filter(Boolean).join(' · '),card);
   if(r.pdf_added_at)v743Line(card,'PDF déposé le',v742Timestamp(r.pdf_added_at));
   const label=a==='ready'?'Accès élève confirmé':a==='inactive'?'Dossier inactif':a==='unknown'?'Accès élève non vérifié':v81AccountStates[accounts?.get(r.client_id)?.status]?.[0]||'Accès à vérifier';
   el('p',label,card).className='v86-access '+(a==='ready'?'v85-muted':'v85-warning');
   if(r.has_pdf){button(card,'Ouvrir / imprimer le PDF',()=>{if(live())return v742Download(s,r,true)});button(card,'Télécharger le PDF',()=>{if(live())return v742Download(s,r)});}
   else v742AdminCertificate(card,s,r,()=>reload());
   button(card,'Fiche élève complète',()=>{if(live())return v743OpenDossier(s,r.client_id,'certificates');});
  }
 }
 async function reload(){
  const mine=++seq;if(!live())return;loading=true;more.hidden=true;list.replaceChildren();metrics.replaceChildren();msg.textContent='Vérification des certificats privés…';
  try{
   const [certs,registry]=await Promise.all([api('rpc/get_certificate_registry_v86','POST',{p_space_id:s.id}),api('rpc/get_client_account_registry_v81','POST',{p_space_id:s.id}).then(a=>v81RegistryRows(a,s.id)).catch(()=>null)]);
   if(!live()||mine!==seq)return;rows=v86Rows(certs,s);accounts=registry?new Map(registry.map(a=>[a.id,a])):null;loading=false;draw();
  }catch(e){if(live()&&mine===seq){rows=[];accounts=null;loading=false;more.hidden=true;msg.textContent='Registre indisponible : '+e.message+' Utilise Actualiser le registre.';}}
 }
 q.oninput=filter.onchange=()=>{limit=25;draw()};
 await reload();
}
