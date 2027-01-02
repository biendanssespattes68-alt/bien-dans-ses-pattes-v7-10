'use strict';
// V8.15 — owner-only courses; no student access or public publication.
// Course descriptions link to BDSP's published web pages. Private original
// source URLs and PDF bytes are not bundled in the public frontend.
const v815Module='Mes formations';
const v815Courses=[
 ['instructeur','Formation instructeur mantrailing ludique — BDSP','https://www.bien-dans-ses-pattes.com/centre-de-formation/formation-instructeur','https://www.bien-dans-ses-pattes.com/centre-de-formation/programme-p%C3%A9dagogique'],
 ['certifiant','Formation instructeur certifiant — AMI',null],
 ['traceur','Formation traceur mantrailing','https://www.bien-dans-ses-pattes.com/centre-de-formation/formation-traceur'],
 ['educateur','Formation éducateur canin','https://www.bien-dans-ses-pattes.com/formation-%C3%A9ducateur-canin']
];
const v815CanUse=s=>v812CanUse(s);
const v815Fields='id,space_id,course,doc_key,title,source_url,created_at,updated_at';
const v815Course=course=>v815Courses.some(x=>x[0]===course);
const v826ProgramUrls=new Set(v815Courses.flatMap(x=>x.slice(2)).filter(Boolean));
function v815Source(value){
 if(typeof value!=='string'||value.length>2000||/[\s\\\x00-\x1f\x7f]/.test(value))return null;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(['www.canva.com','docs.google.com','drive.google.com'].includes(u.hostname)&&u.pathname!=='/'||v826ProgramUrls.has(u.href))?u.href:null;}catch{return null;}
}
function v815ValidDoc(d,s){
 return !!d&&d.space_id===s.id&&v743ValidId(d.id)&&v815Course(d.course)&&d.doc_key==='course_'+d.course+'_'+d.id.replaceAll('-','')&&typeof d.title==='string'&&d.title.trim().length>0&&d.title.length<=180&&!/[\x00-\x1f\x7f]/.test(d.title)&&(d.source_url===null||!!v815Source(d.source_url))&&Number.isFinite(Date.parse(d.updated_at));
}
function v815Data(course,title,source){
 if(!v815Course(course))throw Error('Choisis une formation.');
 title=String(title||'').trim();if(!title||title.length>180||/[\x00-\x1f\x7f]/.test(title))throw Error('Renseigne un titre de 180 caractères maximum.');
 source=String(source||'').trim();const link=source?v815Source(source):null;if(source&&!link)throw Error('Lien Canva, Google Drive/Docs ou programme officiel BDSP nécessaire.');
 return {title,source_url:link};
}
async function v815Load(s){
 if(!v815CanUse(s))throw Error('Accès non autorisé.');
 const scope='space_id=eq.'+v743Id(s.id),docs=await v743Paged('training_documents_v815',scope+'&select='+v815Fields,'course.asc,title.asc,id.asc');
 if(!Array.isArray(docs)||docs.some(d=>!v815ValidDoc(d,s)))throw Error('Catalogue incohérent.');
 return docs;
}
async function v815Save(s,course,title,source,original,live){
 if(!v815CanUse(s)||!live())throw Error('Contexte non autorisé.');
 const metadata=v815Data(course,title,source);let rows;
 if(original){
  if(!v815ValidDoc(original,s)||original.course!==course)throw Error('Document hors périmètre.');
  rows=await api('training_documents_v815?id=eq.'+v743Id(original.id)+'&space_id=eq.'+v743Id(s.id)+'&updated_at=eq.'+encodeURIComponent(original.updated_at)+'&select='+v815Fields,'PATCH',metadata);
 }else rows=await api('training_documents_v815?select='+v815Fields,'POST',{space_id:s.id,course,...metadata});
 if(!live()||!Array.isArray(rows)||rows.length!==1||!v815ValidDoc(rows[0],s)||rows[0].course!==course||rows[0].title!==metadata.title||rows[0].source_url!==metadata.source_url||(original&&rows[0].id!==original.id))throw Error('Enregistrement non confirmé. Actualise les documents.');
 return rows[0];
}
function v815Open(s){if(v815CanUse(s)){current=v815Module;return render();}}
function v815DashboardLink(grid,s){
 if(!v815CanUse(s))return;const b=button(grid,'',()=>v815Open(s));b.className='card v8-stat v81-dashboard-link';el('span','📖',b).className='v8-stat-icon';el('strong','Mes formations',b);el('span','Supports et documents BDSP',b);
}
function v815Link(parent,label,url){const a=el('a',label,parent);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
async function v815Library(c,s,g){
 if(!v815CanUse(s))throw Error('Accès non autorisé.');
 const uid=session.user.id,live=()=>v743Live(s,g,uid)&&v815CanUse(s)&&current===v815Module&&c.isConnected;
 const intro=el('div',null,c);intro.className='v812-intro';el('strong','Centre de formation · Bien dans ses pattes',intro);
 el('p','Tes supports originaux, programmes, évaluations et modèles, réservés à ton compte administrateur. Les référentiels AMI restent séparés.',intro);
 v849Mount(c,s,live);
 const pocket=v846Mount(c,s,live);
 const toolbar=el('div',null,c);toolbar.className='v846-toolbar card';
 const query=field(toolbar,'Rechercher un support pédagogique','','search'),courseFilter=select(toolbar,'Parcours',[['all','Tous les parcours'],...v815Courses.map(x=>[x[0],x[1]])]);
 const count=el('p','',toolbar);count.setAttribute('role','status');let candidates=[];
 const prepareAll=button(toolbar,'Préparer les PDF instructeur et traceur',async()=>{
  if(!live()||!candidates.length)throw Error('Catalogue en ligne indisponible.');let n=0;
  try{for(const {d,row} of candidates){await v846Prepare(s,d,row,live,(a,b)=>{if(live())count.textContent='Préparation '+(n+1)+'/'+candidates.length+' · '+a+'/'+b;});n++;pocket.refresh();}if(live())notice(n+' supports prêts dans la pochette terrain.');}catch(e){if(live()){pocket.refresh();notice(n+' support(s) préparé(s) ; '+e.message);}}finally{if(live())applyFilter();}
 });prepareAll.disabled=true;
 const status=el('p','Chargement du catalogue…',c);status.setAttribute('role','status');
 const container=el('div',null,c);container.className='v815-courses';
 let serial=0;
 function applyFilter(){
  if(!live())return;let shown=0;for(const panel of container.querySelectorAll('.v815-course')){
   const courseOk=courseFilter.value==='all'||courseFilter.value===panel.dataset.course;let matches=0;
   for(const card of panel.querySelectorAll('.v812-card')){const ok=courseOk&&v846Matches(query.value,card.dataset.search||'');card.hidden=!ok;if(ok)matches++;}
   panel.hidden=!courseOk||(!!query.value.trim()&&!matches);shown+=matches;
  }count.textContent=shown+' support(s) affiché(s)';
 }
 query.oninput=courseFilter.onchange=applyFilter;
 function progressText(status,text){if(live())status.textContent=text;}
 async function checkPDF(f){if(!f||f.size>v812Max||!await v742PdfBytes(f)||!/\.pdf$/i.test(f.name)||f.name.length>240||/[\\/\x00-\x1f\x7f]/.test(f.name))throw Error('Sélectionne le PDF original (20 Mo maximum).');}
 async function reload(){
  const mine=++serial;container.replaceChildren();candidates=[];prepareAll.disabled=true;status.textContent='Chargement du catalogue…';
  try{
   const docs=await v815Load(s);if(!live()||mine!==serial)return;
   // Load each document’s latest five published versions; data is scoped by
   // generated catalogue key and private space, never exposed in public files.
   const versions=new Map();
   for(let i=0;i<docs.length;i+=8){
    const group=docs.slice(i,i+8),sets=await Promise.all(group.map(d=>api('ami_reference_versions_v812?space_id=eq.'+v743Id(s.id)+'&doc_key=eq.'+d.doc_key+'&published=eq.true&select='+v812VersionFields+'&order=published_at.desc,id.desc&limit=5')));
    if(!live()||mine!==serial)return;
    for(let j=0;j<group.length;j++){const rows=sets[j],d=group[j];if(!Array.isArray(rows)||rows.some(r=>!v812ValidRow(r,s,d.doc_key)))throw Error('Historique PDF incohérent.');versions.set(d.doc_key,rows);}
   }
   const amiRows=await api('ami_reference_versions_v812?space_id=eq.'+v743Id(s.id)+'&doc_key=eq.formation&published=eq.true&select='+v812VersionFields+'&order=published_at.desc,id.desc&limit=5');
   if(!live()||mine!==serial)return;
   if(!Array.isArray(amiRows)||amiRows.some(r=>!v812ValidRow(r,s,'formation')))throw Error('Document AMI incohérent.');
   status.textContent=(docs.length+(amiRows.length?1:0))+' document(s) · '+(docs.filter(d=>versions.get(d.doc_key).length).length+(amiRows.length?1:0))+' PDF disponible(s).';
   candidates=docs.filter(d=>['instructeur','traceur'].includes(d.course)&&versions.get(d.doc_key)?.length).map(d=>({d,row:versions.get(d.doc_key)[0]}));prepareAll.disabled=!candidates.length;
   for(const [course,label,program,additional] of v815Courses){
    const panel=el('section',null,container);panel.className='v815-course';panel.dataset.course=course;
    const head=el('div',null,panel);head.className='v815-heading';
    el('h3',label,head);const links=el('div',null,head);links.className='v812-actions';
    if(program)v815Link(links,'Voir le programme public BDSP',program);
    if(additional)v815Link(links,'Programme pédagogique détaillé',additional);
    if(course==='certifiant')button(links,'Référentiels AMI',()=>v812Open(s));
    const entries=docs.filter(d=>d.course===course);
    const grid=el('div',null,panel);grid.className='v812-grid';
    if(course==='certifiant')card(grid,{title:'Formation instructeur certifiant AMI',doc_key:'formation',source_url:null},amiRows,true);
    if(!entries.length&&course!=='certifiant')el('p','Aucun support privé déposé pour le moment.',grid).className='v742-caption';
    for(const d of entries)card(grid,d,versions.get(d.doc_key));
    const form=el('details',null,panel);form.className='v815-add';el('summary','Ajouter un document',form);
    const title=el('input',null,el('label','Titre du document',form));title.type='text';title.maxLength=180;title.placeholder='Ex. Livret pédagogique';
    const link=el('input',null,el('label','Lien de la source Canva / Google Drive / BDSP (facultatif)',form));link.type='url';link.maxLength=2000;
    const input=el('input',null,el('label','PDF original (20 Mo maximum)',form));input.type='file';input.accept='application/pdf,.pdf';
    const info=el('p','',form);info.setAttribute('role','status');
    button(form,'Enregistrer le document',async()=>{
     const f=input.files?.[0];if(!f&&!link.value.trim())throw Error('Ajoute un PDF original ou un lien source.');
     if(f)await checkPDF(f);
     const d=await v815Save(s,course,title.value,link.value,null,live);
     if(f){try{await v812Upload(s,d.doc_key,f,live,(a,b)=>progressText(info,'Dépôt sécurisé… '+a+'/'+b));}catch(e){if(live()){await reload();notice('Fiche créée, PDF non enregistré. Réessaie dans cette fiche : '+e.message);}return;}}
     if(live()){await reload();notice('Document de formation enregistré.');}
    });
   }
   applyFilter();
  }catch(e){if(live()&&mine===serial){container.replaceChildren();candidates=[];prepareAll.disabled=true;status.textContent='Catalogue indisponible : '+e.message;applyFilter();}}
 }
 function card(parent,d,rows,amiSlot=false){
  const r=rows[0],source=v815Source(d.source_url),article=el('article',null,parent);article.className='card v812-card';article.dataset.search=[d.title,r?.file_name||''].join(' ');
  const heading=el('div',null,article);heading.className='v812-head';v743Badge(heading,r?'PDF disponible':source?'Source liée':'PDF à déposer',r?'valid':'inactive');
  el('h4',d.title,article);
  if(r){el('p',r.file_name,article).className='v812-filename';el('p',(r.size_bytes/1048576).toFixed(2).replace('.',',')+' Mo · '+v742Timestamp(r.published_at),article).className='v742-caption';}
  else el('p',source?(v826ProgramUrls.has(source)?'Programme publié sur ton site ; le manuel complet peut être ajouté séparément.':'Ouvre la source originale. Importe le PDF pour l’impression et le partage directs.'):'Dépôt PDF à terminer.',article).className='v742-caption';
  const actions=el('div',null,article);actions.className='v812-actions';const info=el('p','',article);info.setAttribute('role','status');const shareBox=el('div',null,article);
  const progress=(a,b)=>progressText(info,'Chargement sécurisé… '+a+'/'+b);
  async function get(row){return v846Cached(s,row,live)||v812File(s,row,live,progress);}
  async function open(row,print){
   const popup=window.open('about:blank','_blank');if(popup){popup.opener=null;popup.document.title='Chargement du PDF';popup.document.body.textContent='Chargement sécurisé du PDF…';}
   try{const f=await get(row);if(popup&&!popup.closed){const url=URL.createObjectURL(f);popup.location.href=url;setTimeout(()=>URL.revokeObjectURL(url),120000);progressText(info,print?'Utilise Imprimer dans le lecteur PDF (ou Ctrl+P).':'PDF original ouvert.');}else{v812SaveFile(f);progressText(info,'PDF téléchargé, prêt à ouvrir ou imprimer.');}}
   catch(e){if(popup&&!popup.closed)popup.close();progressText(info,e.message);throw e;}
  }
  function pdfActions(target,row){
   button(target,'Consulter',()=>open(row,false));
   button(target,'Imprimer',()=>open(row,true));
   button(target,'Télécharger',async()=>{v812SaveFile(await get(row));progressText(info,'PDF téléchargé.');});
   button(target,'Partager',async()=>{
    shareBox.replaceChildren();const f=await get(row);
    if(navigator.canShare?.({files:[f]})){
     progressText(info,'PDF prêt. Choisis maintenant le destinataire.');
     button(shareBox,'Choisir un destinataire',async()=>{v812CheckLive(live);try{await navigator.share({files:[f],title:row.file_name});progressText(info,'Partage remis à ton appareil.');}catch(e){if(e.name==='AbortError')progressText(info,'Partage annulé.');else{v812SaveFile(f);progressText(info,'PDF téléchargé : joins-le à ton message.');}}finally{shareBox.replaceChildren();}});
     button(shareBox,'Annuler',()=>{shareBox.replaceChildren();progressText(info,'Partage annulé.');});
    }else{v812SaveFile(f);progressText(info,'PDF téléchargé : joins-le à ton e-mail ou message.');}
   });
  }
  if(r){pdfActions(actions,r);if(v848CoverCourse(r.doc_key))button(actions,'Page de garde BDSP',()=>v848Cover(s,d.title,r,live));button(actions,'Ajouter à la pochette terrain',async()=>{try{await v846Prepare(s,d,r,live,progress);if(live()){pocket.refresh();progressText(info,'PDF vérifié, prêt pour la pochette terrain.');}}catch(e){progressText(info,e.message);throw e;}});}
  if(source)v815Link(actions,v826ProgramUrls.has(source)?'Consulter le programme BDSP':source.includes('www.canva.com/')?'Ouvrir la source Canva':'Ouvrir la source Google',source);
  const deposit=el('details',null,article);el('summary',r?'Déposer une nouvelle version':'Importer le PDF original',deposit);
  const file=el('input',null,el('label','PDF (20 Mo maximum)',deposit));file.type='file';file.accept='application/pdf,.pdf';
  button(deposit,'Enregistrer le PDF',async()=>{const f=file.files?.[0];await checkPDF(f);try{await v812Upload(s,d.doc_key,f,live,(a,b)=>progressText(info,'Dépôt sécurisé… '+a+'/'+b));if(live()){await reload();notice('PDF original enregistré et vérifié.');}}catch(e){progressText(info,'Dépôt non terminé : '+e.message);throw e;}});
  if(!amiSlot){const edit=el('details',null,article);el('summary','Modifier le titre ou la source',edit);
  const title=el('input',null,el('label','Titre',edit));title.value=d.title;title.maxLength=180;
  const url=el('input',null,el('label','Lien Canva / Google / BDSP (facultatif)',edit));url.type='url';url.value=source||'';url.maxLength=2000;
  button(edit,'Enregistrer',async()=>{await v815Save(s,d.course,title.value,url.value,d,live);if(live()){await reload();notice('Document mis à jour.');}});}
  if(rows.length>1){const history=el('details',null,article);el('summary','Versions précédentes (4 dernières)',history);for(const old of rows.slice(1)){el('p',old.file_name+' · '+v742Timestamp(old.published_at),history);const line=el('div',null,history);line.className='v812-actions';pdfActions(line,old);}}
 }
 button(c,'Actualiser les documents',reload);await reload();
}

