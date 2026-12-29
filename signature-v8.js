'use strict';
// V8 — profile photos are authenticated objects in the existing private bucket.
const v8PhotoUrls=new Set();
function v8ReleasePhotos(){for(const url of v8PhotoUrls)URL.revokeObjectURL(url);v8PhotoUrls.clear();}
function v8PhotoPath(t,path){return typeof path==='string'&&v742Uuid.test(t.target_id||'')&&new RegExp('^'+(t.kind==='person'?'persons':'dogs')+'/'+t.target_id+'/[a-zA-Z0-9_-]+\\.(jpg|jpeg|png|webp)$').test(path);}
async function v8PhotoRequest(t,path,method='GET',file){
 if(!v8PhotoPath(t,path))throw Error('Chemin photo invalide.');
 const user=session?.user?.id,headers=await v742Headers(user);
 if(!user||session?.user?.id!==user)throw Error('Connexion expirée.');
 const uri=path.split('/').map(encodeURIComponent).join('/');
 const response=await fetch(URLBASE+'/storage/v1/object/'+(method==='GET'?'authenticated/':'')+'profile-photos'+(method==='DELETE'?'':'/'+uri),{method,headers:{...headers,...(method==='DELETE'?{'Content-Type':'application/json'}:file?{'Content-Type':'image/jpeg','x-upsert':'false','Cache-Control':'no-store'}:{})},body:method==='DELETE'?JSON.stringify({prefixes:[path]}):file,cache:'no-store'});
 if(!response.ok)throw Error('Photo indisponible ou accès refusé.');
 return method==='GET'?response.blob():null;
}
async function v8Compress(file){
 if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>30*1024*1024)throw Error('Choisis une photo JPEG, PNG ou WebP de moins de 30 Mo.');
 const bitmap=await createImageBitmap(file);
 try{const size=Math.min(bitmap.width,bitmap.height),canvas=document.createElement('canvas'),out=Math.min(size,900);
 if(!size)throw Error('Image vide.');canvas.width=canvas.height=out;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,out,out);ctx.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,out,out);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));if(!blob||blob.size>5*1024*1024)throw Error('Photo trop volumineuse.');return blob;}finally{bitmap.close();}
}
async function v8PhotoPanel(parent,s,clientId,g,kind=null,reopen=render){
 const panel=el('section',null,parent);panel.className='card v8-photo-panel';el('h3',kind==='dog'?'Photos de mes chiens':'Photos de profil',panel);
 const status=el('p','Chargement des photos privées…',panel),grid=el('div',null,panel);grid.className='v8-photo-grid';
 const uid=session?.user?.id,live=()=>g===generation&&session?.user?.id===uid&&panel.isConnected;
 try{
  const result=await api('rpc/get_profile_photo_targets_v8','POST',{p_space_id:s.id,p_client_id:clientId});
  if(!live())return;if(!Array.isArray(result))throw Error('Service photo indisponible.');
  const targets=result.filter(t=>['person','dog'].includes(t.kind)&&v742Uuid.test(t.target_id||'')&&(!kind||kind===t.kind));
  status.textContent=targets.length?'Photos facultatives. Recadrage carré et compression automatiques.':'Aucun profil photo disponible.';
  for(const t of targets){
   const item=el('article',null,grid);item.className='v8-photo-item';const avatar=el('div',null,item);avatar.className='v8-avatar';avatar.textContent=t.kind==='dog'?'🐾':(t.display_name||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
   el('strong',t.display_name||'Photo',item);el('small',t.kind==='dog'?'Chien':'Conducteur',item);
   if(v8PhotoPath(t,t.photo_path))void (async()=>{try{const blob=await v8PhotoRequest(t,t.photo_path);if(!live()||!/^image\/(jpeg|png|webp)$/.test(blob.type))return;const url=URL.createObjectURL(blob);v8PhotoUrls.add(url);avatar.replaceChildren();const img=el('img',null,avatar);img.src=url;img.alt='Photo de '+t.display_name;}catch{if(live())avatar.title='Photo temporairement indisponible';}})();
   const label=el('label','Choisir une photo',item),input=el('input',null,label);input.type='file';input.accept='image/jpeg,image/png,image/webp';input.setAttribute('aria-label','Photo de '+t.display_name);
   const info=el('p','',item);info.className='v8-photo-feedback';info.setAttribute('role','status');
   const setRef=async path=>{if(!live())throw Error('Espace changé.');const ok=await api('rpc/set_profile_photo_v8','POST',{p_space_id:s.id,p_client_id:clientId,p_kind:t.kind,p_target_id:t.target_id,p_path:path,p_previous_path:t.photo_path??null});if(ok!==true)throw Error('Modification non confirmée.');};
   button(item,'Enregistrer la photo',async()=>{let path,committed=false,referenceAttempted=false;try{const file=await v8Compress(input.files?.[0]);if(!live())return;path=(t.kind==='person'?'persons/':'dogs/')+t.target_id+'/'+crypto.randomUUID()+'.jpg';await v8PhotoRequest(t,path,'POST',file);referenceAttempted=true;await setRef(path);committed=true;if(v8PhotoPath(t,t.photo_path))try{await v8PhotoRequest(t,t.photo_path,'DELETE')}catch{}if(live()){await reopen();notice('Photo de profil enregistrée.');}}catch(e){if(!committed&&!referenceAttempted&&path&&live())try{await v8PhotoRequest(t,path,'DELETE')}catch{}if(live())info.textContent=e.message;}});
   if(t.photo_path)button(item,'Supprimer la photo',async()=>{if(!confirm('Supprimer cette photo de profil ?'))return;await setRef(null);if(v8PhotoPath(t,t.photo_path))try{await v8PhotoRequest(t,t.photo_path,'DELETE')}catch{}if(live()){await reopen();notice('Photo retirée du profil.');}});
  }
 }catch(e){if(live())status.textContent='Service photo indisponible. '+e.message;}
}
function v8Dashboard(grid,stats,s){
 const items=[['active_clients',terminology(s).active,'👥',modules[1]],['active_dogs','Chiens actifs','🐾',modules[1]],['active_packages','Forfaits actifs','▤',modules[2]],['remaining_sessions','Séances restantes','◎',modules[2]],['upcoming_sessions','Séances à venir','▦',modules[3]]];
 for(const [key,label,icon,target] of items){if(!visibleStat(key,s))continue;const card=el('button',null,grid);card.type='button';card.className='card v8-stat';el('span',icon,card).className='v8-stat-icon';el('strong',String(stats[key]??0),card);el('span',label,card);card.onclick=()=>{current=target;render()};}
}
async function v8PersonalOverview(parent,s,own,profiles,g){
 const ids=new Set(own.map(p=>p.client_id)),shell=el('section',null,parent);shell.className='v8-overview';
 const uid=session?.user?.id,live=()=>g===generation&&session?.user?.id===uid&&shell.isConnected;
 const sections=el('div',null,shell);sections.className='v8-overview-grid';
 const make=(title,target)=>{const card=el('article',null,sections);card.className='card';el('h3',title,card);const body=el('div',null,card);el('p','Chargement…',body);button(card,'Voir '+title.toLowerCase(),()=>{current=target;return render()});return body;};
 const next=make('Mes prochaines séances','Mes rendez-vous'),packs=s.slug==='bdsp'?make('Mes forfaits','Mes forfaits'):null,certs=make('Mes certificats','Mes certificats');
 async function show(body,get,paint){try{const rows=await get();if(!live())return;body.replaceChildren();paint(rows,body);}catch{if(live())body.textContent='Données indisponibles. Réessaie dans la rubrique.';}}
 void show(next,()=>api('rpc/get_my_appointments','POST',{}),(rows,body)=>{const upcoming=rows.filter(x=>x.structure===s.name&&Date.parse(x.start_at)>=Date.now()&&!['cancelled','absent'].includes(x.booking_status)).sort((a,b)=>Date.parse(a.start_at)-Date.parse(b.start_at));if(!upcoming.length)el('p','Aucune séance à venir.',body);for(const r of upcoming.slice(0,3)){el('strong',r.title||'Séance',body);el('p',[v742Timestamp(r.start_at),r.location,r.dog_name].filter(Boolean).join(' · '),body);}});
 if(packs)void show(packs,()=>api('rpc/get_my_packages','POST',{}),(rows,body)=>{const valid=rows.filter(r=>ids.has(r.client_id)&&v742PackageStatus(r)==='Valide');if(!valid.length)el('p','Aucun forfait valide.',body);for(const r of valid){el('strong',r.service_name||'Forfait',body);el('p',r.remaining_sessions+' séance(s) restante(s) · expire le '+v742Date(r.expiry_date),body);}});
 void show(certs,()=>api('rpc/get_my_certifications_v742','POST',{p_space_id:s.id}),(rows,body)=>{const valid=rows.filter(r=>r.space_id===s.id&&ids.has(r.client_id)&&r.result==='passed');if(!valid.length)el('p','Aucun certificat obtenu.',body);for(const r of valid.slice(0,4)){el('strong',r.certification_name||'Certificat',body);el('p',[r.dog_name,r.exam_date?v742Date(r.exam_date):null].filter(Boolean).join(' · '),body);}});
}
