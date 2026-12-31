'use strict';
// V8.12 – owner-only private original PDF library. No public links or automatic transmission.
const v812Module='Référentiels AMI';
const v812Slots=[
 ['reglement','Règlement général officiel des examens – V4.2026','Règlement général'],
 ['mt1','Annexe règlement MT1 + grille d’évaluation','Règlement technique'],
 ['mt2','Annexe règlement MT2 + grille d’évaluation','Règlement technique'],
 ['mt3','Annexe règlement MT3 + grille d’évaluation','Règlement technique'],
 ['mt4','Annexe règlement MT4 + grille d’évaluation','Règlement technique'],
 ['mt5','Annexe règlement MT5 + grille d’évaluation','Règlement technique'],
 ['charte','Charte AMI','Charte de référence'],
 ['passerelles','Politique de passerelles et de repositionnement des binômes','Passerelles'],
 ['formation','Formation instructeur certifiant AMI','Formation']
];
const v812Chunk=262144,v812Max=20971520;
// Additional validated keys are backed by the private V8.15 catalogue.
const v812ValidKey=key=>typeof key==='string'&&(v812Slots.some(x=>x[0]===key)||/^course_(instructeur|certifiant|traceur|educateur)_[0-9a-f]{32}$/.test(key));
const v812CanUse=s=>s?.slug==='bdsp'&&v81CanManage(s);
const v812VersionFields='id,space_id,doc_key,file_name,size_bytes,sha256,chunk_count,published,published_at';
function v812ValidRow(r,s,key,published=true){
 return v812ValidKey(key)&&!!r&&r.space_id===s.id&&r.doc_key===key&&v743ValidId(r.id)&&typeof r.file_name==='string'&&r.file_name.length<=240&&/\.pdf$/i.test(r.file_name)&&!/[\\/\x00-\x1f\x7f]/.test(r.file_name)&&Number.isInteger(r.size_bytes)&&r.size_bytes>=5&&r.size_bytes<=v812Max&&/^[0-9a-f]{64}$/.test(r.sha256)&&r.chunk_count===Math.ceil(r.size_bytes/v812Chunk)&&r.published===published&&(!published||Number.isFinite(Date.parse(r.published_at)));
}
function v812Source(url){
 try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='www.canva.com'&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
async function v812Sha(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
function v812Encode(bytes){
 let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(str);
}
function v812Decode(data){
 if(typeof data!=='string'||data.length>349528||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw Error('Bloc PDF illisible.');
 return Uint8Array.from(atob(data),c=>c.charCodeAt(0));
}
function v812CheckLive(live){if(!live())throw Error('Espace ou compte changé.');}
async function v812File(s,r,live,progress=()=>{}){
 v812CheckLive(live);if(!v812ValidRow(r,s,r.doc_key))throw Error('Document indisponible.');
 const bytes=new Uint8Array(r.size_bytes);
 for(let i=0;i<r.chunk_count;i+=3){
  v812CheckLive(live);const end=Math.min(i+3,r.chunk_count);
  const rows=await api('ami_reference_chunks_v812?version_id=eq.'+v743Id(r.id)+'&ordinal=gte.'+i+'&ordinal=lt.'+end+'&select=ordinal,data&order=ordinal.asc');
  v812CheckLive(live);if(!Array.isArray(rows)||rows.length!==end-i)throw Error('PDF incomplet.');
  for(let j=0;j<rows.length;j++){
   const k=i+j,part=v812Decode(rows[j].data);if(rows[j].ordinal!==k||part.length!==Math.min(v812Chunk,r.size_bytes-k*v812Chunk))throw Error('Bloc PDF incohérent.');
   bytes.set(part,k*v812Chunk);
  }
  progress(end,r.chunk_count);
 }
 if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-'||await v812Sha(bytes)!==r.sha256)throw Error('Empreinte du PDF non conforme.');
 v812CheckLive(live);return new File([bytes],r.file_name,{type:'application/pdf'});
}
async function v812Upload(s,key,file,live,progress=()=>{}){
 v812CheckLive(live);
 if(!v812ValidKey(key)||!file||file.size<5||file.size>v812Max||!await v742PdfBytes(file)||!/\.pdf$/i.test(file.name)||file.name.length>240||/[\\/\x00-\x1f\x7f]/.test(file.name))throw Error('Sélectionne le PDF original (20 Mo maximum).');
 const bytes=new Uint8Array(await file.arrayBuffer());const sha=await v812Sha(bytes);v812CheckLive(live);
 const count=Math.ceil(bytes.length/v812Chunk);
 const meta={space_id:s.id,doc_key:key,file_name:file.name,size_bytes:bytes.length,sha256:sha,chunk_count:count};
 const created=await api('ami_reference_versions_v812?select='+v812VersionFields,'POST',meta);
 if(!Array.isArray(created)||created.length!==1||!v812ValidRow(created[0],s,key,false)||created[0].sha256!==sha)throw Error('Dépôt non initialisé.');
 const id=created[0].id;
 for(let i=0;i<count;i+=3){
  v812CheckLive(live);
  const rows=[];for(let j=i;j<Math.min(i+3,count);j++)rows.push({version_id:id,ordinal:j,data:v812Encode(bytes.subarray(j*v812Chunk,(j+1)*v812Chunk))});
  await api('ami_reference_chunks_v812','POST',rows,'return=minimal');progress(Math.min(i+3,count),count);
 }
 v812CheckLive(live);
 const done=await api('ami_reference_versions_v812?id=eq.'+v743Id(id)+'&space_id=eq.'+v743Id(s.id)+'&published=eq.false&select='+v812VersionFields,'PATCH',{published:true});
 if(!Array.isArray(done)||done.length!==1||!v812ValidRow(done[0],s,key)||done[0].id!==id||done[0].sha256!==sha)throw Error('Validation non confirmée. Actualise les documents.');
 v812CheckLive(live);return done[0];
}
function v812SaveFile(file){
 const url=URL.createObjectURL(file),a=el('a',null,document.body);a.href=url;a.download=file.name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);
}
function v812DashboardLink(grid,s){
 if(!v812CanUse(s))return;const b=button(grid,'',()=>{current=v812Module;return render()});b.className='card v8-stat v81-dashboard-link';el('span','📚',b).className='v8-stat-icon';el('strong','Référentiels AMI',b);el('span','Consulter, imprimer, partager les PDF',b);
}
function v812Open(s){if(v812CanUse(s)){current=v812Module;return render();}}
async function v812Library(c,s,g){
 if(!v812CanUse(s))throw Error('Accès non autorisé.');
 const user=session.user.id,live=()=>v743Live(s,g,user)&&v812CanUse(s)&&current===v812Module&&c.isConnected;
 if(typeof v813RulesPanel==='function')v813RulesPanel(c,s,live);
 const intro=el('div',null,c);intro.className='v812-intro';el('strong','Bibliothèque administrative privée',intro);
 el('p','Originaux PDF. Aucun lien public n’est créé. Ne partage que les documents que tu es autorisé à transmettre.',intro);
 const status=el('p','Vérification des documents…',c);status.setAttribute('role','status');
 const list=el('div',null,c);list.className='v812-grid';
 let seq=0;
 async function reload(){
  const mine=++seq;list.replaceChildren();status.textContent='Vérification des documents…';
  try{
   const scope='space_id=eq.'+v743Id(s.id);
   const [sources,...versions]=await Promise.all([api('ami_reference_sources_v812?'+scope+'&select=space_id,doc_key,source_url'),...v812Slots.map(([key])=>api('ami_reference_versions_v812?'+scope+'&doc_key=eq.'+key+'&published=eq.true&select='+v812VersionFields+'&order=published_at.desc,id.desc&limit=5'))]);
   if(!live()||mine!==seq)return;
   if(!Array.isArray(sources)||sources.some(x=>x.space_id!==s.id||!v812Slots.some(z=>z[0]===x.doc_key)))throw Error('Sources incohérentes.');
   if(versions.some((rows,i)=>!Array.isArray(rows)||rows.some(r=>!v812ValidRow(r,s,v812Slots[i][0]))))throw Error('Réponse de documents incohérente.');
   status.textContent=versions.filter(v=>v.length).length+' / '+v812Slots.length+' PDF disponibles · '+v742Timestamp(new Date().toISOString());
   for(let i=0;i<v812Slots.length;i++){
    const [key,title,category]=v812Slots[i],rows=versions[i],r=rows[0],source=v812Source(sources.find(x=>x.doc_key===key)?.source_url);
    const card=el('article',null,list);card.className='card v812-card';
    const head=el('div',null,card);head.className='v812-head';el('span',category,head).className='v812-category';v743Badge(head,r?'PDF disponible':source?'Source Canva':'PDF à déposer',r?'valid':'inactive');
    el('h3',title,card);
    if(r){el('p',r.file_name,card).className='v812-filename';el('p',(r.size_bytes/1048576).toFixed(2).replace('.',',')+' Mo · Déposé le '+v742Timestamp(r.published_at),card).className='v742-caption';}
    else el('p',source?'Référence retrouvée dans Canva. Dépose le PDF original pour les actions directes.':'Original PDF non déposé.',card);
    const action=el('div',null,card);action.className='v812-actions';
    const info=el('p','',card);info.setAttribute('role','status');
    const shareBox=el('div',null,card);
    const progress=(a,b)=>{if(live())info.textContent='Chargement sécurisé… '+a+'/'+b;};
    async function openDoc(row,print){
     const popup=window.open('about:blank','_blank');if(popup){popup.opener=null;popup.document.title='Chargement du PDF';popup.document.body.textContent='Chargement sécurisé du PDF…';}
     try{
      const f=await v812File(s,row,live,progress);
      if(popup&&!popup.closed){
       const url=URL.createObjectURL(f);popup.location.href=url;setTimeout(()=>URL.revokeObjectURL(url),120000);
       info.textContent=print?'Dans le lecteur PDF, utilise Imprimer (ou Ctrl+P).'+(/^mt[1-5]$/.test(row.doc_key)?' Pour la grille seule, sélectionne les pages 2–3.':''):'PDF original ouvert.';
      }else{v812SaveFile(f);info.textContent='Le PDF a été téléchargé. Ouvre-le pour le consulter ou l’imprimer.';}
     }catch(e){if(popup&&!popup.closed)popup.close();info.textContent=e.message;throw e;}
    }
    function actions(parent,row){
     button(parent,'Consulter',()=>openDoc(row,false));
     button(parent,'Imprimer',()=>openDoc(row,true));
     button(parent,'Télécharger',async()=>{const f=await v812File(s,row,live,progress);v812SaveFile(f);info.textContent='PDF téléchargé.';});
     button(parent,'Partager',async()=>{
      shareBox.replaceChildren();
      const f=await v812File(s,row,live,progress);
      if(navigator.canShare?.({files:[f]})){
       info.textContent='PDF prêt. Choisis maintenant le destinataire dans ton menu de partage.';
       const b=button(shareBox,'Choisir un destinataire',async()=>{v812CheckLive(live);try{await navigator.share({files:[f],title:row.file_name});info.textContent='Partage remis à ton appareil.';}catch(e){if(e.name==='AbortError'){info.textContent='Partage annulé.';}else{info.textContent='Partage natif indisponible. Télécharge puis joins le PDF à ton message.';v812SaveFile(f);}}finally{shareBox.replaceChildren();}});b.className='v812-primary';
       button(shareBox,'Annuler',()=>{shareBox.replaceChildren();info.textContent='Partage annulé.';});
      }else{v812SaveFile(f);info.textContent='Partage natif indisponible sur cet appareil : le PDF est téléchargé, prêt à joindre à un e-mail ou WhatsApp.';}
     });
    }
    if(r){actions(action,r);if(/^mt[1-5]$/.test(key))el('p','Grille d’évaluation : pages 2–3 du PDF original.',card).className='v742-caption';}
    if(source){const a=el('a','Ouvrir la source Canva',action);a.href=source;a.target='_blank';a.rel='noopener noreferrer';}
    const details=el('details',null,card);el('summary',r?'Déposer une nouvelle version':'Importer le PDF original',details);
    el('p','PDF de 20 Mo maximum. Les versions précédentes sont conservées.',details);
    const input=el('input',null,el('label','Fichier PDF',details));input.type='file';input.accept='application/pdf,.pdf';
    button(details,r?'Enregistrer la nouvelle version':'Déposer le PDF',async()=>{
     const f=input.files?.[0];if(!f)throw Error('Sélectionne le document original.');
     if(!confirm('Déposer « '+f.name+' » dans « '+title+' » ?'))return;
     try{await v812Upload(s,key,f,live,(a,b)=>{if(live())info.textContent='Dépôt sécurisé… '+a+'/'+b;});if(live()){await reload();notice('PDF original enregistré et vérifié.');}}
     catch(e){if(live())info.textContent='Dépôt non terminé : '+e.message+' La version existante reste inchangée.';throw e;}
    });
    if(rows.length>1){const history=el('details',null,card);el('summary','Versions précédentes (4 dernières au maximum)',history);for(const old of rows.slice(1)){const line=el('div',null,history);el('p',old.file_name+' · '+v742Timestamp(old.published_at),line);actions(line,old);}}
   }
  }catch(e){if(live()&&mine===seq){list.replaceChildren();status.textContent='Bibliothèque indisponible : '+e.message;}}
 }
 button(c,'Actualiser les référentiels',reload);await reload();
}
