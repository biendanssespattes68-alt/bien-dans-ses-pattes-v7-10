'use strict';
// BDSP-only AFC verification; no external enrollment or payment.
const v814Table='afc_memberships_v814';
const v814Fields='id,space_id,person_id,status,membership_number,valid_from,valid_until,verified_at,verified_by,created_at,updated_at';
const v814Statuses=Object.freeze({pending:'À vérifier',verified:'Adhésion vérifiée',not_valid:'Non valide / non adhérent'});
const v814AfcUrl='https://acs.alliance-canine.fr/modules/adhesion/vue.php';
const v814CanUse=s=>s?.slug==='bdsp'&&v81CanManage(s);
function v814Date(d){
 if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
 const n=new Date(d+'T00:00:00Z');return Number.isFinite(n.getTime())&&n.toISOString().slice(0,10)===d;
}
function v814ValidAt(rows,date){
 return v814Date(date)&&Array.isArray(rows)&&rows.some(r=>r.status==='verified'&&r.verified_at&&r.verified_by&&v814Date(r.valid_from)&&v814Date(r.valid_until)&&r.valid_from<=date&&r.valid_until>=date);
}
function v814State(rows,date){
 if(!v814Date(date))return 'Date à renseigner';
 if(v814ValidAt(rows,date))return 'Vérifiée et valable';
 if(!rows?.length)return 'Aucune adhésion enregistrée';
 if(rows.some(r=>r.status==='pending'))return 'À vérifier';
 if(rows.some(r=>r.status==='verified'&&r.valid_until<date))return 'Expirée à cette date';
 if(rows.some(r=>r.status==='verified'&&r.valid_from>date))return 'Pas encore valable à cette date';
 return 'Non valide à cette date';
}
function v814Row(r,s,personId){
 return r?.space_id===s.id&&(!personId||r.person_id===personId)&&v743ValidId(r.id)&&v743ValidId(r.person_id)&&Object.hasOwn(v814Statuses,r.status)&&
 (r.membership_number==null||typeof r.membership_number==='string'&&r.membership_number.length<=120)&&
 (r.valid_from==null||v814Date(r.valid_from))&&(r.valid_until==null||v814Date(r.valid_until))&&
 (!r.valid_from||!r.valid_until||r.valid_from<=r.valid_until)&&Number.isFinite(Date.parse(r.updated_at))&&
 (r.status==='verified'?v814Date(r.valid_from)&&v814Date(r.valid_until)&&Number.isFinite(Date.parse(r.verified_at))&&v743ValidId(r.verified_by):r.verified_at==null&&r.verified_by==null);
}
async function v814Load(s,personId=null){
 if(!v814CanUse(s))throw Error('Accès au suivi AFC non autorisé.');
 const scope='space_id=eq.'+v743Id(s.id)+(personId?'&person_id=eq.'+v743Id(personId):'');
 const rows=await v743Paged(v814Table,scope+'&select='+v814Fields,'updated_at.desc,id.asc');
 if(!Array.isArray(rows)||rows.some(r=>!v814Row(r,s,personId)))throw Error('Réponse de suivi AFC incohérente.');
 return rows;
}
function v814Group(rows){
 const map=new Map();for(const r of rows||[]){if(!map.has(r.person_id))map.set(r.person_id,[]);map.get(r.person_id).push(r);}return map;
}
function v814Data(input){
 const status=input.status,number=String(input.membership_number??'').trim()||null,from=input.valid_from||null,until=input.valid_until||null;
 if(!Object.hasOwn(v814Statuses,status))throw Error('État AFC inconnu.');
 if(number&&(number.length>120||/[\x00-\x1f\x7f]/.test(number)))throw Error('Référence AFC invalide.');
 if((from&&!v814Date(from))||(until&&!v814Date(until))||(from&&until&&from>until))throw Error('Dates AFC incohérentes.');
 if(status==='verified'&&(!from||!until))throw Error('Pour vérifier l’adhésion AFC, renseigne les dates réelles de début et de fin de validité.');
 return {status,membership_number:number,valid_from:from,valid_until:until};
}
async function v814Save(s,client,existing,input,live){
 if(!v814CanUse(s)||!client?.active||!v743ValidId(client.person_id)||!live())throw Error('Suivi AFC non autorisé ou contexte changé.');
 if(existing&&!v814Row(existing,s,client.person_id))throw Error('Période AFC incohérente.');
 const data=v814Data(input);
 const scope='space_id=eq.'+v743Id(s.id)+'&person_id=eq.'+v743Id(client.person_id);
 const rows=existing
  ?await api(v814Table+'?'+scope+'&id=eq.'+v743Id(existing.id)+'&updated_at=eq.'+encodeURIComponent(existing.updated_at)+'&select='+v814Fields,'PATCH',data)
  :await api(v814Table+'?select='+v814Fields,'POST',{...data,space_id:s.id,person_id:client.person_id});
 if(!Array.isArray(rows)||rows.length!==1||!v814Row(rows[0],s,client.person_id)||(existing&&rows[0].id!==existing.id))throw Error('Adhésion AFC non enregistrée ou modifiée ailleurs. Actualise le dossier.');
 return rows[0];
}
function v814Editor(parent,s,client,existing,live,refresh){
 if(!v814CanUse(s)||!client?.active||!v743ValidId(client.person_id)||!live())return;
 const box=el('details',null,parent);box.className='v742-history';el('summary',existing?'Modifier cette période':'Ajouter une adhésion / un renouvellement',box);
 const form=formFields(box,[['status','État de l’adhésion AFC',null,Object.entries(v814Statuses)],['membership_number','Numéro AFC (si disponible)'],['valid_from','Valable du','date'],['valid_until','Valable jusqu’au','date']],{status:'pending',...existing});
 el('p','Renseigne uniquement les informations confirmées par le justificatif AFC. Aucun compte externe n’est créé.',box).className='v742-caption';
 const active=()=>live()&&box.isConnected&&v814CanUse(s);
 button(box,'Enregistrer l’adhésion AFC',async()=>{
  if(!active())return;const input=v814Data(form());
  if(input.status==='verified'&&!confirm('Confirmer que tu as vérifié l’adhésion AFC du conducteur et les dates figurant sur son justificatif ?'))return;
  if(existing?.status==='verified'&&input.status!=='verified'&&!confirm('Cette période ne permettra plus de valider un nouvel examen. Confirmer la modification ?'))return;
  await v814Save(s,client,existing,input,active);
  if(active()){notice('Adhésion AFC enregistrée.');await refresh();}
 });
}
function v814Panel(parent,s,client,rows,date,live,refresh,{candidate=false}={}){
 if(!v814CanUse(s)||!client||!live())return;
 if(!v743ValidId(client.person_id)){el('p','Identité du conducteur à compléter avant le suivi AFC.',parent);return;}
 const section=el('div',null,parent);section.className='v814-membership';
 const h=el('div',null,section);h.className='v814-heading';el('strong','Adhésion AFC',h);
 v743Badge(h,v814State(rows,date),v814ValidAt(rows,date)?'valid':'inactive');
 if(!rows.length)el('p',candidate?'Adhésion AFC à vérifier avant toute décision d’examen.':'Aucun suivi AFC enregistré. À renseigner uniquement si cet élève souhaite passer un examen.',section).className='v742-caption';
 else el('p','Les périodes précédentes sont conservées lors des renouvellements.',section).className='v742-caption';
 if(candidate&&!v814ValidAt(rows,date))el('p','Tu peux préparer l’examen, mais aucun résultat ne pourra être validé sans adhésion AFC vérifiée et valable à sa date.',section).className='v742-caption';
 for(const r of rows){
  const card=el('div',null,section);card.className='v814-period';
  el('strong',v814Statuses[r.status],card);
  v743Line(card,'N° AFC',r.membership_number);
  v743Line(card,'Période',[r.valid_from?v742Date(r.valid_from):'Date de début non renseignée',r.valid_until?v742Date(r.valid_until):'Date de fin non renseignée'].join(' – '));
  if(r.verified_at)v743Line(card,'Vérifiée le',v742Timestamp(r.verified_at));
  v814Editor(card,s,client,r,live,refresh);
 }
 v814Editor(section,s,client,null,live,refresh);
 if(candidate||rows.length){
  const a=el('a','Formulaire officiel d’adhésion AFC',section);a.href=v814AfcUrl;a.target='_blank';a.rel='noopener noreferrer';
 }
}
