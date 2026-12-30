'use strict';
// V8.23 — credit exactly one session, using the existing owner-restricted RLS
// and V7.42 audit trigger. Never edit usage, payment, expiration or participants.
const v823CreditFields='id,space_id,client_id,service_id,active,expiry_date,total_sessions,used_sessions,remaining_sessions';
function v823CreditEligible(s,p,c,day=v742Today()){
 return !!(v87CanUse(s)&&v743ValidId(s.id)&&p&&c&&v743ValidId(p.id)&&v743ValidId(p.service_id)&&v743ValidId(c.id)&&p.client_id===c.id&&p.space_id===s.id&&c.space_id===s.id&&c.active===true&&!c.archived_at&&p.active===true&&/^\d{4}-\d{2}-\d{2}$/.test(p.expiry_date||'')&&p.expiry_date>=day&&Number.isInteger(p.total_sessions)&&p.total_sessions>0&&p.total_sessions<2147483647&&Number.isInteger(p.used_sessions)&&p.used_sessions>=0&&p.used_sessions<=p.total_sessions&&p.remaining_sessions===p.total_sessions-p.used_sessions);
}
function v823SamePackage(a,b){
 return !!a&&!!b&&v823CreditFields.split(',').every(k=>a[k]===b[k]);
}
function v823CreditQuery(s,p){
 return 'packages?space_id=eq.'+v743Id(s.id)+'&id=eq.'+v743Id(p.id)+'&client_id=eq.'+v743Id(p.client_id)+'&service_id=eq.'+v743Id(p.service_id)+'&active=eq.true&expiry_date=eq.'+p.expiry_date+'&total_sessions=eq.'+p.total_sessions+'&used_sessions=eq.'+p.used_sessions+'&remaining_sessions=eq.'+p.remaining_sessions+'&select='+v823CreditFields;
}
async function v823CreditOne(s,p,c,live){
 if(!live()||!v823CreditEligible(s,p,c))throw Error('Forfait non admissible ou contexte modifié.');
 const scope='space_id=eq.'+v743Id(s.id);
 const [cs,ps]=await Promise.all([
  api('clients?'+scope+'&id=eq.'+v743Id(c.id)+'&select=id,space_id,active,archived_at'),
  api('packages?'+scope+'&id=eq.'+v743Id(p.id)+'&client_id=eq.'+v743Id(c.id)+'&select='+v823CreditFields)
 ]);
 if(!live()||!Array.isArray(cs)||cs.length!==1||!Array.isArray(ps)||ps.length!==1||!v823CreditEligible(s,ps[0],cs[0])||!v823SamePackage(ps[0],p)||cs[0].id!==c.id)throw Error('Dossier ou forfait modifié : actualise avant de confirmer.');
 const saved=await api(v823CreditQuery(s,p),'PATCH',{total_sessions:p.total_sessions+1});
 const expected={...p,total_sessions:p.total_sessions+1,remaining_sessions:p.remaining_sessions+1};
 if(!Array.isArray(saved)||saved.length!==1||!v823SamePackage(saved[0],expected))throw Error('Crédit non confirmé : actualise le forfait et vérifie son historique avant toute nouvelle tentative.');
 return saved[0];
}
function v823SearchText(x){return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
function v823PackageMatches(query,c,service){
 const terms=v823SearchText(query).split(/\s+/).filter(Boolean),haystack=v823SearchText([c?.firstname,c?.lastname,service?.name].filter(Boolean).join(' '));
 return terms.every(t=>haystack.includes(t));
}
function v823CreditPanel(parent,s,p,c,serviceName,live,refresh){
 if(!v823CreditEligible(s,p,c))return;
 const wrap=el('div',null,parent);wrap.className='v823-credit';
 const title=el('button','Ajouter 1 séance',wrap);title.type='button';title.setAttribute('aria-expanded','false');
 const preview=el('div',null,wrap);preview.className='v823-credit-preview';preview.hidden=true;
 const label=[[c.firstname,c.lastname].filter(Boolean).join(' '),serviceName].filter(Boolean).join(' · ');
 el('strong',label||'Forfait sélectionné',preview);
 const balance=el('div',null,preview);balance.className='v823-credit-balance';
 el('span',p.remaining_sessions+' séance(s) restante(s)',balance);
 el('span','→',balance).setAttribute('aria-hidden','true');
 el('strong',(p.remaining_sessions+1)+' séance(s) restante(s)',balance);
 el('p','Capacité : '+p.total_sessions+' → '+(p.total_sessions+1)+'. Le prix, les séances utilisées et l’expiration restent inchangés. Le mouvement est horodaté.',preview);
 const actions=el('div',null,preview);actions.className='v823-credit-actions';
 const yes=el('button','Confirmer le crédit de 1 séance',actions);yes.type='button';yes.className='v812-primary';
 const cancel=el('button','Annuler',actions);cancel.type='button';
 const status=el('p','',preview);status.setAttribute('role','status');
 let locked=false;
 title.onclick=()=>{if(!live()||locked)return;preview.hidden=!preview.hidden;title.setAttribute('aria-expanded',String(!preview.hidden));};
 cancel.onclick=()=>{if(locked)return;preview.hidden=true;title.setAttribute('aria-expanded','false');};
 yes.onclick=async()=>{
  if(locked||busy||!live())return;locked=true;busy=true;yes.disabled=cancel.disabled=title.disabled=true;status.textContent='Vérification et crédit en cours…';
  let saved;
  try{saved=await v823CreditOne(s,p,c,live);}
  catch(e){if(live()){status.textContent=e.message+' Aucun nouvel essai automatique.';button(preview,'Actualiser avant de réessayer',refresh);}return;}
  finally{busy=false;}
  if(!live())return;
  try{await refresh();notice('Une séance ajoutée à '+(label||'ce forfait')+' · '+saved.remaining_sessions+' restante(s).');}
  catch{if(live()){status.textContent='Crédit confirmé. Actualise pour afficher le nouveau solde.';button(preview,'Actualiser le forfait',refresh);}}
 };
}
