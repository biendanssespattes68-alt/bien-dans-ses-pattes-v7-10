'use strict';
// V8.34: scoped, explicit actions within the existing administrator dossier.
function v834CanEdit(ctx,c){
 return !!(ctx?.live()&&ctx.s?.role==='admin'&&c?.space_id===ctx.s.id&&c.active===true&&!c.archived_at&&v743ValidId(c.id)&&spaces.some(s=>s.id===ctx.s.id&&s.slug===ctx.s.slug&&s.role==='admin'));
}
function v834Assert(ctx,c,financial=false){
 if(!v834CanEdit(ctx,c)||(financial&&!v87CanUse(ctx.s)))throw Error('Dossier ou accès modifié. Actualise la fiche.');
}
async function v834FreshClient(ctx,c,financial=false){
 v834Assert(ctx,c,financial);
 const rows=await api('clients?space_id=eq.'+v743Id(ctx.s.id)+'&id=eq.'+v743Id(c.id)+'&select=id,space_id,firstname,lastname,active,archived_at');
 v834Assert(ctx,c,financial);
 if(!Array.isArray(rows)||rows.length!==1||rows[0].id!==c.id||!v834CanEdit(ctx,rows[0]))throw Error('Dossier inactif ou modifié.');
 return rows[0];
}
function v834Exactly(rows,expected){
 return Array.isArray(rows)&&rows.length===1&&Object.entries(expected).every(([k,v])=>v==null?rows[0][k]==null:typeof v==='number'?rows[0][k]!=null&&rows[0][k]!==''&&Number(rows[0][k])===v:rows[0][k]===v);
}
function v834Name(v){return String(v||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');}
function v834DateValid(v){return typeof v==='string'&&v87DateValid(v);}
const v834DogFields=['name','breed','sex','birth_date','identification_number','mantrailing_level','education_level'];
function v834DogDraft(values){
 const draft=Object.fromEntries(v834DogFields.map(k=>[k,String(values[k]??'').trim()||null]));
 if(!draft.name||draft.name.length>100)throw Error('Renseigne le nom du chien (100 caractères maximum).');
 if(draft.birth_date&&(!v834DateValid(draft.birth_date)||draft.birth_date>v742Today()))throw Error('Date de naissance invalide.');
 if(v834DogFields.some(k=>draft[k]&&draft[k].length>200))throw Error('Un champ du chien est trop long.');
 return draft;
}
// A stable UUID is allocated once per form. After uncertain POST, verify that exact record.
async function v834Create(table,query,payload,expected,live){
 if(!live())throw Error('Contexte modifié.');
 let rows=await api(query);if(!live())throw Error('Contexte modifié.');
 if(!Array.isArray(rows))throw Error('Vérification indisponible.');
 if(rows.length){if(v834Exactly(rows,expected))return rows[0];throw Error('Écriture déjà effectuée avec d’autres données. Actualise la fiche.');}
 try{
  rows=await api(table,'POST',payload);
  if(!live())throw Error('Contexte modifié.');
  if(v834Exactly(rows,expected))return rows[0];
  throw Error('Réponse non confirmée.');
 }catch(e){
  if(!live())throw Error('Contexte modifié.');
  rows=await api(query);if(!live())throw Error('Contexte modifié.');
  if(v834Exactly(rows,expected))return rows[0];
  throw Error('Création non confirmée. Actualise et vérifie avant toute nouvelle saisie.');
 }
}
const v834DogQuery=(c,id)=>'dogs?client_id=eq.'+v743Id(c.id)+'&id=eq.'+v743Id(id);
async function v834SaveDog(ctx,c,original,values,id){
 const draft=v834DogDraft(values),live=()=>v834CanEdit(ctx,c);
 await v834FreshClient(ctx,c);
 const dogs=await v743LoadDogs(c.id);v834Assert(ctx,c);
 if(dogs.some(d=>d.id!==id&&v834Name(d.name)===v834Name(draft.name)))throw Error('Un chien porte déjà ce nom dans le dossier. Vérifie sa fiche avant d’en créer un autre.');
 if(draft.identification_number&&dogs.some(d=>d.id!==id&&v834Name(d.identification_number)===v834Name(draft.identification_number)))throw Error('Ce numéro d’identification figure déjà dans le dossier.');
 const expected={id,client_id:c.id,...draft,active:true};
 if(!original)return v834Create('dogs',v834DogQuery(c,id),expected,expected,live);
 if(original.id!==id||original.client_id!==c.id||original.active!==true)throw Error('Chien non modifiable.');
 const fresh=dogs.filter(d=>d.id===id);
 const baseline={id,client_id:c.id,active:true,...Object.fromEntries(v834DogFields.map(k=>[k,original[k]??null]))};
 if(!v834Exactly(fresh,baseline))throw Error('Le chien a été modifié. Actualise sa fiche.');
 // Match all previous editable fields to block a concurrent edit; no reassignment or activation.
 const filter=v834DogFields.map(k=>'&'+k+'='+(baseline[k]==null?'is.null':'eq.'+encodeURIComponent(baseline[k]))).join('');
 const rows=await api(v834DogQuery(c,id)+'&active=eq.true'+filter,'PATCH',draft);
 if(!live()||!v834Exactly(rows,expected))throw Error('Modification non confirmée. Actualise la fiche.');
 return rows[0];
}
function v834DogEditor(parent,ctx,c,original=null){
 if(!v834CanEdit(ctx,c))return;
 parent.querySelector('.v834-dog-editor')?.remove();
 const box=el('div',null,parent);box.className='v834-editor v834-dog-editor';
 const id=original?.id||crypto.randomUUID();
 el('h4',original?'Modifier '+original.name:'Ajouter un chien',box);
 const inputs={};
 for(const [k,l,t] of [['name','Nom du chien'],['breed','Race'],['sex','Sexe'],['birth_date','Date de naissance','date'],['identification_number','Puce / identification'],['mantrailing_level','Niveau mantrailing'],['education_level','Niveau éducation']]){
  if(k==='sex'){
   const opts=[['','Non renseigné'],['female','Femelle'],['male','Mâle']];if(original?.sex&&!opts.some(x=>x[0]===original.sex))opts.push([original.sex,original.sex]);
   inputs[k]=select(box,l,opts);inputs[k].value=original?.sex||'';
  }else inputs[k]=field(box,l,original?.[k]||'',t||'text');
 }
 const message=el('p','',box);message.setAttribute('role','status');
 const yes=button(box,original?'Enregistrer les modifications':'Enregistrer le chien',async()=>{
  if(!v834CanEdit(ctx,c)||!box.isConnected)return;
  const values=Object.fromEntries(Object.entries(inputs).map(([k,f])=>[k,f.value])),draft=v834DogDraft(values);
  if(!confirm((original?'Modifier ':'Ajouter ')+draft.name+' dans le dossier de '+person(c)+' ?'))return;
  try{await v834SaveDog(ctx,c,original,values,id);}
  catch(e){if(box.isConnected)message.textContent=e.message;return;}
  if(ctx.live()){await ctx.reopen();notice('Chien enregistré dans le dossier.');}
 });
 button(box,'Annuler',()=>box.remove());box.scrollIntoView({block:'nearest'});
}
function v834DogActions(parent,ctx,c,original=null){
 if(!v834CanEdit(ctx,c)||original&&original.active!==true)return;
 button(parent,original?'Modifier ce chien':'Ajouter un chien au dossier',()=>v834DogEditor(parent,ctx,c,original));
}
function v834CanAssociate(ctx,c,p,r){
 return v834CanEdit(ctx,c)&&v84CanUse(ctx.s)&&p?.space_id===ctx.s.id&&p.client_id===c.id&&r?.space_id===ctx.s.id&&r.id===p.session_id&&r.source!=='pedagogy_v825'&&v84CanAssociate(r,p,c);
}
async function v834Associate(ctx,c,p,r,dogId){
 if(!v834CanAssociate(ctx,c,p,r)||!v743ValidId(dogId))throw Error('Association non autorisée.');
 const s=ctx.s,scope='space_id=eq.'+v743Id(s.id),sid=v743Id(r.id);
 const [client,sessions,parts,dogs]=await Promise.all([
  v834FreshClient(ctx,c,true),
  v743Paged('sessions',scope+'&id=eq.'+sid+'&select='+v84SessionFields),
  v743Paged('session_participants',scope+'&session_id=eq.'+sid+'&select='+v84ParticipantFields),
  v743LoadDogs(c.id)
 ]);
 v834Assert(ctx,c,true);
 const se=sessions.filter(x=>x.id===r.id&&x.space_id===s.id),ps=parts.filter(x=>x.space_id===s.id&&x.session_id===r.id),pp=ps.find(x=>x.id===p.id&&x.client_id===c.id);
 if(se.length!==1||!pp||!v84Same(p,pp)||se[0].start_at!==r.start_at||!v834CanAssociate(ctx,client,pp,se[0])||!dogs.some(d=>d.id===dogId&&v84ActiveDog(pp,client,d))||ps.some(x=>x.id!==pp.id&&x.dog_id===dogId))throw Error('Inscription ou chien modifié / déjà associé. Actualise avant de confirmer.');
 await v84Patch(s,pp,{dog_id:dogId});
}
function v834AppointmentActions(item,ctx,c,p,r,dogs){
 if(!ctx.live()||!v84CanUse(ctx.s)||!r||r.space_id!==ctx.s.id||p.space_id!==ctx.s.id||p.client_id!==c.id||p.session_id!==r.id||r.source==='pedagogy_v825')return;
 if(v834CanAssociate(ctx,c,p,r)){
  const active=dogs.filter(d=>d.client_id===c.id&&d.active===true&&v743ValidId(d.id));
  const box=el('div',null,item);box.className='v834-missing';
  el('strong','Chien à associer',box);
  if(active.length){
   const choice=select(box,'Chien de cette inscription',[['','Choisir explicitement'],...active.map(d=>[d.id,d.name])]);
   button(box,'Associer le chien',async()=>{
    if(!ctx.live()||!box.isConnected)return;const d=active.find(x=>x.id===choice.value);
    if(!d)throw Error('Choisis le chien réellement inscrit.');
    if(!confirm('Associer '+d.name+' à cette inscription de '+person(c)+' ? Aucun décompte.'))return;
    try{await v834Associate(ctx,c,p,r,d.id);}
    catch(e){if(ctx.live()){await ctx.reopen();notice(e.message);}return;}
    if(ctx.live()){await ctx.reopen();notice('Binôme associé. Aucun forfait décompté.');}
   });
  }else el('p','Ajoute d’abord le chien dans cette fiche.',box);
 }
 if(r.status==='planned')button(item,'Ouvrir cette séance dans le mode terrain',()=>{if(ctx.live())return v84OpenTerrain(ctx.s,r);});
}
function v834PassEligible(s,v){
 return !!(v&&v.space_id===s.id&&v.active===true&&Object.hasOwn(v84PassNames,v.id)&&v.category==='Forfait'&&Number.isInteger(v.session_count)&&v.session_count>0&&v87Cents(v.price)!=null);
}
async function v834PassCatalog(ctx,c){
 v834Assert(ctx,c,true);
 const rows=await v743Paged('services','space_id=eq.'+v743Id(ctx.s.id)+'&active=eq.true&select=id,space_id,name,category,price,session_count,active');
 v834Assert(ctx,c,true);
 return rows.filter(v=>v834PassEligible(ctx.s,v)).sort((a,b)=>a.session_count-b.session_count||Number(a.price)-Number(b.price));
}
function v834PassDraft(s,c,service,price,id,day=v742Today()){
 const amount=v87Cents(price);
 if(!v743ValidId(id)||!v834PassEligible(s,service)||!v834DateValid(day)||amount==null||amount<0||amount>99999999)throw Error('Vérifie le forfait et le prix convenu.');
 return {id,space_id:s.id,client_id:c.id,service_id:service.id,total_sessions:service.session_count,used_sessions:0,purchase_date:day,purchase_price:amount/100,paid:false,active:true};
}
async function v834CreatePass(ctx,c,service,price,id,day){
 const s=ctx.s,live=()=>v834CanEdit(ctx,c)&&v87CanUse(s);await v834FreshClient(ctx,c,true);
 const catalog=await v834PassCatalog(ctx,c),fresh=catalog.find(v=>v.id===service.id);
 if(!fresh||fresh.session_count!==service.session_count||v87Cents(fresh.price)!==v87Cents(service.price)||day!==v742Today())throw Error('Tarif, prestation ou date modifiée. Actualise avant de créer le forfait.');
 const payload=v834PassDraft(s,c,fresh,price,id,day),expected={...payload,remaining_sessions:payload.total_sessions};
 const query='packages?space_id=eq.'+v743Id(s.id)+'&client_id=eq.'+v743Id(c.id)+'&id=eq.'+v743Id(id);
 const saved=await v834Create('packages',query,payload,expected,live);
 if(!v834DateValid(saved.expiry_date)||saved.expiry_date<day)throw Error('Forfait créé mais expiration à vérifier. Actualise avant toute autre saisie.');
 return saved;
}
async function v834PassEditor(parent,ctx,c,existing){
 if(!v834CanEdit(ctx,c)||!v87CanUse(ctx.s))return;
 parent.querySelector('.v834-pass-editor')?.remove();const box=el('div',null,parent);box.className='v834-editor v834-pass-editor';
 el('h4','Créer un forfait pour '+person(c),box);const info=el('p','Chargement du catalogue…',box);let catalog;try{catalog=await v834PassCatalog(ctx,c);}catch(e){if(ctx.live()&&box.isConnected){info.textContent=e.message;button(box,'Fermer',()=>box.remove());}return;}
 if(!ctx.live()||!box.isConnected)return;
 if(!catalog.length){info.textContent='Aucun Pass actif dans le catalogue.';button(box,'Fermer',()=>box.remove());return;}
 const id=crypto.randomUUID(),day=v742Today();
 const svc=select(box,'Pass',[['','Choisir'],...catalog.map(v=>[v.id,v.name+' · '+v.session_count+' séances · '+v743Money(v.price)])]);svc.setAttribute('aria-label','Pass');
 const price=field(box,'Prix convenu (€)','','number');price.min='0';price.step='0.01';
 const msg=el('p','',box);msg.setAttribute('role','status');
 const update=()=>{const v=catalog.find(x=>x.id===svc.value);price.value=v?Number(v.price):'';info.textContent=v?'Achat le '+v742Date(day)+' · '+v.session_count+' séances · expiration automatique + 1 an. Aucun règlement ni décompte enregistré.':'Choisis le forfait à créer.';msg.textContent=v&&existing.some(p=>p.active&&p.service_id===v.id&&Number(p.remaining_sessions)>0)?'Attention : ce dossier possède déjà un forfait actif de cette prestation. Vérifie qu’il s’agit bien d’un nouvel achat.':'';};
 svc.onchange=update;update();
 button(box,'Confirmer la création du forfait',async()=>{
  if(!ctx.live()||!box.isConnected)return;const v=catalog.find(x=>x.id===svc.value);const draft=v834PassDraft(ctx.s,c,v,price.value,id,day);
  if(!confirm('Créer '+v.name+' pour '+person(c)+' : '+draft.total_sessions+' séances, '+v743Money(draft.purchase_price)+' ? Aucun paiement enregistré.'))return;
  try{await v834CreatePass(ctx,c,v,price.value,id,day);}
  catch(e){if(box.isConnected)msg.textContent=e.message;return;}
  if(ctx.live()){await ctx.reopen();notice('Forfait créé. Règlement à enregistrer séparément.');}
 });button(box,'Annuler',()=>box.remove());box.scrollIntoView({block:'nearest'});
}
// V8.37: only known and actionable dossier preparation facts, never inferred after a failed load.
function v837DossierNeeds(ctx,c,dogs,appointments){
 if(!v834CanEdit(ctx,c))return {needsDog:false,hasDog:false,missing:0};
 const known=Array.isArray(dogs);
 const hasDog=known&&dogs.some(d=>d.client_id===c.id&&d.active===true&&v743ValidId(d.id));
 const missing=Array.isArray(appointments?.upcoming)?appointments.upcoming.filter(x=>x?.p&&x?.session&&v834CanAssociate(ctx,c,x.p,x.session)).length:0;
 return {needsDog:known&&!hasDog,hasDog,missing};
}
function v837FocusSection(block,selector){
 if(!block?.section?.isConnected)return;
 const target=selector?block.body.querySelector(selector):null;
 if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 else{const heading=block.head.querySelector('h3');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}block.section.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
}
function v834Tools(parent,ctx,c,sections){
 if(!v834CanEdit(ctx,c))return;
 const bar=el('section',null,parent);parent.insertBefore(bar,sections.identity.section.parentElement);bar.className='v836-dossier-alert';bar.hidden=true;
 const alerts=el('p','',bar);alerts.setAttribute('role','status');
 const actions=el('div',null,bar);actions.className='v837-dossier-actions';
 return {update(dogs,appointments){
  if(!v834CanEdit(ctx,c)||!bar.isConnected)return;
  const needs=v837DossierNeeds(ctx,c,dogs,appointments),notes=[];
  if(needs.needsDog)notes.push('Aucun chien actif');
  if(needs.missing)notes.push(needs.missing+' inscription(s) sans chien associé');
  alerts.textContent=notes.join(' · ');bar.hidden=!notes.length;actions.replaceChildren();
  if(needs.needsDog)button(actions,'Ajouter le chien',()=>{
   if(!v834CanEdit(ctx,c)||!bar.isConnected||!sections.dogs?.body?.isConnected)return;
   // Reuse an existing form so an accidental second tap does not clear a draft.
   if(!sections.dogs.body.querySelector('.v834-dog-editor'))v834DogEditor(sections.dogs.body,ctx,c);
   v837FocusSection(sections.dogs,'.v834-dog-editor input');
  });
  if(needs.missing&&needs.hasDog)button(actions,'Associer le chien à une séance',()=>{
   if(!v834CanEdit(ctx,c)||!bar.isConnected)return;
   v837FocusSection(sections.upcoming,'.v834-missing select');
  });
 }};
}

// Catalogue prices are editable independently of purchased packages and payment ledger.
function v834TariffAccess(s,live){
 if(!live()||!v87CanUse(s)||!spaces.some(x=>x.id===s.id&&x.slug===s.slug&&x.role==='admin'))throw Error('Accès aux tarifs non autorisé.');
}
async function v834TariffRows(s,live){
 v834TariffAccess(s,live);
 const rows=await v743Paged('services','space_id=eq.'+v743Id(s.id)+'&active=eq.true&select=id,space_id,name,category,price,session_count,active');
 v834TariffAccess(s,live);
 return rows.filter(v=>v.space_id===s.id&&v.active===true&&v743ValidId(v.id)&&v87Cents(v.price)!=null).sort((a,b)=>String(a.category||'').localeCompare(String(b.category||''),'fr')||String(a.name).localeCompare(String(b.name),'fr'));
}
async function v834ChangeCatalogPrice(s,original,amount,live){
 v834TariffAccess(s,live);
 const cents=v87Cents(amount),before=v87Cents(original?.price);
 if(!original||original.space_id!==s.id||original.active!==true||!v743ValidId(original.id)||before==null||cents==null||cents<0||cents>99999999||cents===before)throw Error('Indique un nouveau tarif valide.');
 const query='services?space_id=eq.'+v743Id(s.id)+'&id=eq.'+v743Id(original.id)+'&active=eq.true';
 const rows=await api(query+'&select=id,space_id,name,category,price,session_count,active');
 v834TariffAccess(s,live);
 if(!v834Exactly(rows,{id:original.id,space_id:s.id,active:true,price:before/100}))throw Error('Tarif modifié ailleurs. Actualise avant de confirmer.');
 const saved=await api(query+'&price=eq.'+(before/100),'PATCH',{price:cents/100});
 if(!live()||!v834Exactly(saved,{id:original.id,space_id:s.id,active:true,price:cents/100}))throw Error('Modification non confirmée. Actualise le catalogue avant de réessayer.');
 return saved[0];
}
function v834TariffPanel(parent,s,live,after=null){
 if(!v87CanUse(s))return;
 button(parent,'Modifier les tarifs du catalogue',async()=>{
  if(!live()||!parent.isConnected)return;
  parent.querySelector('.v834-tariffs')?.remove();
  const box=el('section',null,parent);box.className='v834-editor v834-tariffs';el('h4','Tarifs du catalogue BDSP',box);
  el('p','Les nouveaux tarifs concernent les futures ventes dans l’application. Les forfaits achetés, les règlements, Reservio et le site public ne sont pas modifiés.',box);
  const msg=el('p','Chargement…',box);msg.setAttribute('role','status');
  button(box,'Fermer',()=>box.remove());
  const alive=()=>live()&&box.isConnected;
  let rows;try{rows=await v834TariffRows(s,alive);}catch(e){if(alive())msg.textContent=e.message;return;}
  if(!alive())return;msg.textContent=rows.length?'Choisis une prestation et confirme le nouveau prix.':'Aucune prestation active disponible.';
  for(const v of rows){
   const item=el('div',null,box);item.className='v834-tariff-item';
   el('strong',v.name,item);if(v.category)el('p',v.category,item);
   const amount=field(item,'Tarif '+v.name+' (€)',Number(v.price),'number');amount.min='0';amount.step='0.01';
   button(item,'Enregistrer le tarif',async()=>{
    if(!alive())return;const value=amount.value,cents=v87Cents(value),old=v87Cents(v.price);
    if(cents==null||cents<0||cents>99999999||cents===old)throw Error('Indique un nouveau tarif valide.');
    if(!confirm(v.name+' : '+v87Euro(old)+' → '+v87Euro(cents)+' ? Les ventes passées ne seront pas modifiées.'))return;
    try{const saved=await v834ChangeCatalogPrice(s,v,value,alive);if(!alive())return;v.price=saved.price;amount.value=Number(saved.price);msg.textContent='Tarif enregistré : '+v.name+' · '+v743Money(saved.price);if(after){await after();notice('Nouveau tarif enregistré. Les forfaits existants restent inchangés.');}}
    catch(e){if(alive())msg.textContent=e.message;}
   });
  }
  box.scrollIntoView({block:'nearest'});
 });
}
