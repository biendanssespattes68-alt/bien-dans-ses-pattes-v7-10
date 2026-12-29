'use strict';
// V8.1 — registre administratif des comptes. Lecture seule jusqu'à
// confirmation individuelle via le mécanisme d'activation existant.
const v81AccountModule='Comptes élèves';
const v81AccountStates=Object.freeze({
 already_linked:['Accès confirmé','ready','Compte associé, e-mail confirmé et droits élève actifs.'],
 invitation_required:['Invitation à envoyer','action','Inscription validée. Vérifie le compte pour proposer une invitation.'],
 existing_account:['Association à finaliser','action','Compte confirmé. Vérifie son identité avant association.'],
 confirmation_pending:['Confirmation en attente','pending','L’adresse e-mail du compte n’est pas encore confirmée.'],
 registration_required:['Inscription à régulariser','registration','Demande une inscription personnelle puis valide le rattachement au dossier existant.'],
 email_invalid:['E-mail absent ou invalide','check','Vérifie les coordonnées dans la fiche élève.'],
 email_reserved:['Adresse de démonstration','check','Adresse réservée aux exemples : aucune invitation réelle.'],
 email_shared:['E-mail partagé','check','Plusieurs identités utilisent cette adresse. Vérifie avant toute activation.'],
 identity_missing:['Identité à compléter','check','Le dossier ne possède pas encore d’identité de référence.'],
 identity_conflict:['Identité en conflit','check','Un compte correspondant est déjà associé à une autre identité ou fiche.'],
 account_conflict:['Compte incompatible','check','Les informations du compte et de la fiche ne correspondent pas.'],
 role_conflict:['Droits à vérifier','check','Les droits de ce compte ne correspondent pas à un accès élève actif.'],
 account_blocked:['Compte bloqué','check','Ce compte est désactivé ou bloqué. Vérification nécessaire.'],
 inactive:['Dossier inactif','inactive','Aucune activation depuis ce registre.']
});
const v81AccountFilters=[['all','Tous les dossiers actifs'],['ready','Accès confirmés'],['action','À activer / associer'],['pending','Confirmation en attente'],['registration','Inscription à régulariser'],['check','À vérifier'],['inactive','Inactifs / archivés']];
const v81CanManage=s=>s?.role==='admin'&&session?.user?.id===v743Owner;
const v81Normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function v81AccountGroup(status){return Object.hasOwn(v81AccountStates,status)?v81AccountStates[status][1]:'check';}
function v81AccountTally(rows){const counts={all:0,ready:0,action:0,pending:0,registration:0,check:0,inactive:0};for(const r of rows){const group=v81AccountGroup(r.status);counts[group]++;if(group!=='inactive')counts.all++;}return counts;}
function v81FilterAccounts(rows,mode,query){const q=v81Normalize(query);return rows.filter(r=>(mode==='all'?v81AccountGroup(r.status)!=='inactive':v81AccountGroup(r.status)===mode)&&v81Normalize([r.firstname,r.lastname,r.email].filter(Boolean).join(' ')).includes(q));}
function v81RegistryRows(result,spaceId){
 if(!Array.isArray(result))throw Error('Registre indisponible.');
 const seen=new Set();for(const r of result){if(r.space_id!==spaceId||!v742Uuid.test(r.id||'')||seen.has(r.id))throw Error('Réponse de registre incohérente.');seen.add(r.id);}
 return result;
}
function v81DashboardLink(grid,s){
 if(!v81CanManage(s))return;const card=el('button',null,grid);card.type='button';card.className='card v8-stat v81-dashboard-link';
 el('span','🔐',card).className='v8-stat-icon';el('strong','Accès élèves',card);el('span','Comptes, invitations et inscriptions',card);card.onclick=()=>{current=v81AccountModule;render()};
}
async function v81AccountRegistry(c,s,g){
 if(!v81CanManage(s))throw Error('Accès non autorisé.');
 const user=session.user.id,live=()=>g===generation&&session?.user?.id===user&&$('space').value===s.slug&&current===v81AccountModule;
 let rows=[],limit=25;
 const metrics=el('div',null,c);metrics.className='v81-account-metrics';
 const tools=el('div',null,c);tools.className='v81-account-tools';
 const search=field(tools,'Rechercher un élève (nom, prénom ou e-mail)','','search');
 const filter=select(tools,'Statut',v81AccountFilters);
 const registration=new URL('inscription-v733.html?structure='+s.slug.toUpperCase(),location.href).href;
 const links=el('div',null,c);links.className='v81-account-links';
 const form=el('a','Formulaire public d’inscription',links);form.href=registration;form.target='_blank';form.rel='noopener noreferrer';
 button(links,'Copier le lien d’inscription',async()=>{if(!live())return;await navigator.clipboard.writeText(registration);notice('Lien copié. Aucun message envoyé.');});
 button(links,'Inscriptions en attente',()=>{if(live()){current='Inscriptions en attente';return render()}});
 const updated=el('p','Chargement du registre…',c);updated.className='v742-caption';updated.setAttribute('role','status');
 const list=el('div',null,c);list.className='v81-account-list';
 const more=button(c,'Afficher plus de dossiers',()=>{limit+=25;draw()});more.hidden=true;
 function drawMetrics(){
  metrics.replaceChildren();const counts=v81AccountTally(rows);
  for(const [key,label] of v81AccountFilters){
   const b=el('button',null,metrics);b.type='button';b.className='v81-metric';b.dataset.group=key;b.setAttribute('aria-pressed',String(filter.value===key));
   el('strong',String(counts[key]),b);el('span',label,b);b.onclick=()=>{filter.value=key;limit=25;draw()};
  }
 }
 function draw(){
  if(!live())return;drawMetrics();list.replaceChildren();const visible=v81FilterAccounts(rows,filter.value,search.value);
  updated.textContent=visible.length+' dossier(s) · '+Math.min(limit,visible.length)+' affiché(s)';
  more.hidden=visible.length<=limit;
  if(!visible.length){el('p','Aucun dossier correspondant.',list);return;}
  for(const r of visible.slice(0,limit)){
   const state=Object.hasOwn(v81AccountStates,r.status)?v81AccountStates[r.status]:['À vérifier','check','Statut inconnu. Actualise le registre.'];
   const card=el('article',null,list);card.className='card v81-account-card';
   const header=el('div',null,card);header.className='v81-account-head';
   el('h3',[r.firstname,r.lastname].filter(Boolean).join(' ')||'Dossier sans nom',header);
   const badge=el('span',state[0],header);badge.className='v742-status v81-account-status';badge.dataset.group=state[1];
   el('p',r.email||'E-mail non renseigné',card).className='v81-account-email';
   el('p',state[2],card).className='v81-account-hint';
   const timestamps=el('div',null,card);timestamps.className='v81-account-dates';
   if(r.invited_at)v743Line(timestamps,'Invitation',v742Timestamp(r.invited_at));
   if(r.confirmed_at)v743Line(timestamps,'Confirmation',v742Timestamp(r.confirmed_at));
   if(r.last_sign_in_at)v743Line(timestamps,'Dernière connexion',v742Timestamp(r.last_sign_in_at));
   else if(r.status==='already_linked')v743Line(timestamps,'Dernière connexion','Non renseignée');
   const actions=el('div',null,card);actions.className='v81-account-actions';
   button(actions,'Consulter la fiche',async()=>{if(!live())return;current=modules[1];for(const b of $('nav').querySelectorAll('button'))b.classList.toggle('active',b.textContent===moduleLabel(current,s));await v743OpenDossier(s,r.id);});
   if(['invitation_required','existing_account','confirmation_pending'].includes(r.status)){
    const manage=button(actions,'Gérer le compte',()=>{if(!live())return;if(panel.hidden){panel.hidden=false;if(!panel.children.length)accountControls(panel,r,s,reload);manage.textContent='Fermer';}else{panel.hidden=true;panel.replaceChildren();manage.textContent='Gérer le compte';}manage.setAttribute('aria-expanded',String(!panel.hidden));});
    const panel=el('div',null,card);panel.className='v81-account-controls';panel.hidden=true;manage.setAttribute('aria-expanded','false');
   }
  }
 }
 async function reload(){
  if(!live())return;const data=await api('rpc/get_client_account_registry_v81','POST',{p_space_id:s.id});
  if(!live())return;rows=v81RegistryRows(data,s.id);draw();
 }
 search.oninput=filter.onchange=()=>{limit=25;draw()};
 await reload();
}
