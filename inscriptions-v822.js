'use strict';
// The existing guarded/transactional RPC remains authoritative. Preflight is
// read-only, and the final button is the only consent to integrate a request.
const v822Email=x=>String(x||'').trim().toLowerCase();
const v822ValidEmail=x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v822Email(x));
function v822RequestValid(r,s){return !!r&&v743ValidId(r.id)&&r.statut==='pending'&&String(r.structure||'').toLowerCase()===s.slug;}
function v822Matches(rows){
 if(!Array.isArray(rows)||rows.some(r=>!r||!v743ValidId(r.client_id)||typeof r.active!=='boolean'||(r.person_id!=null&&!v743ValidId(r.person_id)))||new Set(rows.map(r=>r.client_id)).size!==rows.length)throw Error('Correspondances incohérentes : actualise la demande.');
 return rows;
}
function v822CanChoose(row){return row?.active===true&&v743ValidId(row.person_id)&&v743ValidId(row.client_id);}
function v822Approved(result,s){return result?.status==='approved'&&v743ValidId(result.client_id)&&String(result.structure||'').toLowerCase()===s.slug;}
async function v822Activate(s,r,clientId,live){
 // Invitation can only occur if explicitly selected, after verified integration.
 if(!live())return 'Accès à finaliser dans Comptes élèves.';
 const prepared=await api('rpc/prepare_client_account','POST',{p_client_id:clientId});
 if(!live())return 'Accès à finaliser dans Comptes élèves.';
 if(prepared?.client_id!==clientId||prepared.space_id!==s.id||v822Email(prepared.email)!==v822Email(r.email)||!v822ValidEmail(prepared.email))throw Error('Adresse ou périmètre à vérifier dans Comptes élèves.');
 const preview=await request('/functions/v1/activation-compte-eleve','POST',{client_id:clientId,mode:'preview'});
 if(!live())return 'Accès à finaliser dans Comptes élèves.';
 if(preview?.success!==true||preview.status!==prepared.status)throw Error('Statut du compte modifié : vérifier dans Comptes élèves.');
 if(preview.status==='already_linked')return 'Accès déjà confirmé.';
 if(preview.status==='confirmation_pending')return 'Confirmation de l’adresse en attente. Aucun renvoi.';
 if(!['invitation_required','existing_account'].includes(preview.status))throw Error('Activation à vérifier dans Comptes élèves.');
 if(preview.status==='invitation_required'&&Number(preview.retry_after_seconds)>0)return 'Invitation temporairement indisponible. Consulter Comptes élèves.';
 const result=await request('/functions/v1/activation-compte-eleve','POST',{client_id:clientId,mode:'activate'});
 if(result?.success!==true)throw Error('Activation non confirmée. Consulter Comptes élèves.');
 if(result.status==='invitation_sent')return 'Invitation envoyée · confirmation de l’élève en attente.';
 if(result.account_linked===true||result.status==='already_linked')return 'Compte associé.';
 throw Error('Statut de l’activation à vérifier.');
}
async function v822Integrate(s,r,existing,invite,live){
 if(!live()||!v81CanManage(s)||!v822RequestValid(r,s)||r.consentement_rgpd!==true)throw Error('Demande ou contexte non autorisé.');
 const args={p_request_id:r.id};if(existing){if(!v743ValidId(existing))throw Error('Identifiant à vérifier.');args.p_existing_client_id=existing;}
 const result=await api('rpc/integrate_inscription','POST',args);
 if(result?.status==='needs_review')return {needsReview:true};
 if(!v822Approved(result,s))throw Error('Validation non confirmée : actualise la liste avant toute nouvelle tentative.');
 // Integration is already committed. Never repeat it if account activation fails.
 let account='Accès élève à gérer dans Comptes élèves.';
 if(invite&&live()){
  try{account=await v822Activate(s,r,result.client_id,live);}
  catch(e){account='Inscription validée ; accès à vérifier dans Comptes élèves. '+e.message;}
 }
 return {approved:true,clientId:result.client_id,account};
}
async function v822Inscriptions(c,s,g){
 if(!v81CanManage(s))throw Error('Accès non autorisé.');
 const uid=session.user.id,live=()=>g===generation&&session?.user?.id===uid&&$('space').value===s.slug&&current==='Inscriptions en attente'&&c.isConnected&&v81CanManage(s);
 const top=el('div',null,c);top.className='v822-inscription-top';
 const heading=el('h3','Demandes à traiter',top);
 button(top,'Comptes élèves',()=>{if(live()){current=v81AccountModule;return render();}});
 const details=el('details',null,c);details.className='card v822-form-link';el('summary','Formulaire public et QR code',details);
 const link=new URL('inscription-v733.html?structure='+s.slug.toUpperCase(),location.href).href;
 const a=el('a','Ouvrir le formulaire public',details);a.href=link;a.target='_blank';a.rel='noopener noreferrer';
 button(details,'Copier le lien',async()=>{if(live()){await navigator.clipboard.writeText(link);notice('Lien copié.');}});
 try{const canvas=window.makeInscriptionQR(link);canvas.style.cssText='display:block;width:220px;max-width:100%;height:auto';canvas.setAttribute('aria-label','QR code inscription '+names[s.slug]);details.append(canvas);const download=el('a','Télécharger le QR code',details);download.href=canvas.toDataURL('image/png');download.download='inscription-'+s.slug+'.png';}catch(e){el('p','QR code indisponible : '+e.message,details);}
 const rows=await api('inscription_requests?structure=eq.'+s.slug.toUpperCase()+'&statut=eq.pending&order=created_at.asc');
 if(!live())return;
 if(!Array.isArray(rows)||rows.some(r=>!v822RequestValid(r,s)))throw Error('Demandes hors périmètre ou réponse incohérente.');
 heading.textContent=rows.length+' demande(s) à traiter';
 if(!rows.length)el('p','Aucune inscription en attente.',c);
 for(const r of rows){
  const card=el('section',null,c);card.className='card v822-registration';
  el('h3',[r.prenom,r.nom].filter(Boolean).join(' ')||'Demande sans nom',card);
  el('p',[r.nom_chien?'Chien : '+r.nom_chien:'',r.email||'E-mail absent'].filter(Boolean).join(' · '),card);
  const review=el('div',null,card);review.className='v822-registration-review';review.hidden=true;
  const inspect=button(card,'Examiner la demande',async()=>{
   if(!live())return;
   if(!review.hidden){review.hidden=true;review.replaceChildren();inspect.textContent='Examiner la demande';return;}
   review.hidden=false;inspect.textContent='Fermer la demande';await drawReview();
  });
  async function drawReview(){
   review.replaceChildren();
   const contact=el('div',null,review);contact.className='v822-fields';
   for(const [k,l] of Object.entries({email:'E-mail',telephone:'Téléphone',date_naissance:'Naissance',adresse:'Adresse',code_postal:'Code postal',ville:'Ville',nom_chien:'Chien',race_chien:'Race',sexe_chien:'Sexe',naissance_chien:'Naissance du chien',experience:'Expérience',commentaires:'Commentaires'}))if(r[k])el('p',l+' : '+r[k],contact);
   const consent=el('p',r.consentement_rgpd===true?'Consentement RGPD enregistré.':'Consentement RGPD manquant : validation bloquée.',review);
   consent.className=r.consentement_rgpd===true?'v822-ok':'v822-warning';
   const status=el('p','Vérification des identités…',review);
   let matches;
   try{matches=v822Matches(await api('rpc/find_inscription_matches','POST',{p_request_id:r.id}));}
   catch(e){if(live()){status.textContent='Vérification indisponible : '+e.message;button(review,'Réessayer la vérification',drawReview);}return;}
   if(!live())return;
   status.textContent=matches.length?'Identités correspondantes : sélectionne uniquement la bonne personne.':'Aucune identité correspondante. Un nouveau dossier sera créé.';
   let selection=null;const options=el('div',null,review);
   const eligible=matches.filter(v822CanChoose);
   for(const m of matches){
    const l=el('label',null,options);l.className='v822-match';
    const input=el('input',null,l);input.type='radio';input.name='match-'+r.id;input.value=m.client_id;input.disabled=!v822CanChoose(m);
    const copy=el('span',null,l);el('strong',[m.firstname,m.lastname,names[m.structure]||m.structure].filter(Boolean).join(' · '),copy);
    el('span',[m.email,m.phone,m.active?'Identité active':'Fiche inactive'].filter(Boolean).join(' · '),copy);
    input.onchange=()=>{selection=m;update();};
   }
   if(matches.length&&!eligible.length)el('p','Aucune identité active admissible. Laisse la demande en attente.',review);
   const checkLabel=el('label',null,review);checkLabel.className='v822-invite';
   const invite=el('input',null,checkLabel);invite.type='checkbox';invite.disabled=r.consentement_rgpd!==true||!v822ValidEmail(r.email);
   el('span','Activer aussi l’accès élève si possible (envoi éventuel d’une invitation à '+(r.email||'l’adresse renseignée')+').',checkLabel);
   const approve=el('button','Valider et intégrer',review);approve.type='button';approve.className='v812-primary';
   function update(){approve.disabled=r.consentement_rgpd!==true||(matches.length>0&&!v822CanChoose(selection));approve.textContent=(matches.length?'Rattacher et valider':'Créer et valider')+(invite.checked?' + accès élève':'');}
   invite.onchange=update;update();
   approve.onclick=async()=>{
    if(busy||approve.disabled||!live())return;
    busy=true;approve.disabled=true;
    const existing=matches.length?selection?.client_id:null,wantsInvite=invite.checked;inspect.disabled=true;
    try{
     const result=await v822Integrate(s,r,existing,wantsInvite,live);
     if(!live())return;
     if(result.needsReview){notice('Une nouvelle correspondance nécessite une vérification. Rien n’a été intégré.');await drawReview();return;}
     await render();notice('Inscription intégrée avec succès. '+result.account);
    }catch(e){if(live()){
      notice(e.message+' Actualise les demandes avant toute nouvelle tentative.');
      review.replaceChildren();el('p','Validation non confirmée. Vérifie l’état de la demande.',review);
      button(review,'Actualiser les demandes',render);
     }}
    finally{busy=false;inspect.disabled=false;}
   };
  }
  button(card,'Refuser',async()=>{
   if(!live()||!confirm('Refuser cette demande ?'))return;
   const changed=await api('inscription_requests?id=eq.'+r.id+'&structure=eq.'+s.slug.toUpperCase()+'&statut=eq.pending','PATCH',{statut:'rejected',date_validation:new Date().toISOString()});
   if(!live())return;if(!Array.isArray(changed)||changed.length!==1||changed[0].id!==r.id)throw Error('Refus non confirmé. Actualise les demandes.');
   await render();notice('Demande refusée.');
  });
 }
}
