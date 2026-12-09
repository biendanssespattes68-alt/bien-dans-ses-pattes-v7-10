'use strict';
async function galleryStorage(path,method='GET',file){
 await api('spaces?select=id&limit=1');
 const r=await fetch(URLBASE+'/storage/v1/object/'+(method==='GET'?'authenticated/':'')+'mantrailing-media/'+path.split('/').map(encodeURIComponent).join('/'),{method,headers:{apikey:KEY,Authorization:'Bearer '+session.access_token,...(file?{'Content-Type':file.type,'x-upsert':'false'}:{})},body:file,cache:'no-store'});
 if(!r.ok)throw Error('Stockage : '+r.status+' '+(await r.text()).slice(0,200));return method==='GET'?r.blob():null;
}
function galleryOpen(parent,m,download){button(parent,'Consulter',async()=>{const blob=await galleryStorage(m.file_path);if(!parent.isConnected)return;const url=URL.createObjectURL(blob);const old=parent.querySelector('.gallery-preview');if(old){URL.revokeObjectURL(old.dataset.url);old.remove()}const box=el('div',null,parent);box.className='gallery-preview';box.dataset.url=url;const v=el(m.media_type==='video'?'video':'img',null,box);v.src=url;v.alt=m.title||'Photo';if(m.media_type==='video'){v.controls=true;v.playsInline=true}button(box,'Fermer',()=>{URL.revokeObjectURL(url);box.remove()});if(download)button(box,'Télécharger',()=>{const a=el('a',null,box);a.href=url;a.download=m.original_filename||'media';a.click();a.remove()})});}
async function gallery(c,s,g){
 const admin=s.role==='admin',scope='space_id=eq.'+s.id;const [albums,files,reports]=await Promise.all([api('media_albums?'+scope+'&order=created_at.desc'),api('media_files?'+scope+'&order=created_at.desc'),api('media_reports?order=created_at.desc')]);if(g!==generation)return;
 const refresh=()=>render();const clients=admin?await api('clients?'+scope+'&active=eq.true&select=id,firstname,lastname&order=lastname'):[];if(g!==generation)return;
 if(admin){const f=el('div',null,c);f.className='card';el('h3','Créer un album',f);const title=field(f,'Titre'),vis=select(f,'Visibilité',[['members','Collectif'],['private','Privé']]);button(f,'Créer',async()=>{if(!title.value.trim())throw Error('Titre requis');await api('media_albums','POST',{space_id:s.id,title:title.value.trim(),visibility:vis.value,allow_member_uploads:vis.value==='members'});await refresh()})}
 for(const a of albums){const card=el('div',null,c);card.className='card';el('h3',a.title,card);el('p',(a.visibility==='private'?'Privé':'Collectif')+(a.active?'':' · Archivé'),card);
 if(admin){button(card,a.active?'Archiver':'Réactiver',async()=>{await api('media_albums?id=eq.'+a.id,'PATCH',{active:!a.active});await refresh()});button(card,a.allow_downloads?'Masquer le téléchargement':'Autoriser le téléchargement',async()=>{await api('media_albums?id=eq.'+a.id,'PATCH',{allow_downloads:!a.allow_downloads});await refresh()});if(a.visibility==='members')button(card,a.allow_member_uploads?'Fermer les dépôts':'Ouvrir les dépôts',async()=>{await api('media_albums?id=eq.'+a.id,'PATCH',{allow_member_uploads:!a.allow_member_uploads});await refresh()})}
 if(a.active&&(admin||a.allow_member_uploads&&a.visibility==='members')){const upload=el('div',null,card);const input=field(upload,'Photo ou vidéo','','file');input.accept='image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/webm';const title=field(upload,'Titre facultatif');const client=admin&&a.visibility==='private'?select(upload,'Destinataire',[['','Administrateur uniquement'],...clients.map(x=>[x.id,x.firstname+' '+x.lastname])]):null;button(upload,'Déposer',async()=>{const f=input.files[0];if(!f)throw Error('Choisis un fichier');if(f.size>52428800)throw Error('Plus de 50 Mo : transmettre la vidéo par WhatsApp.');if(!input.accept.split(',').includes(f.type))throw Error('Format non accepté. Convertir si nécessaire.');const id=crypto.randomUUID(),uid=session.user.id,path=[s.id,a.id,uid,id].join('/');await api('media_files','POST',{id,space_id:s.id,album_id:a.id,title:title.value.trim()||f.name,media_type:f.type.startsWith('video/')?'video':'photo',storage_type:'supabase',file_path:path,mime_type:f.type,original_filename:f.name,file_size:f.size,...(client?.value?{client_id:client.value,share_with_client:true}:{})});try{await galleryStorage(path,'POST',f)}catch(e){throw Error(e.message+' — dépôt incomplet : contacter l’administrateur avant de réessayer.')}await refresh()})}
 for(const m of files.filter(x=>x.album_id===a.id)){const item=el('div',null,card);item.className='gallery-item';el('strong',m.title,item);el('p',m.withdrawn_at?'Retiré':({pending:'En attente',approved:'Approuvé',rejected:'Refusé'}[m.moderation_status]||m.moderation_status),item);if(m.file_path&&m.storage_type==='supabase')galleryOpen(item,m,admin||a.allow_downloads);if(admin&&!m.withdrawn_at){if(m.moderation_status!=='approved')button(item,'Approuver',async()=>{await api('media_files?id=eq.'+m.id,'PATCH',{moderation_status:'approved',publication_authorized:a.visibility==='members'&&!m.client_id});await refresh()});if(m.moderation_status!=='rejected')button(item,'Refuser',async()=>{await api('media_files?id=eq.'+m.id,'PATCH',{moderation_status:'rejected',publication_authorized:false});await refresh()});button(item,'Retirer',async()=>{const reason=prompt('Motif du retrait');if(!reason?.trim())return;await api('rpc/withdraw_gallery_media','POST',{p_media_id:m.id,p_reason:reason.trim()});await refresh()})}if(!admin&&!reports.some(r=>r.media_id===m.id&&r.reported_by===session.user.id)){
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
