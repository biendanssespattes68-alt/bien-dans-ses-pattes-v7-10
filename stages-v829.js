'use strict';
// The stages register is independent of pass counters and Reservio. Only
// explicitly signed immutable snapshots are available to pupils.
const v829StageModule='Stages';
const v829StageFields='id,space_id,title,start_at,end_at,location,description,capacity,token,published';
const v829EntryFields='id,stage_id,space_id,client_id,dog_id,firstname,lastname,email,dog_name,experience,status,consent_at,created_at,participant_source';
const v829DocFields='id,participant_id,stage_id,space_id,stage_title,stage_start,stage_end,stage_location,participant_name,dog_name,assessment,certificate_caption,signed_at,signature_png,document_kind';
const v829StageStatuses={pending:'À valider',confirmed:'Confirmé',present:'Présent',absent:'Absent',refused:'Refusé'};
const v829StageDate=value=>new Date(value).toLocaleString('fr-FR',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Paris'});
function v829StageLink(r){return new URL('stage.html#'+r.token,location.href).href;}
function v829StageParagraph(parent,key,value){if(!value)return;const p=el('p',null,parent);el('strong',key+' : ',p);el('span',value,p);return p;}
async function v829StagePrint(documents,certificate,w){
 if(!documents.length)throw Error('Aucun document signé.');
 if(!w||w.closed)throw Error('Autorise les fenêtres contextuelles pour imprimer.');
 w.document.body.replaceChildren();w.opener=null;const d=w.document;
 let logoData=null;try{const response=await fetch(new URL('bdsp.jpg',location.href),{cache:'force-cache'});if(response.ok){const blob=await response.blob();if(blob.size<1000000&&blob.type.startsWith('image/'))logoData=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});}}catch{}
 if(w.closed)throw Error('Fenêtre fermée.');d.title=certificate?'Certificat de participation · BDSP':'Bilan de stage signé · BDSP';
 const style=d.createElement('style');style.textContent=certificate?
 '@page{size:A4 landscape;margin:0}body{margin:0;background:#f4f3ed;color:#153a38;font-family:Georgia,serif}.sheet{box-sizing:border-box;position:relative;width:297mm;height:210mm;padding:16mm 25mm;display:flex;flex-direction:column;justify-content:center;text-align:center;background:#fffdf6;border:5mm solid #183d3b;outline:1mm solid #c09d50;outline-offset:-10mm;page-break-after:always;overflow:hidden}.sheet:last-child{page-break-after:auto}.logo{height:27mm;max-width:60mm;object-fit:contain;align-self:center}.brand{font-family:Arial,sans-serif;letter-spacing:3px;text-transform:uppercase;font-size:12pt}.heading{font-size:32pt;font-weight:normal;margin:6mm 0 2mm}.recipient{font-size:29pt;font-weight:bold;margin:3mm 0;color:#153a38}.accent{color:#7b6026}.stage{font-size:18pt;margin:2mm 0}.meta{font:12pt Arial,sans-serif;margin:2mm 0}.caption{font-size:12pt;white-space:pre-wrap;overflow-wrap:anywhere;margin:3mm 0}.sig{height:16mm;max-width:66mm;object-fit:contain;align-self:center}.footer{font:9.5pt Arial,sans-serif;color:#34514d;margin:1mm 0}.sheet p{overflow-wrap:anywhere}@media screen{body{display:grid;place-items:center;gap:12px}.sheet{width:min(100vw,297mm);height:auto;min-height:180mm}}':
 '@page{size:A4 portrait;margin:17mm}body{font-family:Arial,sans-serif;color:#183d3b}.sheet{page-break-after:always}.sheet:last-child{page-break-after:auto}.logo{height:24mm;object-fit:contain}.heading{font-size:25pt}.recipient{font-size:18pt}.stage{font-weight:bold;font-size:16pt}.meta,.footer{font-size:10pt}.caption{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}.sig{height:17mm;max-width:55mm;object-fit:contain}';
 d.head.append(style);
 function make(tag,cls,txt,parent){const n=d.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;parent.append(n);return n;}
 for(const r of documents){
  if((!certificate&&r.document_kind==='certificat')||!/^[A-Za-z0-9+/]+={0,2}$/.test(r.signature_png||'')||!r.signature_png.startsWith('iVBORw0KGgo')||!r.signed_at)continue;
  const sheet=make('article','sheet',null,d.body);if(logoData){const logo=make('img','logo',null,sheet);logo.src=logoData;logo.alt='Bien dans ses pattes';}
  make('div','brand','Bien dans ses pattes · Mantrailing',sheet);
  make('h1','heading',certificate?'Certificat de participation':'Bilan individuel de stage',sheet);
  if(certificate)make('div','accent','Décerné à',sheet);
  const recipient=make('div','recipient',r.participant_name,sheet);if(certificate&&r.participant_name.length>75)recipient.style.fontSize='20pt';
  if(r.dog_name)make('div','meta','Avec '+r.dog_name,sheet);
  if(certificate)make('div','meta','Pour sa participation au stage',sheet);
  const title=make('div','stage',r.stage_title,sheet);if(certificate&&r.stage_title.length>95)title.style.fontSize='14pt';make('p','meta',v829StageDate(r.stage_start)+' — '+v829StageDate(r.stage_end)+' · '+r.stage_location,sheet);
  make('p','caption',certificate?(r.certificate_caption||'Attestation établie pour confirmer sa participation au stage.'):r.assessment,sheet);
  const sig=make('img','sig',null,sheet);sig.src='data:image/png;base64,'+r.signature_png;sig.alt='Signature Stéphane Jeannerey';
  make('p','footer','Stéphane Jeannerey · Éducateur comportementaliste · Instructeur certifié EMP · Instructeur certifiant AMI',sheet);
  make('p','footer','Signé le '+v829StageDate(r.signed_at)+' · '+r.id,sheet);
  if(certificate)make('p','footer','Attestation de présence — ne constitue pas un brevet ou une certification AMI.',sheet);
 }
 if(!d.body.children.length){w.close();throw Error('Signature indisponible.');}
 // Print after the logo and signature have loaded; the browser can save as PDF.
 Promise.all([...d.images].map(im=>im.decode().catch(()=>{}))).then(()=>{if(!w.closed){w.focus();w.print();}});
}
function v829LatestDocs(rows){const by=new Map();for(const r of rows.sort((a,b)=>Date.parse(b.signed_at)-Date.parse(a.signed_at)))if(!by.has(r.participant_id))by.set(r.participant_id,r);return by;}
async function v829Stages(c,s,g,own=null){
 const admin=v81CanManage(s)&&s.slug==='bdsp',pupil=s.role==='client'&&s.slug==='bdsp'&&Array.isArray(own);
 if(!admin&&!pupil)throw Error('Accès non autorisé.');
 const uid=session.user.id,live=()=>g===generation&&session?.user?.id===uid&&$('space').value===s.slug&&c.isConnected;
 const scope='space_id=eq.'+v743Id(s.id);
 if(admin){
  const creation=el('details',null,c);creation.className='card';el('summary','Créer un stage',creation);
  const title=field(creation,'Intitulé'),start=field(creation,'Début (heure locale)','','datetime-local'),end=field(creation,'Fin (heure locale)','','datetime-local'),loc=field(creation,'Lieu réel du stage'),capacity=field(creation,'Nombre de places','8','number');
  const desc=el('textarea',null,el('label','Présentation / niveau / modalités',creation));desc.maxLength=3000;
  el('p','Un stage déjà terminé peut être enregistré ici pour éditer les attestations de présence.',creation);
  button(creation,'Créer le brouillon',async()=>{if(!live())return;const a=new Date(start.value),b=new Date(end.value),n=Number(capacity.value);
   if(!title.value.trim()||!loc.value.trim()||!Number.isFinite(+a)||!Number.isFinite(+b)||+a>=+b||!Number.isInteger(n)||n<1||n>80)throw Error('Vérifie les informations du stage.');
   await api('stages_v829','POST',{space_id:s.id,title:title.value.trim(),start_at:a.toISOString(),end_at:b.toISOString(),location:loc.value.trim(),description:desc.value.trim(),capacity:n,published:false});
   if(live())await render();
  });
 }
 const list=el('div',null,c);
 let dogs=[];if(pupil){dogs=(await api('rpc/get_my_dogs','POST',{})).filter(d=>own.some(o=>o.client_id===d.client_id)&&d.active!==false);}
 const [stages,entries,docs]=await Promise.all([
  v743Paged('stages_v829',scope+'&select='+v829StageFields,'start_at.desc,id.asc'),
  v743Paged('stage_participants_v829',scope+'&select='+v829EntryFields,'created_at.asc,id.asc'),
  // Load metadata first; large signatures are only loaded for the act of printing.
  v743Paged('stage_documents_v829',scope+'&select=id,participant_id,stage_id,space_id,signed_at,stage_title,participant_name,document_kind','signed_at.desc,id.asc')
 ]);
 let links=null;if(admin){try{const loaded=await v743Paged('stage_trails_v845',scope+'&select='+v845LinkFields);if(Array.isArray(loaded)&&loaded.every(l=>l.space_id===s.id&&v743ValidId(l.training_record_id)&&v743ValidId(l.stage_id)&&v743ValidId(l.participant_id)))links=loaded;}catch{/* Stage register remains available before migration / on read failure. */}}
 if(!live())return;
 async function open(ids,cert){
  if(!live()||!ids.length||ids.some(i=>!v743ValidId(i)))throw Error('Documents indisponibles.');
  const w=window.open('','_blank');if(!w)throw Error('Autorise les fenêtres contextuelles pour imprimer.');w.opener=null;w.document.body.textContent='Préparation du document signé…';
  try{const result=[];for(const id of ids){const rows=await api('stage_documents_v829?'+scope+'&id=eq.'+id+'&select='+v829DocFields);if(!live()||rows.length!==1||rows[0].id!==id)throw Error('Document indisponible.');result.push(rows[0]);}
  await v829StagePrint(result,cert,w);}catch(e){if(!w.closed)w.close();throw e;}
 }
 const latest=v829LatestDocs(docs);
 const reports=v829LatestDocs(docs.filter(d=>d.document_kind!=='certificat'));
 let pupilsPromise,sigsPromise;const getPupils=()=>pupilsPromise??=v743Paged('clients',scope+'&active=eq.true&archived_at=is.null&select=id,firstname,lastname,email','firstname.asc,lastname.asc,id.asc');
 const getSigs=()=>sigsPromise??=api('report_signature_assets_v827?'+scope+'&select=id,created_at&order=created_at.desc&limit=10');
 const dogChoices=async id=>id?[['','Non renseigné / sans chien'],...(await v743Paged('dogs','client_id=eq.'+v743Id(id)+'&active=eq.true&select=id,name','name.asc,id.asc')).map(d=>[d.id,d.name])]:[['','Non renseigné / sans chien']];
 function replaceOptions(sel,opts){sel.replaceChildren();for(const [v,t] of opts)el('option',t,sel).value=v;}
 async function manualForm(card,r){
  const form=el('details',null,card);el('summary','Ajouter un participant au stage passé',form);
  let loaded=false;
  form.addEventListener('toggle',async()=>{if(!form.open||loaded||!live())return;loaded=true;
   try{
    const pupils=await getPupils();if(!live())return;
    const source=select(form,'Type de participant',[['manual_pupil','Élève existant'],['manual_self','Moi — instructeur participant'],['manual_external','Participant extérieur']]);
    const existing=el('div',null,form),client=select(existing,'Élève',[['','Choisir une fiche'],...pupils.map(p=>[p.id,p.firstname+' '+p.lastname+(p.email?' · '+p.email:'')])]);
    const dog=select(existing,'Chien (facultatif)',[['','Non renseigné / sans chien']]);
    const exterior=el('div',null,form);const first=field(exterior,'Prénom'),last=field(exterior,'Nom'),email=field(exterior,'E-mail (facultatif)','','email');
    const consent=field(exterior,'Je confirme disposer de son accord pour enregistrer ces informations','','checkbox');
    const other=el('div',null,form),dogName=field(other,'Nom du chien (facultatif)');
    const show=()=>{existing.hidden=source.value!=='manual_pupil';exterior.hidden=source.value!=='manual_external';other.hidden=source.value==='manual_pupil';};
    source.onchange=show;show();
    client.onchange=async()=>{const id=client.value;replaceOptions(dog,[['','Chargement…']]);dog.disabled=true;try{const choices=await dogChoices(id);if(live()&&client.value===id)replaceOptions(dog,choices);}catch(e){if(live())notice(e.message||'Chiens indisponibles');}finally{if(live()&&client.value===id)dog.disabled=false;}};
    const present=field(form,'Je confirme sa participation réelle à ce stage','','checkbox');
    button(form,'Enregistrer la présence',async()=>{if(!live()||!present.checked)throw Error('Confirme la présence réelle.');const kind=source.value;
     if(kind==='manual_pupil'&&(!client.value||dog.disabled))throw Error('Sélectionne la fiche élève.');
     if(kind==='manual_external'&&(!first.value.trim()||!last.value.trim()||!consent.checked))throw Error('Renseigne son identité et confirme son accord.');
     await api('rpc/stage_manual_add_v830','POST',{p_stage:r.id,p_source:kind,p_client:kind==='manual_pupil'?client.value:null,p_dog:kind==='manual_pupil'?(dog.value||null):null,p_first:kind==='manual_external'?first.value.trim():null,p_last:kind==='manual_external'?last.value.trim():null,p_email:kind==='manual_external'?email.value.trim():null,p_dog_name:kind==='manual_pupil'?null:dogName.value.trim(),p_consent:kind==='manual_external'&&consent.checked,p_present:true});if(live())await render();
    });
   }catch(e){loaded=false;notice(e.message||'Impossible de charger les élèves.');}
  });
 }

 if(!stages.length)el('p',admin?'Aucun stage enregistré. Crée un premier stage.':'Aucun stage proposé pour le moment.',list);
 for(const r of stages){
  const card=el('article',null,list);card.className='card v829-stage';el('h3',r.title,card);
  el('p',v829StageDate(r.start_at)+' — '+v829StageDate(r.end_at),card);el('p',r.location,card);
  if(r.description)el('p',r.description,card).style.whiteSpace='pre-wrap';
  const all=entries.filter(e=>e.stage_id===r.id),ended=Date.parse(r.end_at)<=Date.now(),started=Date.parse(r.start_at)<=Date.now();
  if(admin){
   el('strong',(ended?'Stage passé · attestations':r.published?'Publié':'Brouillon')+' · '+all.filter(e=>['confirmed','present'].includes(e.status)).length+'/'+r.capacity+' places confirmées',card);
   v845StageSummary(card,r,all,latest,reports,links);
   if(!started||r.published)button(card,r.published?'Fermer le lien public':'Publier et ouvrir les inscriptions',async()=>{if(!live())return;if(started&&!r.published)throw Error('Le stage a commencé.');await api('stages_v829?'+scope+'&id=eq.'+v743Id(r.id),'PATCH',{published:!r.published});if(live())await render();});
   if(r.published&&!started){const a=el('a','Lien d’inscription externe',card);a.href=v829StageLink(r);a.target='_blank';a.rel='noopener noreferrer';button(card,'Copier le lien',async()=>{await navigator.clipboard.writeText(v829StageLink(r));notice('Lien copié.');});try{const q=el('details',null,card);el('summary','QR code du stage',q);const canvas=window.makeInscriptionQR(v829StageLink(r));canvas.style.cssText='display:block;width:200px;max-width:100%;height:auto';q.append(canvas);const download=el('a','Télécharger le QR code',q);download.href=canvas.toDataURL('image/png');download.download='qr-stage.png';}catch{}}
   const edit=el('details',null,card);el('summary','Modifier le stage',edit);const t=field(edit,'Intitulé',r.title),place=field(edit,'Lieu',r.location),descr=el('textarea',null,el('label','Présentation',edit));descr.value=r.description;
   button(edit,'Enregistrer',async()=>{if(!live())return;await api('stages_v829?'+scope+'&id=eq.'+v743Id(r.id),'PATCH',{title:t.value.trim(),location:place.value.trim(),description:descr.value.trim()});if(live())await render();});
   const signed=all.map(e=>latest.get(e.id)).filter(Boolean);if(signed.length)button(card,'Imprimer les certificats ('+signed.length+')',()=>open(signed.map(d=>d.id),true));
   el('h4','Participants',card);
   if(ended)await manualForm(card,r);else if(!started)v845StageRegistration(card,s,r,getPupils,dogChoices,live);
  }else if(r.published&&!started){
   for(const profile of own){
    const signup=el('details',null,card);el('summary','M’inscrire avec '+profile.firstname,signup);
    const options=dogs.filter(d=>d.client_id===profile.client_id).map(d=>[d.dog_id||d.id,d.name]);const dog=select(signup,'Chien',[['','Sans chien / traceur'],...options]);
    if(options.length===1)dog.value=options[0][0];
    const ex=el('textarea',null,el('label','Expérience ou niveau pour ce stage (facultatif)',signup));ex.maxLength=1000;
    button(signup,'Envoyer ma demande',async()=>{if(!live())return;await api('rpc/stage_pupil_signup_v829','POST',{p_stage:r.id,p_client:profile.client_id,p_dog:dog.value||null,p_experience:ex.value.trim()});if(live()){await render();notice('Demande enregistrée, en attente de validation.');}});
   }
  }
  for(const entry of all){
   const row=el('div',null,card);row.className='v829-stage-entry';
   el('strong',entry.firstname+' '+entry.lastname+(entry.dog_name?' · '+entry.dog_name:entry.participant_source?.startsWith('manual_')?'':' · Sans chien'),row);
   el('p',v829StageStatuses[entry.status]||entry.status,row);
   if(admin){el('p',(entry.participant_source==='manual_self'?'Instructeur participant':entry.client_id?'Élève existant':'Participant extérieur')+(entry.email?' · '+entry.email:''),row);if(entry.experience)el('p',entry.experience,row);
    const action=async status=>{if(!live())return;await api('rpc/stage_status_v829','POST',{p_entry:entry.id,p_status:status});if(live())await render();};
    if(entry.status==='pending'){button(row,'Valider',()=>action('confirmed'));if(!started)button(row,'Refuser',()=>action('refused'));}
    if(entry.status==='confirmed'){if(started){button(row,'Présent',()=>action('present'));button(row,'Absent',()=>action('absent'));}else button(row,'Annuler la place',()=>action('refused'));}
    if(entry.status==='present')v845StageTrailPanel(row,s,r,entry,links,live);
    if(entry.status==='present'&&ended){
     if(entry.participant_source==='manual_pupil'&&!latest.has(entry.id)){
      const assoc=el('details',null,row);el('summary','Renseigner le chien (facultatif)',assoc);
      let opened=false;assoc.addEventListener('toggle',async()=>{if(!assoc.open||opened||!live())return;opened=true;try{const opts=await dogChoices(entry.client_id);if(!live())return;const dog=select(assoc,'Chien présent',opts);dog.value=entry.dog_id||'';button(assoc,'Enregistrer le chien',async()=>{if(!live())return;await api('rpc/stage_manual_dog_v830','POST',{p_entry:entry.id,p_dog:dog.value||null});if(live())await render();});}catch(e){opened=false;notice(e.message||'Chiens indisponibles');}});
     }
     const cert=el('details',null,row);el('summary',latest.has(entry.id)?'Signer un nouveau certificat seul':'Signer le certificat de participation seul',cert);
     const certCaption=el('textarea',null,el('label','Mention du certificat (facultatif)',cert));certCaption.maxLength=280;
     if(entry.participant_source==='manual_self')certCaption.value='En qualité d’instructeur participant.';
     const sigs=await getSigs();if(!live())return;
     if(!sigs.length)el('p','Ajoute d’abord ton scan de signature dans un bilan pédagogique signé.',cert);
     else{const signature=select(cert,'Signature enregistrée',sigs.map(a=>[a.id,'Scan du '+v829StageDate(a.created_at)]));const confirm=field(cert,'Je confirme et signe cette attestation de présence','','checkbox');
     button(cert,'Signer le certificat',async()=>{if(!live()||!confirm.checked)throw Error('Confirme la signature de cette attestation.');await api('rpc/stage_certificate_sign_v830','POST',{p_entry:entry.id,p_caption:certCaption.value.trim(),p_signature:signature.value});if(live())await render();});}
     const sign=el('details',null,row);el('summary',reports.has(entry.id)?'Signer une nouvelle version du bilan':'Rédiger et signer le bilan + certificat',sign);
     const assessment=el('textarea',null,el('label','Bilan personnalisé (objectifs, observations, acquis, suite)',sign));assessment.maxLength=12000;assessment.rows=6;
     const caption=el('textarea',null,el('label','Mention personnalisée du certificat (facultatif)',sign));caption.maxLength=280;
     if(!sigs.length)el('p','Ajoute d’abord ton scan de signature dans un bilan pédagogique signé.',sign);
     else{const signature=select(sign,'Signature enregistrée',sigs.map(a=>[a.id,'Scan du '+v829StageDate(a.created_at)]));
     const confirm=field(sign,'Je confirme le bilan et le certificat de ce participant','','checkbox');
     button(sign,'Signer et enregistrer',async()=>{if(!live()||!confirm.checked||!assessment.value.trim())throw Error('Rédige le bilan et confirme la signature.');await api('rpc/stage_sign_v829','POST',{p_entry:entry.id,p_assessment:assessment.value.trim(),p_caption:caption.value.trim(),p_signature:signature.value});if(live())await render();});}
    }
   }
   const doc=latest.get(entry.id),report=reports.get(entry.id);if(doc){el('p','Certificat signé le '+v829StageDate(doc.signed_at),row);button(row,'Imprimer le certificat',()=>open([doc.id],true));}if(report)button(row,'Imprimer le bilan',()=>open([report.id],false));
  }
 }
 notice('Stages actualisés.');
}

// V8.31 — the same immutable stage documents, linked by the existing pupil
// identity, in the private pupil home, certificate list and admin dossier.
const v831StageMetadata='id,participant_id,stage_id,space_id,stage_title,stage_start,stage_end,stage_location,participant_name,dog_name,signed_at,document_kind';
async function v831LoadStageCertificates(s,clientIds,live){
 if(s.slug!=='bdsp')return [];
 if(!v743ValidId(s.id)||!['admin','client'].includes(s.role)||!live())throw Error('Contexte non autorisé.');
 const ids=new Set(clientIds.filter(v743ValidId));if(!ids.size)return [];
 const scope='space_id=eq.'+v743Id(s.id);
 const participants=await v743Batch('stage_participants_v829','client_id',[...ids],'id,stage_id,space_id,client_id,status',scope);
 if(!live())return [];
 const entries=new Map(participants.filter(p=>p.space_id===s.id&&ids.has(p.client_id)&&v743ValidId(p.id)&&v743ValidId(p.stage_id)&&p.status==='present').map(p=>[p.id,p]));
 if(!entries.size)return [];
 const documents=await v743Batch('stage_documents_v829','participant_id',[...entries.keys()],v831StageMetadata,scope);
 if(!live())return [];
 const valid=documents.filter(d=>d.space_id===s.id&&v743ValidId(d.id)&&entries.get(d.participant_id)?.stage_id===d.stage_id&&Number.isFinite(Date.parse(d.signed_at))&&['certificat','bilan_certificat'].includes(d.document_kind));
 const latest=v829LatestDocs([...valid]),reports=v829LatestDocs(valid.filter(d=>d.document_kind==='bilan_certificat'));
 return [...latest.values()].sort((a,b)=>Date.parse(b.stage_end)-Date.parse(a.stage_end)||Date.parse(b.signed_at)-Date.parse(a.signed_at)).map(certificate=>({certificate,report:reports.get(certificate.participant_id)||null}));
}
async function v831OpenStageDoc(s,doc,cert,live){
 if(!live()||!v743ValidId(s.id)||doc.space_id!==s.id||![doc.id,doc.participant_id,doc.stage_id].every(v743ValidId)||(!cert&&doc.document_kind!=='bilan_certificat'))throw Error('Document indisponible.');
 const w=window.open('','_blank');if(!w)throw Error('Autorise les fenêtres contextuelles pour imprimer.');w.opener=null;w.document.body.textContent='Préparation du document signé…';
 try{
  const result=await api('stage_documents_v829?space_id=eq.'+s.id+'&id=eq.'+doc.id+'&participant_id=eq.'+doc.participant_id+'&stage_id=eq.'+doc.stage_id+'&select='+v829DocFields);
  if(!live()||!Array.isArray(result)||result.length!==1)throw Error('Document indisponible.');
  const d=result[0];
  if(d.id!==doc.id||d.participant_id!==doc.participant_id||d.stage_id!==doc.stage_id||d.space_id!==s.id||d.document_kind!==doc.document_kind||d.signed_at!==doc.signed_at)throw Error('Document indisponible.');
  await v829StagePrint([d],cert,w);
 }catch(e){if(!w.closed)w.close();throw e;}
}
function v831RenderStageCertificates(parent,s,records,live){
 if(!records.length){el('p','Aucun certificat de stage signé pour le moment.',parent);return;}
 for(const {certificate:d,report} of records){
  const row=el('article',null,parent);row.className='v83-cert-row';
  const head=el('div',null,row);head.className='v83-cert-head';
  el('strong',d.stage_title,head);const badge=el('span','Attestation de participation',head);badge.className='v742-status';badge.dataset.state='valid';
  el('p',[d.participant_name,d.dog_name?'Avec '+d.dog_name:''].filter(Boolean).join(' · '),row);
  el('p',v829StageDate(d.stage_start)+' — '+v829StageDate(d.stage_end),row);
  if(d.stage_location)el('p',d.stage_location,row);
  el('p','Certificat signé le '+v829StageDate(d.signed_at),row).className='v742-caption';
  const actions=el('div',null,row);actions.className='v83-doc-actions';
  button(actions,'Imprimer / enregistrer le certificat en PDF',()=>{if(live())return v831OpenStageDoc(s,d,true,live);});
  if(report)button(actions,'Imprimer / enregistrer le bilan signé en PDF',()=>{if(live())return v831OpenStageDoc(s,report,false,live);});
 }
}
