'use strict';
async function galleryStorage(path,method='GET',file,live=()=>true){
 if(!live())throw Error('Contexte modifié');
 await api('spaces?select=id&limit=1');
 if(!live())throw Error('Contexte modifié');
 const r=await fetch(URLBASE+'/storage/v1/object/'+(method==='GET'?'authenticated/':'')+'mantrailing-media/'+path.split('/').map(encodeURIComponent).join('/'),{method,headers:{apikey:KEY,Authorization:'Bearer '+session.access_token,...(file?{'Content-Type':file.type,'x-upsert':'false'}:{})},body:file,cache:'no-store'});
 if(!r.ok)throw Error('Stockage : '+r.status+' '+(await r.text()).slice(0,200));return method==='GET'?r.blob():null;
}
function galleryReleasePreview(parent){for(const p of parent.querySelectorAll('.gallery-preview')){if(p.dataset.url)URL.revokeObjectURL(p.dataset.url);p.remove();}}
function galleryOpen(parent,m,download){if(m.withdrawn_at)return;button(parent,'Consulter',async()=>{const blob=await galleryStorage(m.file_path);if(!parent.isConnected)return;const url=URL.createObjectURL(blob);const old=parent.querySelector('.gallery-preview');if(old){URL.revokeObjectURL(old.dataset.url);old.remove()}const box=el('div',null,parent);box.className='gallery-preview';box.dataset.url=url;const v=el(m.media_type==='video'?'video':'img',null,box);v.src=url;v.alt=m.title||'Photo';if(m.media_type==='video'){v.controls=true;v.playsInline=true}button(box,'Fermer',()=>{URL.revokeObjectURL(url);box.remove()});if(download)button(box,'Télécharger',()=>{const a=el('a',null,box);a.href=url;a.download=m.original_filename||'media';a.click();a.remove()})});}
// A batch keeps its UUIDs on retry; one upload at a time avoids bursts and excessive memory.
function galleryBatchForm(card,s,g,a,admin,clients,refresh){
 const upload=el('div',null,card);
 const input=field(upload,'Photos ou vidéos','','file');
 input.multiple=true;
 input.accept='image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/webm';
 el('p','Sélection multiple : Ctrl+A pour tout sélectionner dans un dossier, ou Ctrl / Maj pour choisir plusieurs fichiers. 50 Mo maximum par fichier.',upload);
 const title=field(upload,'Titre facultatif (pour toute la sélection)');
 const client=admin&&a.visibility==='private'?select(upload,'Destinataire',[['','Administrateur uniquement'],...clients.map(x=>[x.id,x.firstname+' '+x.lastname])]):null;
 const uid=session.user.id,autoApprove=admin&&uid===v743Owner;
 if(autoApprove)el('p','Tes dépôts sont approuvés automatiquement après enregistrement du fichier.',upload);
 const live=()=>upload.isConnected&&g===generation&&session?.user?.id===uid&&$('space').value===s.slug&&a.space_id===s.id;
 const progress=el('progress',null,upload);progress.hidden=true;progress.max=1;progress.value=0;
 const status=el('p','',upload);status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const errors=el('ul',null,upload);errors.style.overflowWrap='anywhere';
 let entries=[],started=false;
 input.addEventListener('change',()=>{
   entries=Array.from(input.files,f=>({file:f,id:crypto.randomUUID(),done:false,attempted:false,metadata:false,error:''}));
   status.textContent=entries.length+' fichier(s) sélectionné(s).';errors.replaceChildren();
 });
 const submit=button(upload,'Déposer les fichiers',async()=>{
   if(!entries.length)throw Error('Choisis un ou plusieurs fichiers');
   if(!live())throw Error('Contexte modifié');
   started=true;
   // Freeze selected audience and labels for safe retries of this specific batch.
   input.disabled=true;title.disabled=true;if(client)client.disabled=true;
   const recipient=client?.value||null;
   const caption=title.value.trim();
   progress.hidden=false;progress.max=entries.length;
   let processed=entries.filter(e=>e.done).length;
   progress.value=processed;
   errors.replaceChildren();
   for(const e of entries){
     if(e.done)continue;
     if(!live())return;
     const f=e.file,path=[s.id,a.id,uid,e.id].join('/');
     status.textContent='Import '+(processed+1)+' / '+entries.length+' : '+f.name;
     try{
       if(!f.size||f.size>52428800)throw Error('Fichier vide ou supérieur à 50 Mo');
       if(!input.accept.split(',').includes(f.type))throw Error('Format non accepté');
       const payload={id:e.id,space_id:s.id,album_id:a.id,title:caption?(entries.length===1?caption:caption+' — '+f.name):f.name,media_type:f.type.startsWith('video/')?'video':'photo',storage_type:'supabase',file_path:path,mime_type:f.type,original_filename:f.name,file_size:f.size,...(recipient?{client_id:recipient,share_with_client:true}:{})};
       if(!e.metadata){
         if(e.attempted){
           const existing=await api('media_files?id=eq.'+e.id+'&space_id=eq.'+s.id+'&album_id=eq.'+a.id);
           if(!live())return;
           if(existing.length){
             const m=existing[0];
             if(m.file_path!==path||m.original_filename!==f.name||Number(m.file_size)!==f.size||(m.client_id||null)!==recipient)throw Error('Dépôt existant incompatible');
             e.metadata=true;
           }
         }
         if(!e.metadata){
           e.attempted=true;await api('media_files','POST',payload);
           if(!live())return;
           e.metadata=true;
         }
       }
       try{await galleryStorage(path,'POST',f,live)}
       catch(error){
         if(!live())return;
         // An interrupted response may follow a successful upload. Verify bytes before accepting.
         let stored;try{stored=await galleryStorage(path,'GET',undefined,live)}catch{throw error}
         if(!live())return;
         if(stored.size!==f.size||await v819Hash(new Uint8Array(await stored.arrayBuffer()))!==await v819Hash(new Uint8Array(await f.arrayBuffer())))throw error;
       }
       if(!live())return;
       if(autoApprove){
         const approved=await api('rpc/approve_own_gallery_upload_v826','POST',{p_space_id:s.id,p_album_id:a.id,p_media_id:e.id});
         if(!live())return;
         if(approved!==true)throw Error('Fichier déposé mais approbation automatique non confirmée. Réessaie.');
       }
       e.done=true;e.error='';
     }catch(error){if(!live())return;e.error=error.message||String(error);}
     processed++;progress.value=processed;
   }
   if(!live())return;
   const ok=entries.filter(e=>e.done).length;
   const failed=entries.filter(e=>!e.done);
   status.textContent=ok+' / '+entries.length+' fichier(s) enregistré(s).'+(failed.length?' '+failed.length+' échec(s). Réessayer les échecs sans redéposer les fichiers réussis.':autoApprove?' Dépôts approuvés automatiquement.':' Dépôts en attente de modération.');
   for(const e of failed)el('li',e.file.name+' : '+e.error,errors);
   if(failed.length){submit.textContent='Réessayer les échecs';finish.hidden=false;}
   else{submit.hidden=true;finish.hidden=false;finish.textContent='Voir les fichiers importés';}
 });
 const finish=button(upload,'Actualiser l’album',async()=>{
   if(started&&entries.some(e=>!e.done)&&!confirm('Certains fichiers n’ont pas été déposés. Quitter cette sélection ?'))return;
   await refresh();
 });finish.hidden=true;
}
async function gallery(c,s,g){
 const admin=s.role==='admin',scope='space_id=eq.'+s.id;const [albums,files,reports]=await Promise.all([api('media_albums?'+scope+'&order=created_at.desc'),api('media_files?'+scope+'&order=created_at.desc'),api('media_reports?order=created_at.desc')]);if(g!==generation)return;
 const refresh=()=>{galleryReleasePreview(c);return render();};const clients=admin?await api('clients?'+scope+'&active=eq.true&select=id,firstname,lastname&order=lastname'):[];if(g!==generation)return;
 if(admin){const f=el('div',null,c);f.className='card';el('h3','Créer un album',f);const title=field(f,'Titre'),vis=select(f,'Visibilité',[['members','Collectif'],['private','Privé']]);button(f,'Créer',async()=>{if(!title.value.trim())throw Error('Titre requis');await api('media_albums','POST',{space_id:s.id,title:title.value.trim(),visibility:vis.value,allow_member_uploads:vis.value==='members'});await refresh()})}
 for(const a of albums){const card=el('div',null,c);card.className='card';el('h3',a.title,card);el('p',(a.visibility==='private'?'Privé':'Collectif')+(a.active?'':' · Archivé'),card);
 if(admin){button(card,a.active?'Archiver':'Réactiver',async()=>{await api('media_albums?id=eq.'+a.id,'PATCH',{active:!a.active});await refresh()});button(card,a.allow_downloads?'Masquer le téléchargement':'Autoriser le téléchargement',async()=>{await api('media_albums?id=eq.'+a.id,'PATCH',{allow_downloads:!a.allow_downloads});await refresh()});if(a.visibility==='members')button(card,a.allow_member_uploads?'Fermer les dépôts':'Ouvrir les dépôts',async()=>{await api('media_albums?id=eq.'+a.id,'PATCH',{allow_member_uploads:!a.allow_member_uploads});await refresh()})}
 if(a.active&&(admin||a.allow_member_uploads&&a.visibility==='members'))galleryBatchForm(card,s,g,a,admin,clients,refresh);

 for(const m of files.filter(x=>x.album_id===a.id&&!x.withdrawn_at)){const item=el('div',null,card);item.className='gallery-item';el('strong',m.title,item);el('p',m.withdrawn_at?'Retiré':({pending:'En attente',approved:'Approuvé',rejected:'Refusé'}[m.moderation_status]||m.moderation_status),item);if(m.file_path&&m.storage_type==='supabase')galleryOpen(item,m,admin||a.allow_downloads);if(admin&&!m.withdrawn_at){if(m.moderation_status!=='approved')button(item,'Approuver',async()=>{await api('media_files?id=eq.'+m.id,'PATCH',{moderation_status:'approved',publication_authorized:a.visibility==='members'&&!m.client_id});await refresh()});if(m.moderation_status!=='rejected')button(item,'Refuser',async()=>{await api('media_files?id=eq.'+m.id,'PATCH',{moderation_status:'rejected',publication_authorized:false});await refresh()});button(item,'Retirer',async()=>{const reason=prompt('Motif du retrait');if(!reason?.trim())return;const withdrawn=await api('rpc/withdraw_gallery_media','POST',{p_media_id:m.id,p_reason:reason.trim()});if(withdrawn!==true)throw Error('Retrait non confirmé');galleryReleasePreview(item);item.remove();await refresh()})}if(!admin&&!reports.some(r=>r.media_id===m.id&&r.reported_by===session.user.id)){
 const reportBtn=el('button','Signaler',item);reportBtn.type='button';
 reportBtn.addEventListener('click',event=>{
  event.preventDefault();event.stopPropagation();
  if(item.querySelector('.gallery-report-form'))return;
  const form=el('form',null,item);form.className='gallery-report-form card';
  el('strong','Signaler ce média',form);
  const reason=field(form,'Motif du signalement');reason.required=true;reason.maxLength=500;
  const details=field(form,'Précisions (facultatif)');details.maxLength=2000;
  const actions=el('div',null,form);
  const send=el('button','Envoyer le signalement',actions);send.type='submit';
  const cancel=el('button','Annuler',actions);cancel.type='button';
  cancel.addEventListener('click',()=>form.remove());
  form.addEventListener('submit',async submitEvent=>{
   submitEvent.preventDefault();submitEvent.stopPropagation();
   const value=reason.value.trim();
   if(!value){notice('Indique le motif du signalement.');reason.focus();return;}
   send.disabled=true;cancel.disabled=true;
   try{
    await api('media_reports','POST',{media_id:m.id,reason:value,details:details.value.trim()||null},'return=minimal');
    notice('Signalement envoyé. Il est transmis à l’administrateur.');
    await refresh();
   }catch(error){notice('Échec du signalement : '+error.message);send.disabled=false;cancel.disabled=false;}
  });
  form.scrollIntoView({behavior:'smooth',block:'center'});reason.focus();
 });
}}
 }
 el('h3','Signalements',c);for(const r of reports.filter(r=>files.some(m=>m.id===r.media_id)||(!admin&&r.reported_by===session.user.id))){const card=el('div',null,c);card.className='card';el('p',r.reason+' · '+({pending:'En attente',resolved:'Traité',dismissed:'Classé'}[r.status]||r.status),card);if(admin&&r.status==='pending')for(const [status,label] of [['resolved','Marquer traité'],['dismissed','Classer']])button(card,label,async()=>{await api('media_reports?id=eq.'+r.id,'PATCH',{status});await refresh()})}notice('Galerie chargée. Limite : 50 Mo par fichier.');
}
