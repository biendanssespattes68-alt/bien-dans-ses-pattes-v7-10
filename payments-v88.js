'use strict';
// V8.8: dated entry, corrections and revision history. No reservation is a receipt.
const v88Methods=[['','Choisir le mode'],['cash','Espèces'],['cheque','Chèque'],['transfer','Virement'],['card','Carte'],['online','En ligne'],['other','Autre']];
const v88Snapshot=p=>({client_id:p.client_id,package_id:p.package_id??null,amount:Number(p.amount),payment_date:p.payment_date,payment_method:p.payment_method,status:p.status,reference:p.reference??null});
function v88PackSnapshot(data,id){
 if(!id)return null;
 const p=data.packages.find(x=>x.id===id);
 if(!p)throw Error('Forfait introuvable.');
 const price=v87Cents(p.purchase_price);
 if(price==null)throw Error('Prix du forfait à vérifier.');
 const received=data.payments.filter(x=>x.package_id===id&&x.space_id===p.space_id&&v87Received(x)).reduce((n,x)=>n+v87Amount(x),0);
 return {paid:p.paid===true,price:price/100,received:received/100};
}
const v88Equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function v88Draft(data,s,values,original=null,action='create',today=v84Day()){
 if(!v87CanUse(s))throw Error('Accès aux règlements non autorisé.');
 if(!['create','correct','cancel'].includes(action)||((action==='create')!==!original))throw Error('Opération invalide.');
 const clientId=original?.client_id??values.clientId;
 const packageId=original?original.package_id??null:values.packageId==='__unit'?null:values.packageId;
 if(!original&&!values.packageId)throw Error('Choisis le forfait concerné ou Hors forfait.');
 if(!data.clients.some(c=>c.id===clientId&&c.space_id===s.id))throw Error('Choisis un dossier élève.');
 if(packageId&&!data.packages.some(p=>p.id===packageId&&p.space_id===s.id&&p.client_id===clientId))throw Error('Ce forfait ne correspond pas à cet élève.');
 if(original){
  const currentRow=data.payments.find(p=>p.id===original.id&&p.space_id===s.id);
  if(!currentRow||!v88Equal(v88Snapshot(currentRow),v88Snapshot(original)))throw Error('Ce règlement a changé. Actualise le journal.');
  if(!['received','pending'].includes(original.status))throw Error('Ce règlement est conservé en lecture seule.');
 }
 const cancel=action==='cancel';
 const cents=v87Cents(cancel?original.amount:values.amount),date=cancel?original.payment_date:values.date,method=cancel?original.payment_method:values.method;
 const status=cancel?'cancelled':original?values.status:'received';
 const reference=cancel?original.reference??null:String(values.reference??'').trim()||null,reason=String(values.reason??'').trim()||null;
 if(!cancel&&(cents==null||cents<=0||cents>9999999999))throw Error('Indique le montant réellement reçu, avec deux décimales au maximum.');
 if(!cancel&&(!v87DateValid(date)||date>today))throw Error('Indique la date réelle du règlement, même ancienne (pas de date future).');
 if(!cancel&&!Object.hasOwn(v87Methods,method))throw Error('Choisis le mode de règlement.');
 if(!cancel&&!['received','pending'].includes(status))throw Error('Choisis un état valide.');
 if(original&&!reason)throw Error('Indique le motif de la correction ou de l’annulation.');
 if((reason?.length||0)>450||(reference?.length||0)>150)throw Error('Référence ou motif trop long.');
 const norm=x=>String(x??'').trim().toLowerCase();
 if(!cancel&&data.payments.some(p=>p.space_id===s.id&&p.id!==original?.id&&p.status!=='cancelled'&&(
  (!!reference&&norm(p.reference)===norm(reference))||
  (status==='received'&&p.status==='received'&&p.client_id===clientId&&(p.package_id??null)===packageId&&p.payment_date===date&&p.payment_method===method&&v87Amount(p)===cents&&(!reference||!norm(p.reference)||norm(p.reference)===norm(reference)))
 )))throw Error('Règlement similaire ou référence déjà enregistrée. Vérifie le journal.');
 const pack=v88PackSnapshot(data,packageId);
 const old=original&&original.status==='received'?v87Amount(original):0;
 const projected=pack?v87Cents(pack.received)-old+(status==='received'?cents:0):null;
 const price=pack?v87Cents(pack.price):null;
 const canPreserve=!!pack&&pack.paid&&projected<price,preserve=canPreserve&&values.preserve===true;
 return {payload:{p_space_id:s.id,p_payment_id:original?.id??values.id,p_action:action,p_client_id:clientId,p_package_id:packageId??null,p_amount:cents/100,p_payment_date:date,p_payment_method:method,p_status:status,p_reference:reference,p_reason:reason,p_expected:original?v88Snapshot(original):null,p_expected_package:pack,p_preserve_paid:preserve},pack,projected,price,canPreserve};
}
function v88DateAndTime(x){const t=new Date(x);return Number.isFinite(t.getTime())?t.toLocaleString('fr-FR',{timeZone:'Europe/Paris'}):'Date inconnue';}
function v88RevisionText(row){
 if(!row)return '—';
 return [v87Euro(v87Cents(row.amount)||0),v742Date(row.payment_date),v87Methods[row.payment_method]||row.payment_method,v87Statuses[row.status]||row.status,row.reference&&'Réf. '+row.reference].filter(Boolean).join(' · ');
}
function v88History(parent,s,p,live){
 const details=el('details',null,parent);details.className='v88-history';el('summary','Historique des modifications',details);
 const history=el('div',null,details);let loaded=false,loading=false;
 details.addEventListener('toggle',async()=>{
  if(!details.open||loaded||loading||!live()||!details.isConnected)return;
  loading=true;history.replaceChildren();el('p','Chargement…',history);
  try{
   const rows=await v743Paged('payment_revisions_v88','space_id=eq.'+v743Id(s.id)+'&payment_id=eq.'+v743Id(p.id)+'&select=id,space_id,payment_id,changed_at,action,reason,before_values,after_values','changed_at.desc,id.asc');
   if(!live()||!details.isConnected)return;
   history.replaceChildren();const scoped=rows.filter(x=>x.space_id===s.id&&x.payment_id===p.id);
   if(!scoped.length)el('p','Pas encore de modification enregistrée depuis la V8.8.',history);
   const actions={created:'Saisie',corrected:'Correction',cancelled:'Annulation',deleted:'Suppression externe'};
   for(const r of scoped){
    const row=el('div',null,history);row.className='v88-revision';
    el('strong',(actions[r.action]||r.action)+' · '+v88DateAndTime(r.changed_at),row);
    if(r.reason)el('p',r.reason,row);
    if(r.before_values)el('p','Avant : '+v88RevisionText(r.before_values),row);
    if(r.after_values)el('p','Après : '+v88RevisionText(r.after_values),row);
   }
   loaded=true;
  }catch(e){if(live()&&details.isConnected){history.replaceChildren();el('p','Historique indisponible : '+e.message+' · referme puis réouvre pour réessayer.',history);}}
  finally{loading=false;}
 });
}
function v88PaymentPanel(parent,s,data,opts={}){
 if(!v87CanUse(s)||!opts.live())return;
 const original=opts.payment||null,fixed=!!original||!!opts.packageId;
 const card=v87FinanceSection(parent,original?'Modifier le règlement':'Saisir / régulariser un règlement');card.classList.add('v88-editor');
 const live=()=>opts.live()&&card.isConnected;
 el('p',original?'Corrige la date réelle, le montant, le mode ou l’état. Le journal conserve les versions précédentes.':'Saisis uniquement un montant effectivement reçu, même si le règlement remonte à plusieurs mois. Une réservation, un cadeau ou une séance déjà incluse dans un forfait n’est pas un nouveau règlement.',card).className='v85-muted';
 let cl,pk,clientId=original?.client_id??opts.clientId??'',packageId=original?original.package_id??'__unit':opts.packageId??'';
 if(fixed){
  el('strong',v87ClientName(data,clientId)+' · '+(packageId==='__unit'?'Hors forfait':v87PackName(data,packageId)),card);
 }else{
  cl=searchSelect(card,'Élève',data.clients.map(c=>[c.id,v87ClientName(data,c.id)+(c.active!==true||c.archived_at?' (historique)':'')]));
  if(clientId)cl.value=clientId;
  pk=select(card,'À rapprocher de',[['','Choisir']]);
 }
 const amount=field(card,'Montant réellement encaissé (€)',original?.amount??'','number');amount.min='0.01';amount.max='99999999.99';amount.step='0.01';amount.inputMode='decimal';
 const date=field(card,'Date réelle du règlement',original?.payment_date??'','date');date.max=v84Day();
 const mode=select(card,'Mode de règlement',v88Methods);mode.value=original?.payment_method??'';
 const ref=field(card,'Référence (facultative : reçu, chèque, virement…)',original?.reference??'');ref.maxLength=150;
 const state=original?select(card,'État',[['received','Reçu'],['pending','En attente']]):null;if(state)state.value=original.status;
 const reason=field(card,original?'Motif de la modification / annulation (obligatoire)':'Note de régularisation (facultative)');reason.maxLength=450;
 const info=el('div',null,card);info.className='v88-pack-info';
 const preserveWrap=el('label',null,info);preserveWrap.className='v88-check';
 const preserve=el('input',null,preserveWrap);preserve.type='checkbox';
 el('span','Conserver le statut historique « marqué réglé » si le journal reste incomplet',preserveWrap);
 const packText=el('p',null,info);
 const feedback=el('p',null,card);feedback.setAttribute('role','status');
 function getValues(){return {clientId,packageId,amount:amount.value,date:date.value,method:mode.value,reference:ref.value,status:state?.value||'received',reason:reason.value,preserve:preserve.checked};}
 function packInfo(reset=false){
  if(!packageId||packageId==='__unit'){info.hidden=true;preserve.checked=false;return;}
  const pack=v88PackSnapshot(data,packageId);info.hidden=false;
  preserveWrap.hidden=!pack.paid;
  if(reset)preserve.checked=pack.paid&&pack.received<pack.price;
  const before=v87Cents(pack.received),newAmount=v87Cents(amount.value),old=original?.status==='received'?v87Amount(original):0;
  const projected=newAmount==null?null:before-old+((state?.value||'received')==='received'?newAmount:0);
  packText.textContent='Prix : '+v87Euro(v87Cents(pack.price))+' · Journal reçu : '+v87Euro(before)+' · '+(pack.paid?'Marqué réglé':'Non marqué réglé')+(projected==null?'':' · Après saisie : '+v87Euro(projected));
 }
 function populate(){
  if(!cl)return;clientId=cl.value;pk.replaceChildren();
  const options=[['','Choisir'],['__unit','Hors forfait — séance ou autre prestation'],...data.packages.filter(p=>p.client_id===clientId&&p.space_id===s.id).map(p=>[p.id,v87PackName(data,p.id)+' · '+v742Date(p.purchase_date)+' · '+v87Euro(v87Cents(p.purchase_price)||0)+(p.paid?' · marqué réglé':'')+(!p.active?' · historique':'')])];
  for(const [id,label] of options){const o=el('option',label,pk);o.value=id;}
  if(options.some(x=>x[0]===packageId))pk.value=packageId;else packageId='';
  packInfo(true);
 }
 if(cl){cl.addEventListener('change',()=>{packageId='';populate();});pk.addEventListener('change',()=>{packageId=pk.value;packInfo(true);});populate();}
 else packInfo(true);
 amount.addEventListener('input',()=>packInfo());if(state)state.addEventListener('change',()=>packInfo());
 const actions=el('div',null,card);actions.className='v84-actions';
 let submitted=false;
 async function save(action){
  if(!live()||submitted)return;
  const values={...getValues(),id:original?.id??crypto.randomUUID()};
  const prepared=v88Draft(data,s,values,original,action);
  const newest=await v87Load(s);if(!live())return;
  const draft=v88Draft(newest,s,values,original,action);
  if(!v88Equal(prepared.pack,draft.pack))throw Error('État du forfait modifié ailleurs. Ferme cette saisie et actualise le journal.');
  const p=draft.payload;
  let detail=action==='cancel'?'Annuler cette écriture du journal (aucun remboursement bancaire) ?':(action==='correct'?'Confirmer la correction ?':'Confirmer le règlement réellement reçu ?');
  detail+='\n'+v87ClientName(newest,p.p_client_id)+' · '+v87Euro(v87Cents(p.p_amount))+' · '+v742Date(p.p_payment_date)+' · '+v87Methods[p.p_payment_method]+' · '+v87Statuses[p.p_status];
  if(draft.pack)detail+='\n'+v87PackName(newest,p.p_package_id)+' · Journal après : '+v87Euro(draft.projected)+(p.p_preserve_paid?' · Statut historique réglé conservé (journal incomplet).':draft.projected>=draft.price?' · Forfait réglé.':' · Forfait non marqué réglé.');
  else detail+='\nHors forfait.';
  if(!confirm(detail+'\nAucun décompte de séance.'))return;
  if(!live())return;
  submitted=true;feedback.textContent='Enregistrement en cours…';
  let result;
  try{
   result=await api('rpc/save_payment_v88','POST',p);
   if(result?.id!==p.p_payment_id||result.space_id!==s.id||result.client_id!==p.p_client_id||(result.package_id??null)!==p.p_package_id||result.status!==p.p_status||v87Cents(result.amount)!==v87Cents(p.p_amount)||result.payment_date!==p.p_payment_date||result.payment_method!==p.p_payment_method)throw Error('Confirmation du serveur incomplète.');
  }catch(e){
   if(live()){
    feedback.textContent='Enregistrement non confirmé. '+e.message+' Actualise le journal avant toute nouvelle saisie.';
    notice(feedback.textContent);
   }
   return;
  }
  if(live()){
   feedback.textContent='Écriture enregistrée.';
   try{await opts.reload(result);notice(action==='cancel'?'Écriture annulée, historique conservé.':action==='correct'?'Règlement corrigé, historique conservé.':'Règlement enregistré à sa date réelle.');}
   catch(e){notice('Écriture enregistrée. Actualise l’affichage : '+e.message);}
  }
 }
 button(actions,original?'Enregistrer la correction':'Enregistrer le règlement',()=>save(original?'correct':'create'));
 if(original){const cancel=button(actions,'Annuler cette écriture',()=>save('cancel'));cancel.classList.add('v88-cancel');v88History(card,s,original,live);}
 button(actions,'Fermer',()=>card.remove());
 return card;
}

// Dossier: the already-selected student and linked package cannot be changed here.
async function v88DossierEditor(parent,ctx,clientId,options){
 const live=()=>ctx.live()&&parent.isConnected&&v87CanUse(ctx.s);
 if(!live())return;
 const data=await v87Load(ctx.s);if(!live())return;
 parent.querySelector('.v88-editor')?.remove();
 v88PaymentPanel(parent,ctx.s,data,{clientId,...options,live,reload:ctx.reopen});
 parent.querySelector('.v88-editor')?.scrollIntoView({block:'start',behavior:'smooth'});
}
