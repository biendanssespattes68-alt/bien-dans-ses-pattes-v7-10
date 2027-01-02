'use strict';
// Private BDSP support pocket. Only the current owner/structure/tab may retain verified PDF bytes.
// No persistent browser cache, IndexedDB, localStorage, or automatic sending.
const v846MaxBytes=32*1024*1024,v846MaxFiles=20;
let v846ScopeKey=null,v846Files=new Map(),v846Revision=0;
const v846OpenUrls=new Set();
let v848CoverWindow=null;
function v846Key(s){return session?.user?.id&&v812CanUse(s)&&v743ValidId(s.id)&&$('space').value===s.slug?[session.user.id,s.id,v821Epoch].join('|'):null;}
function v846Reset(){
 v846Revision++;v846Files.clear();v846ScopeKey=null;
 if(v848CoverWindow&&!v848CoverWindow.closed)v848CoverWindow.close();v848CoverWindow=null;
 for(const url of v846OpenUrls)URL.revokeObjectURL(url);v846OpenUrls.clear();
}
function v846Scope(s){const k=v846Key(s);if(k!==v846ScopeKey){v846Reset();v846ScopeKey=k;}return k;}
function v846Check(s,live,revision=v846Revision){
 if(!live()||!v846ScopeKey||v846ScopeKey!==v846Key(s)||revision!==v846Revision)throw Error('Compte ou structure changé : pochette non disponible.');
}
function v846Size(list=[...v846Files.values()]){return list.reduce((n,x)=>n+x.file.size,0);}
// Reuse only the exact verified PDF in this account and session.
function v846Cached(s,row,live){
 if(!live()||!v846ScopeKey||v846ScopeKey!==v846Key(s)||!v812ValidRow(row,s,row?.doc_key))return null;
 const item=v846Files.get(row.doc_key);
 return item&&item.row.id===row.id&&item.row.sha256===row.sha256&&item.file.name===row.file_name&&item.file.size===row.size_bytes?item.file:null;
}
function v846Fit(row){const prior=v846Files.get(row.doc_key);return v846Files.size+(prior?0:1)<=v846MaxFiles&&v846Size()-(prior?.file.size||0)+row.size_bytes<=v846MaxBytes;}
async function v846Prepare(s,doc,row,live,progress=()=>{}){
 v846Check(s,live);if(!doc||typeof doc.title!=='string'||!doc.title.trim()||doc.title.length>180||doc.doc_key!==row?.doc_key||!v812ValidRow(row,s,row.doc_key))throw Error('Document hors périmètre.');
 const prior=v846Files.get(row.doc_key);if(v846Cached(s,row,live))return prior;
 if(!v846Fit(row))throw Error('Pochette limitée à 20 fichiers et 32 Mo. Retire un support ou télécharge-le séparément.');
 const rev=v846Revision;const active=()=>live()&&v846Key(s)===v846ScopeKey&&rev===v846Revision;
 const file=await v812File(s,row,active,progress);v846Check(s,live,rev);
 if(file.size!==row.size_bytes||file.name!==row.file_name||!v846Fit(row))throw Error('PDF non confirmé ou pochette pleine.');
 const item=Object.freeze({title:doc.title,row:Object.freeze({...row}),file});v846Files.set(row.doc_key,item);return item;
}
const v846Plain=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function v846Matches(needle,...values){const body=v846Plain(values.join(' '));return v846Plain(needle).split(/\s+/).filter(Boolean).every(x=>body.includes(x));}
function v846Filename(name,i){
 const base=String(name).replace(/\.pdf$/i,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9_-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,110)||'support';
 return String(i+1).padStart(2,'0')+'_'+base+'.pdf';
}
function v846Zip(entries){
 // Uncompressed ZIP: preserve exact checked bytes. ASCII safe names, no directory entries.
 if(!Array.isArray(entries)||!entries.length||entries.length>v846MaxFiles||entries.some(e=>!/^[0-9A-Za-z_-]+\.pdf$/.test(e.name)||!(e.data instanceof Uint8Array)||e.data.length<5||e.data.length>v812Max||new TextDecoder().decode(e.data.subarray(0,5))!=='%PDF-')||entries.reduce((n,e)=>n+e.data.length,0)>v846MaxBytes||new Set(entries.map(e=>e.name)).size!==entries.length)throw Error('Pochette ZIP invalide.');
 const parts=[],central=[];let pos=0,centralSize=0;const te=new TextEncoder();
 for(const e of entries){const name=te.encode(e.name),crc=v832Crc(e.data),size=e.data.length;
  const head=new Uint8Array(30),h=new DataView(head.buffer);h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,33,true);h.setUint32(14,crc,true);h.setUint32(18,size,true);h.setUint32(22,size,true);h.setUint16(26,name.length,true);parts.push(head,name,e.data);
  const ch=new Uint8Array(46),d=new DataView(ch.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,size,true);d.setUint32(24,size,true);d.setUint16(28,name.length,true);d.setUint32(42,pos,true);central.push(ch,name);centralSize+=ch.length+name.length;pos+=head.length+name.length+size;
 }
 const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,entries.length,true);d.setUint16(10,entries.length,true);d.setUint32(12,centralSize,true);d.setUint32(16,pos,true);
 return new Blob([...parts,...central,end],{type:'application/zip'});
}
function v846Open(s,item,live){
 v846Check(s,live);if(v846Files.get(item.row.doc_key)!==item)throw Error('Support retiré de la pochette.');
 const popup=window.open('about:blank','_blank');if(!popup){v812SaveFile(item.file);return;}
 popup.opener=null;const url=URL.createObjectURL(item.file);v846OpenUrls.add(url);popup.location.href=url;
 setTimeout(()=>{URL.revokeObjectURL(url);v846OpenUrls.delete(url);},120000);
}
async function v846DownloadZip(s,live){
 v846Check(s,live);const rev=v846Revision,items=[...v846Files.values()];if(!items.length)throw Error('Prépare au moins un support.');
 const entries=[];for(let i=0;i<items.length;i++){
  const item=items[i];v846Check(s,live,rev);
  const bytes=new Uint8Array(await item.file.arrayBuffer());v846Check(s,live,rev);
  if(await v812Sha(bytes)!==item.row.sha256)throw Error('Empreinte du PDF non conforme.');
  v846Check(s,live,rev);entries.push({name:v846Filename(item.file.name,i),data:bytes});
 }
 if(items.some(x=>v846Files.get(x.row.doc_key)!==x))throw Error('Pochette modifiée. Recommence le téléchargement.');
 const zip=v846Zip(entries);v846Check(s,live,rev);v832Download(zip,'Pochette-terrain-BDSP-'+new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'})+'.zip');
}
// A separate branded print cover; never modify, replace or impersonate the source PDF.
function v848CoverCourse(key){
 const match=/^course_(instructeur|traceur|educateur)_[0-9a-f]{32}$/.exec(String(key||''));
 return match?{instructeur:'Formation instructeur en mantrailing ludique',traceur:'Formation traceur en mantrailing',educateur:'Formation éducateur canin'}[match[1]]:null;
}
function v848Cover(s,title,row,live){
 v846Check(s,live);
 const course=v848CoverCourse(row?.doc_key);
 if(!course||!v812ValidRow(row,s,row.doc_key)||typeof title!=='string'||!title.trim()||title.length>180)throw Error('Page de garde réservée aux supports de formation BDSP.');
 // Embed the already loaded structure logo when possible, including on the terrain.
 const logoUrl=new URL('bdsp.jpg',location.href).href,loaded=$('logo');
 let logoSrc=logoUrl;
 try{if(loaded?.src===logoUrl&&loaded.complete&&loaded.naturalWidth>0){
  const canvas=document.createElement('canvas'),ratio=Math.min(1,800/Math.max(loaded.naturalWidth,loaded.naturalHeight));
  canvas.width=Math.max(1,Math.round(loaded.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(loaded.naturalHeight*ratio));
  canvas.getContext('2d').drawImage(loaded,0,0,canvas.width,canvas.height);logoSrc=canvas.toDataURL('image/jpeg',.92);
 }}catch{/* If the logo cannot be embedded, the same-origin file is used. */}
 const w=window.open('about:blank','_blank');if(!w)throw Error('Autorise les fenêtres contextuelles pour la page de garde.');
 if(v848CoverWindow&&!v848CoverWindow.closed)v848CoverWindow.close();v848CoverWindow=w;w.opener=null;
 const d=w.document;d.documentElement.lang='fr';d.title='Page de garde BDSP — '+title;
 const make=(tag,value,parent)=>{const node=d.createElement(tag);if(value!=null)node.textContent=value;parent.appendChild(node);return node;};
 const meta=make('meta',null,d.head);meta.name='viewport';meta.content='width=device-width, initial-scale=1';
 make('style',`*{box-sizing:border-box}body{margin:0;background:#f1f3f1;color:#23372c;font:16px/1.5 system-ui,sans-serif}.controls{max-width:210mm;margin:12px auto;padding:12px 18px;background:#fff;border-radius:8px;display:flex;flex-wrap:wrap;align-items:center;gap:12px}.controls p{margin:0;flex:1;min-width:170px}.controls button{font:inherit;padding:12px 18px;border:0;border-radius:6px;color:white;background:#315d42;cursor:pointer}.controls button:disabled{opacity:.55}.sheet{background:white;max-width:210mm;min-height:265mm;margin:12px auto;padding:clamp(22px,6vw,23mm);display:flex;flex-direction:column;justify-content:space-between;gap:24px;border-top:8px solid #315d42;overflow-wrap:anywhere}.brand{border-bottom:1px solid #c8d3c8;padding-bottom:24px}.brand img{display:block;width:130px;height:130px;object-fit:contain;object-position:left center}.brand p{margin:8px 0 0;font-weight:600}.course{font-size:15px;letter-spacing:.03em;color:#315d42;font-weight:650}h1{font-size:clamp(26px,5vw,36px);line-height:1.2;margin:16px 0;font-weight:750}.details{border-top:1px solid #c8d3c8;padding-top:20px;font-size:14px}.details p{margin:7px 0}.note{font-size:12px;color:#535d56}@page{size:A4;margin:13mm}@media print{body{background:white}.controls{display:none!important}.sheet{width:100%;max-width:none;min-height:267mm;margin:0;padding:16mm 13mm;border-top:5px solid #315d42;break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}h1{font-size:30px}}`,d.head);
 const controls=make('div',null,d.body);controls.className='controls';const status=make('p','Page de garde séparée, à placer avant le PDF original.',controls);status.setAttribute('role','status');
 const print=make('button','Imprimer / enregistrer en PDF',controls);print.type='button';print.disabled=true;
 const sheet=make('main',null,d.body);sheet.className='sheet';
 const brand=make('header',null,sheet);brand.className='brand';const img=make('img',null,brand);img.alt='Logo Bien dans ses pattes';
 make('p','Bien dans ses pattes · Centre de formation',brand);
 const middle=make('section',null,sheet);make('p',course,middle).className='course';make('h1',title,middle);make('p','Support pédagogique',middle);
 const details=make('footer',null,sheet);details.className='details';make('p','Document associé : '+row.file_name,details);make('p','Version du '+new Date(row.published_at).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}),details);
 make('p','Page de garde indépendante. Le PDF original reste inchangé.',details).className='note';
 img.onload=()=>{print.disabled=false;};img.onerror=()=>{print.disabled=true;status.textContent='Logo indisponible : reconnecte-toi puis rouvre la page de garde.';};img.src=logoSrc;
 print.onclick=()=>{if(v848CoverWindow!==w||!v846ScopeKey||v846ScopeKey!==v846Key(s)){status.textContent='Session terminée : rouvre la page depuis ton compte.';print.disabled=true;return;}w.focus();w.print();};
}
function v846Mount(parent,s,live,compact=false){
 if(!v846Scope(s))return {refresh:()=>{}};
 const box=el('details',null,parent);box.className='card v846-pocket';box.id='v846-pocket';box.open=!compact;
 const summary=el('summary','Pochette terrain',box),target=el('div',null,box);
 let search='';
 function filterList(list,count,query){
  search=query.value;let visible=0;
  for(const line of list.querySelectorAll('.v846-support')){
   const match=v846Matches(search,line.dataset.search);line.hidden=!match;if(match)visible++;
  }
  count.textContent=visible+' support(s) affiché(s)';
 }
 function refresh(){
  if(!live()||v846Key(s)!==v846ScopeKey)return;
  const items=[...v846Files.values()];summary.textContent='Pochette terrain · '+items.length+' support(s)';target.replaceChildren();
  el('p','Précharge tes PDF quand le réseau fonctionne. Ils restent consultables dans cette session même sans connexion ; fermeture, actualisation, changement de structure ou déconnexion vident la pochette.',target).className='v742-caption';
  if(compact&&typeof v815Open==='function')button(target,'Accéder à Mes formations',()=>{v846Check(s,live);return v815Open(s);});
  if(!items.length){el('p',compact?'Prépare tes supports dans Mes formations avant la séance.':'Ajoute un support depuis les fiches ci-dessous, ou prépare les PDF instructeur et traceur en un clic.',target);return;}
  el('p',(v846Size()/1048576).toFixed(1).replace('.',',')+' Mo · versions vérifiées lors du chargement.',target).className='v742-caption';
  const actions=el('div',null,target);actions.className='v812-actions';
  button(actions,'Télécharger la pochette ZIP',async()=>{await v846DownloadZip(s,live);notice('ZIP téléchargé. Décompresse-le sur ton appareil avant de partir.');});
  button(actions,'Vider la pochette',()=>{v846Check(s,live);v846Files.clear();v846Revision++;for(const url of v846OpenUrls)URL.revokeObjectURL(url);v846OpenUrls.clear();refresh();});
  el('p','Le ZIP et les PDF téléchargés restent sur ton appareil après déconnexion : utilise un téléphone privé et supprime les copies si nécessaire.',target).className='v742-caption';
  const query=field(target,'Rechercher dans la pochette',search,'search');query.placeholder='Titre ou nom du PDF';
  const count=el('p','',target);count.className='v742-caption';count.setAttribute('role','status');
  const list=el('div',null,target);
  query.oninput=()=>filterList(list,count,query);
  for(const item of items){
   const line=el('div',null,list);line.className='v846-support';line.dataset.search=item.title+' '+item.file.name;el('strong',item.title,line);el('p',item.file.name+' · '+v742Timestamp(item.row.published_at),line).className='v742-caption v846-file';
   const b=el('div',null,line);b.className='v812-actions';
   button(b,'Ouvrir hors connexion',()=>v846Open(s,item,live));
   if(v848CoverCourse(item.row.doc_key))button(b,'Page de garde BDSP',()=>{v846Check(s,live);if(v846Files.get(item.row.doc_key)!==item)throw Error('Support retiré.');v848Cover(s,item.title,item.row,live);});
   button(b,'Télécharger ce PDF',()=>{v846Check(s,live);if(v846Files.get(item.row.doc_key)!==item)throw Error('Support retiré.');v812SaveFile(item.file);});
   button(b,'Retirer',()=>{v846Check(s,live);v846Files.delete(item.row.doc_key);v846Revision++;refresh();});
  }
  filterList(list,count,query);
 }
 refresh();return {refresh};
}
