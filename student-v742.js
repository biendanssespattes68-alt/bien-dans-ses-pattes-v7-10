'use strict';
// V7.42 — espace personnel, sans données personnelles mises en cache.
const v742Uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const v742Timestamp=value=>{if(!value)return 'Non renseigné';const date=new Date(value);return Number.isNaN(date.getTime())?'Non renseigné':date.toLocaleString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'});};
const v742Date=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('/'):'Non renseignée';
const v742Unavailable=e=>e?.payload?.code==='PGRST202'||e?.payload?.code==='PGRST205'||e?.payload?.code==='42883';
const v742Today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
function v742PackageStatus(row){
 if(row.active!==true)return 'Archivé / inactif';
 if(!row.expiry_date)return 'Expiration non renseignée';
 if(row.expiry_date<v742Today())return 'Expiré';
 if(row.remaining_sessions===0)return 'Épuisé';
 return 'Valide';
}
function v742History(parent,s,packageId,admin=false){
 const details=el('details',null,parent);details.className='v742-history';
 el('summary','Historique horodaté des mouvements',details);
 const content=el('div',null,details);let sequence=0;
 function paint(rows){content.replaceChildren();if(!rows.length){el('p','Aucun mouvement enregistré.',content);return;}
  for(const row of rows){const item=el('section',null,content);item.className='v742-movement';
   const delta=row.before_remaining==null||row.after_remaining==null?null:row.after_remaining-row.before_remaining;
   const labels={baseline:'Solde initial à l’activation du suivi',created:'Création du forfait',deduction:'Séance décomptée',restoration:'Séance restituée',balance:'Ajustement du solde',state:'Modification du forfait',legacy_session:'Séance antérieure au suivi horodaté'};
   const added=row.action==='balance'&&row.before_total!=null&&row.after_total>row.before_total&&delta===row.after_total-row.before_total;
   el('strong',(added?'Crédit de séance':labels[row.action]||'Mouvement')+(delta==null||delta===0?'':` · ${delta>0?'+':''}${delta} séance(s)`),item);
   if(row.recorded_at)el('p','Enregistré le '+v742Timestamp(row.recorded_at)+' (heure de Paris)',item);else el('p','Heure du décompte non disponible.',item);
   if(row.session_title||row.session_start)el('p','Séance : '+[row.session_title,row.session_start?v742Timestamp(row.session_start):null].filter(Boolean).join(' · '),item);
   if(row.after_remaining!=null)el('p','Solde : '+(row.before_remaining==null?'':row.before_remaining+' → ')+row.after_remaining+' séance(s)',item);
   if(row.before_total!=null&&row.before_total!==row.after_total)el('p','Capacité : '+row.before_total+' → '+row.after_total,item);
   if(row.before_expiry!==row.after_expiry&&row.before_total!=null)el('p','Expiration : '+v742Date(row.before_expiry)+' → '+v742Date(row.after_expiry),item);
   if(row.before_active!=null&&row.before_active!==row.after_active)el('p',row.after_active?'Forfait réactivé':'Forfait désactivé',item);
   if(admin&&row.actor_user_id)el('p','Auteur (identifiant de compte) : '+row.actor_user_id,item).className='v742-caption';
  }
  el('p','L’instantané initial n’est pas une preuve de l’heure des anciens décomptes.',content).className='v742-caption';
 }
 async function load(){const n=++sequence,g=generation;content.replaceChildren();el('p','Chargement de l’historique…',content);
  try{const rows=await api('rpc/get_package_history_v742','POST',{p_space_id:s.id,p_package_id:packageId});if(g!==generation||n!==sequence||!details.isConnected)return;paint(rows);}
  catch(e){if(g!==generation||n!==sequence||!details.isConnected)return;content.replaceChildren();el('p',v742Unavailable(e)?'Historique horodaté en attente de l’activation serveur.':'Impossible de charger l’historique. Réessaie.',content);button(content,'Réessayer',load);}
 }
 details.addEventListener('toggle',()=>{if(details.open)load();});
 return details;
}
function v742RenderPackages(c,s,rows){
 if(!rows.length){el('p','Aucun forfait enregistré.',c);return;}
 const sorted=[...rows].sort((a,b)=>(a.active===b.active?0:a.active?-1:1)||String(b.purchase_date||'').localeCompare(String(a.purchase_date||'')));
 for(const row of sorted){const card=el('section',null,c);card.className='card package-card v742-package';
  const head=el('div',null,card);head.className='v742-header';el('h3',row.service_name||'Forfait',head);const status=v742PackageStatus(row);const badge=el('span',status,head);badge.className='v742-status';badge.dataset.state=status==='Valide'?'valid':'inactive';
  const total=Number(row.total_sessions),used=Number(row.used_sessions),remaining=Number(row.remaining_sessions),known=row.total_sessions!=null&&row.remaining_sessions!=null&&row.used_sessions!=null&&Number.isInteger(total)&&Number.isInteger(remaining)&&Number.isInteger(used)&&total>=0&&remaining>=0&&used>=0&&remaining+used===total;
  if(known){const metrics=el('div',null,card);metrics.className='v742-metrics';for(const [label,value] of [['Total',total],['Utilisées',used],['Restantes',remaining]]){const metric=el('div',null,metrics);el('strong',String(value),metric);el('span',label,metric);}
   if(total>0){const bar=el('progress',null,card);bar.max=total;bar.value=remaining;bar.setAttribute('aria-label','Séances restantes');bar.className=remaining===0?'empty':remaining<=2?'low':'healthy';}
   if(status==='Valide'&&remaining<=2){el('p',remaining===1?'Dernière séance disponible.':'Il te reste '+remaining+' séances. Pense à anticiper le renouvellement.',card).className='package-warning';}
  }else el('p','Solde à vérifier auprès de l’administration.',card);
  el('p','Achat : '+v742Date(row.purchase_date)+' · Expiration : '+v742Date(row.expiry_date),card);
  v742History(card,s,row.package_id);
 }
}
function v742CertPath(s,row){
 const ids=[s.id,row.client_id,row.certification_id||row.id];
 const dog=row.dog_id||'conducteur';if(ids.some(id=>!v742Uuid.test(id||''))||(dog!=='conducteur'&&!v742Uuid.test(dog)))throw Error('Identifiant de certificat invalide.');
 return [...ids,dog,'certificate.pdf'].map(encodeURIComponent).join('/');
}
async function v742Headers(expectedUser){
 if(!session||session.user?.id!==expectedUser)throw Error('Connexion expirée.');
 if(session.expires_at<Date.now()/1000+60)await api('rpc/get_my_client_profile','POST',{});
 if(!session||session.user?.id!==expectedUser)throw Error('Connexion expirée.');
 return {apikey:KEY,Authorization:'Bearer '+session.access_token};
}
async function v742PdfBytes(blob){return blob.size>=5&&await blob.slice(0,5).text()==='%PDF-';}
async function v742Download(s,row,openPdf=false){
 const g=generation,user=session?.user?.id;if(!user)throw Error('Connexion requise.');
 const popup=openPdf?window.open('about:blank','_blank'):null;if(popup){popup.opener=null;popup.document.title='Chargement du certificat';}
 let url;
 try{const headers=await v742Headers(user);if(g!==generation)throw Error('Espace changé.');
  const res=await fetch(URLBASE+'/storage/v1/object/authenticated/student-certificates/'+v742CertPath(s,row),{headers,cache:'no-store'});
  if(!res.ok)throw Error('PDF non disponible ou accès refusé.');
  const blob=await res.blob();if(!await v742PdfBytes(blob))throw Error('Le fichier enregistré n’est pas un PDF valide.');
  if(g!==generation||session?.user?.id!==user)throw Error('Espace changé.');
  url=URL.createObjectURL(new Blob([blob],{type:'application/pdf'}));
  if(popup&&!popup.closed)popup.location.href=url;else{const a=el('a',null,document.body);a.href=url;a.download='certificat-'+(row.certification_id||row.id)+'.pdf';a.click();a.remove();if(openPdf)notice('PDF téléchargé. Ouvre-le pour l’imprimer.');}
  setTimeout(()=>URL.revokeObjectURL(url),120000);
 }catch(e){if(popup&&!popup.closed)popup.close();if(url)URL.revokeObjectURL(url);throw e;}
}
async function v742RenderCertifications(c,s,own,profiles,g){
 let rows,legacy=false;
 try{rows=await api('rpc/get_my_certifications_v742','POST',{p_space_id:s.id});}
 catch(e){if(!v742Unavailable(e))throw e;legacy=true;if(profiles.length!==own.length){if(g===generation)el('p','La consultation multi-structures nécessite l’activation du nouveau service sécurisé.',c);return;}rows=await api('rpc/get_my_certifications','POST',{});}
 if(g!==generation)return;
 if(!legacy){const ids=new Set(own.map(p=>p.client_id));rows=rows.filter(row=>row.space_id===s.id&&ids.has(row.client_id));}
 if(!rows.length){el('p','Aucun examen ou certificat enregistré.',c);return;}
 if(legacy)el('p','Documents PDF en attente de l’activation du nouveau service sécurisé.',c);
 for(const row of rows){const card=el('section',null,c);card.className='card v742-certificate';const head=el('div',null,card);head.className='v742-header';el('h3',row.certification_name||'Certification',head);const badge=el('span',displayStatus(row.result),head);badge.className='v742-status';badge.dataset.state=row.result==='passed'?'valid':'inactive';
  el('p',row.dog_name?'Binôme / chien : '+row.dog_name:'Titulaire : '+(row.holder_name||'Conducteur ou traceur'),card);
  if(row.holder_name&&row.dog_name)el('p','Conducteur : '+row.holder_name,card);
  for(const [key,label] of [['issuing_organization','Organisme'],['level','Niveau'],['examiner_name','Examinateur'],['certificate_number','N° de certificat']])if(row[key])el('p',label+' : '+row[key],card);
  if(row.exam_date)el('p','Date : '+v742Date(row.exam_date),card);if(row.expiry_date)el('p','Expiration : '+v742Date(row.expiry_date),card);
  if(row.registered_at)el('p','Enregistré le '+v742Timestamp(row.registered_at),card).className='v742-caption';
  if(row.result==='passed'){if(row.has_pdf){if(row.pdf_added_at)el('p','PDF déposé le '+v742Timestamp(row.pdf_added_at),card).className='v742-caption';button(card,'Ouvrir / imprimer le PDF',()=>v742Download(s,row,true));button(card,'Télécharger le PDF',()=>v742Download(s,row));}else el('p','Certificat obtenu — PDF non déposé.',card);}
 }
}
function v742AdminCertificate(parent,s,row,onUploaded){
 if(row.result!=='passed')return;
 const box=el('details',null,parent);box.className='v742-history';el('summary','Certificat PDF privé',box);
 el('p','Joindre le document officiel déjà délivré (PDF, 10 Mo maximum). Aucun certificat n’est généré automatiquement.',box);
 const label=el('label','Fichier PDF',box);const input=el('input',null,label);input.type='file';input.accept='application/pdf,.pdf';
 button(box,'Déposer le certificat',async()=>{const file=input.files?.[0];if(!file||file.size>10485760||!await v742PdfBytes(file))throw Error('Sélectionne un PDF valide de 10 Mo maximum.');if(!confirm('Déposer ce certificat officiel pour ce titulaire ? Le dépôt ne pourra pas être écrasé dans cette version.'))return;
  const g=generation,user=session?.user?.id;const headers=await v742Headers(user);if(g!==generation)throw Error('Espace changé.');
  const res=await fetch(URLBASE+'/storage/v1/object/student-certificates/'+v742CertPath(s,row),{method:'POST',headers:{...headers,'Content-Type':'application/pdf','x-upsert':'false','Cache-Control':'no-store'},cache:'no-store',body:file});
  if(!res.ok)throw Error('Dépôt non confirmé : vérifier l’activation serveur et l’absence d’un PDF déjà déposé.');if(g!==generation)return;input.value='';if(typeof onUploaded==='function')await onUploaded();notice('Certificat PDF privé déposé.');
 });
 button(box,'Ouvrir / vérifier le PDF',()=>v742Download(s,row,true));
}

