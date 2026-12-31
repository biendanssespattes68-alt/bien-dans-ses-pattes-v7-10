'use strict';
// Cloud inbox contains the original bytes until an authorized user assigns
// them to a confirmed training record. Legacy CacheStorage is only a staging area.
const v819Table='gpx_inbox_v819';
const v819Fields='id,space_id,owner_user_id,file_name,file_hash,byte_size,received_at';
function v819Context(s){
 const uid=session?.user?.id;
 if(!uid||s?.role!=='admin'||$('space').value!==s.slug)throw Error('Connexion administrateur à la structure requise.');
 return {s,uid,check(){if(session?.user?.id!==uid||$('space').value!==s.slug||!spaces.some(x=>x.id===s.id&&x.role==='admin'))throw Error('La connexion ou la structure a changé.');}};
}
function v819Scope(ctx){return 'space_id=eq.'+ctx.s.id+'&owner_user_id=eq.'+ctx.uid;}
function v819Valid(ctx,r){return !!r&&r.space_id===ctx.s.id&&r.owner_user_id===ctx.uid&&/^[0-9a-f-]{36}$/.test(r.id)&&/^[0-9a-f]{64}$/.test(r.file_hash)&&typeof r.file_name==='string'&&Number.isInteger(r.byte_size)&&r.byte_size>0&&r.byte_size<=2000000;}
async function v819Rows(s){
 const ctx=v819Context(s),rows=[];
 for(let offset=0;;offset+=100){
  ctx.check();const page=await api(v819Table+'?'+v819Scope(ctx)+'&select='+v819Fields+'&order=received_at.desc,id.asc&limit=100&offset='+offset);
  ctx.check();if(!Array.isArray(page)||page.some(r=>!v819Valid(ctx,r)))throw Error('Réception GPX incohérente.');
  rows.push(...page);if(page.length<100)return rows;
 }
}
const v819Kind=n=>/(dog|chien|bin[oô]me)/i.test(n)?'dog':/(runner|traceur)/i.test(n)?'runner':'';
function v819BytesToBase64(bytes){let str='';for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(str);}
function v819Base64ToBytes(value){return Uint8Array.from(atob(value),c=>c.charCodeAt(0));}
async function v819Hash(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
function v819Parse(xml){const a=parseGPX(xml);if(a.points.length>30000)throw Error('GPX limité à 30 000 points.');return a;}
async function v819Import(s,file){
 const ctx=v819Context(s);
 if(!file?.name||file.name.length>255||/[\x00-\x1f\x7f]/.test(file.name)||!file.name.toLowerCase().endsWith('.gpx')||!file.size||file.size>2000000)throw Error('Choisis un fichier GPX valide de 2 Mo maximum.');
 const bytes=new Uint8Array(await file.arrayBuffer());const parsed=v819Parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 const hash=await v819Hash(bytes);ctx.check();
 const url=v819Table+'?on_conflict=space_id,owner_user_id,file_hash&select='+v819Fields;
 const payload={space_id:s.id,file_name:file.name,file_hash:hash,byte_size:bytes.length,content_base64:v819BytesToBase64(bytes)};
 // A retry or duplicate share is harmless: the unique key is verified below.
 await api(url,'POST',payload,'resolution=ignore-duplicates,return=representation');ctx.check();
 const rows=await api(v819Table+'?'+v819Scope(ctx)+'&file_hash=eq.'+hash+'&select='+v819Fields);
 ctx.check();if(!Array.isArray(rows)||rows.length!==1||!v819Valid(ctx,rows[0])||rows[0].file_hash!==hash||rows[0].byte_size!==bytes.length)throw Error('La sauvegarde en ligne n’a pas été confirmée.');
 return {row:rows[0],parsed};
}
async function v819File(s,row){
 const ctx=v819Context(s);if(!v819Valid(ctx,row))throw Error('Fichier hors périmètre.');
 const rows=await api(v819Table+'?'+v819Scope(ctx)+'&id=eq.'+row.id+'&select='+v819Fields+',content_base64');
 ctx.check();if(!Array.isArray(rows)||rows.length!==1||!v819Valid(ctx,rows[0])||rows[0].file_hash!==row.file_hash)throw Error('Fichier indisponible : actualise la réception.');
 const bytes=v819Base64ToBytes(rows[0].content_base64);if(bytes.length!==row.byte_size||await v819Hash(bytes)!==row.file_hash)throw Error('Contrôle d’intégrité GPX échoué.');
 ctx.check();return new File([bytes],rows[0].file_name,{type:'application/gpx+xml'});
}
async function v819Remove(s,row){
 const ctx=v819Context(s);if(!v819Valid(ctx,row))throw Error('Fichier hors périmètre.');
 const rows=await api(v819Table+'?'+v819Scope(ctx)+'&id=eq.'+row.id+'&file_hash=eq.'+row.file_hash+'&select=id','DELETE');
 ctx.check();if(!Array.isArray(rows)||rows.length>1||rows.some(r=>r.id!==row.id))throw Error('Retrait non confirmé.');
 // A zero-row delete is safe if a second device already removed the same file.
}
async function v819Local(){
 if(!('caches' in window))return [];
 const cache=await caches.open('gpx-inbox-v1'),keys=await cache.keys();
 return keys.map(key=>({cache,key}));
}
async function v819SyncLocal(s,automatic=false){
 const ctx=v819Context(s),local=await v819Local();ctx.check();
 if(!local.length)return {done:0,errors:[]};
 if(!(automatic&&v821AutoScope(s))&&!confirm('Enregistrer '+local.length+' fichier(s) de cet appareil dans la structure « '+(names[s.slug]||s.name)+' » avec ton compte ?'))return {done:0,errors:[],cancelled:true};
 let done=0;const errors=[];
 for(const {cache,key} of local){
  let name='GPX';
  try{
   ctx.check();const r=await cache.match(key);if(!r)continue;
   name=decodeURIComponent(r.headers.get('X-GPX-Name')||'piste.gpx');
   const file=new File([await r.blob()],name,{type:'application/gpx+xml'});
   await v819Import(s,file);ctx.check();await cache.delete(key);done++;
  }catch(e){errors.push(name+' : '+e.message);try{ctx.check();}catch{break;}}
 }
 return {done,errors};
}
function v819SyncMessage(result){return result.cancelled?'Synchronisation annulée. Aucun fichier supprimé.':result.done+' fichier(s) confirmé(s) en ligne.'+(result.errors.length?' Restés sur cet appareil : '+result.errors.join(' ; '):'');}
async function v819Nav(b,s,g){
 try{
  const [rows,local]=await Promise.all([v819Rows(s),v819Local().catch(()=>[])]);
  if(g===generation&&b.isConnected)b.textContent='Réception GPX ('+rows.length+(local.length?' + '+local.length+' à synchroniser':'')+')';
 }catch{if(g===generation&&b.isConnected)b.textContent='Réception GPX (à actualiser)';}
}
async function v819Reception(c,s,g){
 const ctx=v819Context(s),live=()=>g===generation&&c.isConnected&&current==='Réception GPX'&&session?.user?.id===ctx.uid;
 el('p','Boîte de réception sécurisée en ligne — retrouve tes fichiers sur tous tes appareils avec le même compte et la même structure.',c);
 if(v815TrailCanUse(s)){button(c,'Mon propre binôme — Thalia ou Charlotte',()=>v815TrailOpen(s,true)).className='v812-primary';button(c,'Mes pistes personnelles existantes',()=>v815TrailOpen(s));}
 const settings=el('div',null,c);settings.className='card';
 el('h3','Partage et affectation nominative',settings);
 el('p','Les paires Dog/Runner au nom exact du binôme et à la date de la séance sont affectables si la présence et les tracés concordent. Les autres restent en attente; aucune présence ni aucun forfait n’est modifié.',settings);
 button(settings,'Analyser et affecter les paires reconnues',async()=>{if(!live())return;const r=await v821Process(s,false);if(live()){await refresh();notice(v821ProcessMessage(r));}});
 if(v821Trusted){
  const enabled=v821AutoScope(s);
  button(settings,enabled?'Désactiver le partage automatique':'Activer le partage automatique pour cette structure',async()=>{
   if(!live())return;
   if(!enabled&&!confirm('Sur cet appareil privé, envoyer les prochains GPX partagés vers '+(names[s.slug]||s.name)+' et affecter les paires certaines sans confirmation ?'))return;
   if(!enabled&&(await v819Local()).length){const x=await v819SyncLocal(s);if(x.cancelled||x.errors.length){notice(v819SyncMessage(x));return;}}
   ctx.check();await v821AutoSet(s,!enabled);await render();
  });
 }else el('p','Pour automatiser les prochains partages, active « Rester connecté » lors de ta prochaine connexion sur cet appareil privé.',settings);
 const box=el('div',null,c);box.className='card';
 const input=field(box,'Importer des fichiers GPX','','file');input.multiple=true;input.accept='.gpx,application/gpx+xml';
 const drop=el('div','Glisser-déposer les fichiers GPX ici (ou utiliser le sélecteur).',box);drop.className='v824-drop';
 const pendingDrop=el('p','',box);let dropped=[];
 drop.addEventListener('dragover',e=>{e.preventDefault();drop.dataset.dragging='true';});
 drop.addEventListener('dragleave',()=>{drop.dataset.dragging='false';});
 drop.addEventListener('drop',e=>{e.preventDefault();drop.dataset.dragging='false';if(!live()||busy)return;dropped=Array.from(e.dataTransfer?.files||[]);input.value='';pendingDrop.textContent=dropped.length+' fichier(s) sélectionné(s).';});
 input.addEventListener('change',()=>{dropped=[];pendingDrop.textContent='';});
 button(box,'Importer et sauvegarder en ligne',async()=>{
  if(!live())return;const files=dropped.length?dropped:Array.from(input.files||[]);if(!files.length)throw Error('Sélectionne un ou plusieurs GPX.');
  let count=0;const errors=[];
  for(const file of files){try{ctx.check();await v819Import(s,file);count++;}catch(e){errors.push(file.name+' : '+e.message);}}
  if(live()){if(v821AutoScope(s)&&!errors.length){const r=await v821Process(s,true);errors.push(...r.errors);await refresh();notice(count+' fichier(s) confirmé(s). '+v821ProcessMessage(r));return;}if(!errors.length)await render();else await refresh();notice(count+' fichier(s) confirmé(s) en ligne.'+(errors.length?' Non sauvegardés : '+errors.join(' ; '):''));}
 });
 const localBox=el('div',null,c),list=el('div',null,c);let seq=0;
 button(c,'Actualiser les tracés en ligne',()=>refresh());
 button(c,'Créer une nouvelle fiche pédagogique',async()=>{if(!live())return;current='Suivi pédagogique';await render();const b=Array.from($('content').querySelectorAll('button')).find(b=>b.textContent==='Nouvelle piste');if(b){busy=false;b.click();}});
 button(c,'Affecter à une fiche existante',()=>{current='Suivi pédagogique';return render();});
 async function refresh(){
  const mine=++seq;const active=()=>live()&&mine===seq;
  const local=await v819Local().catch(()=>[]);if(!active())return;
  localBox.replaceChildren();
  if(local.length){
   el('strong',local.length+' fichier(s) reçu(s) sur cet appareil, pas encore sauvegardé(s) en ligne.',localBox);
   el('p','Vérifie la structure ci-dessus puis synchronise. Les fichiers locaux ne seront retirés qu’après confirmation de leur sauvegarde.',localBox);
   button(localBox,'Synchroniser les GPX reçus',async()=>{const result=await v819SyncLocal(s);if(live()){await render();notice(v819SyncMessage(result));}});
  }
  list.replaceChildren();el('p','Chargement des fichiers en ligne…',list);
  let rows;try{rows=await v819Rows(s);}catch(e){if(active()){list.replaceChildren();el('p','Impossible de vérifier la réception en ligne : '+e.message,list);}return;}
  if(!active())return;
  list.replaceChildren();el('h3',rows.length+' fichier(s) sauvegardé(s) en attente',list);
  if(!rows.length)el('p','Aucun fichier en attente dans cette structure.',list);
  if(typeof v833Pairs==='function')for(const group of v833Pairs(rows)){
   const pair=el('section',null,list);pair.className='card';const own=v833OwnDog(s,group);
   el('strong','Paire GPX · '+group.name+' · '+v742Date(group.date),pair);
   el('p',group.dog[0].file_name+' / '+group.runner[0].file_name,pair);
   button(pair,own?'Préparer ma piste avec '+own:'Préparer cette paire',()=>{if(active())return v833Start(s,{dog:group.dog[0],runner:group.runner[0]},group);}).className='v812-primary';
  }
  for(const row of rows){
   const card=el('div',null,list);card.className='card';
   el('strong',row.file_name,card);const kind=v819Kind(row.file_name);el('p',(kind==='dog'?'Binôme':kind==='runner'?'Traceur':'À identifier')+' · '+Math.ceil(row.byte_size/1024)+' Ko · sauvegardé le '+new Date(row.received_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'}),card);
   if(typeof v833Start==='function'){
    const parsedName=v821Name(row.file_name),side=select(card,'Type de tracé',[['','Choisir'],['dog','Binôme'],['runner','Traceur']]);side.value=parsedName?.kind||kind||'';
    button(card,'Préparer une fiche avec ce GPX',()=>{if(!active())return;if(!side.value)throw Error('Choisis le type du GPX.');return v833Start(s,{[side.value]:row},parsedName);});
   }
   button(card,'Voir les mesures',async()=>{const f=await v819File(s,row);const a=v819Parse(await f.text());if(active())el('p',Math.round(a.distance)+' m · '+(a.duration===null?'durée inconnue':formatGPXDuration(a.duration))+' · '+(Number.isFinite(a.start)?new Date(a.start).toLocaleString('fr-FR',{timeZone:'Europe/Paris'}):'Date inconnue'),card);});
   button(card,'Télécharger le GPX original',async()=>{const f=await v819File(s,row);if(!active())return;const u=URL.createObjectURL(f),a=el('a',null,card);a.href=u;a.download=f.name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);});
   button(card,'Retirer de la boîte',async()=>{if(!confirm('Retirer définitivement ce fichier en attente ? Les fiches déjà enregistrées ne sont pas modifiées.'))return;await v819Remove(s,row);if(live())await render();});
  }
 }
 if(v821AutoScope(s)&&!busy){
  busy=true;
  try{const sync=await v819SyncLocal(s,true);if(live()){const result=await v821Process(s,true);if(live()&&(sync.done||sync.errors.length||result.done||result.errors.length))notice(v819SyncMessage(sync)+' '+v821ProcessMessage(result));}}
  catch(e){if(live())notice(e.message);}
  finally{busy=false;}
 }
 await refresh();
 // Recheck on tab focus, without polling or altering any open editor.
 const focus=()=>{if(!live()){window.removeEventListener('focus',focus);return;}if(!busy)void refresh().catch(e=>{if(live())notice(e.message);});};
 window.addEventListener('focus',focus);
}

