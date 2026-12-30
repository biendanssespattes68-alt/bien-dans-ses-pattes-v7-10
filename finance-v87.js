'use strict';
// V8.7 — owner-only financial overview. The payments ledger and package
// price/paid markers are reported separately; reservation prices are not receipts.
const v87FinanceModule='Bilan financier';
const v87CanUse=s=>s?.slug==='bdsp'&&v81CanManage(s);
const v87Methods={cash:'Espèces',card:'Carte',cheque:'Chèque',transfer:'Virement',online:'En ligne',other:'Autre'};
const v87Statuses={received:'Reçu',pending:'En attente',cancelled:'Annulé',refunded:'Remboursé'};
const v87Cents=value=>{
 if(value==null||value==='')return null;
 const s=String(value).trim().replace(/[\u00a0\u202f ]/g,'').replace(',','.');
 if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;
 const [whole,dec='']=s.split('.'),n=Number(whole)*100+Number(dec.padEnd(2,'0'));
 return Number.isSafeInteger(n)?n:null;
};
const v87Euro=cents=>(cents/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
function v87DateValid(x){return /^\d{4}-\d{2}-\d{2}$/.test(x||'')&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;}
function v87Period(mode,day=v84Day()){
 const y=Number(day.slice(0,4)),m=Number(day.slice(5,7));
 if(mode==='year')return [y+'-01-01',day];
 if(mode==='previous'){const end=new Date(Date.UTC(y,m-1,0)).toISOString().slice(0,10);return [end.slice(0,7)+'-01',end];}
 return [day.slice(0,7)+'-01',day];
}
const v87InPeriod=(date,from,to)=>v87DateValid(date)&&date>=from&&date<=to;
const v87Amount=p=>v87Cents(p.amount);
const v87Received=p=>p.status==='received'&&v87Amount(p)!=null&&v87Amount(p)>0;
function v87Overview(data,from,to){
 if(!v87DateValid(from)||!v87DateValid(to)||from>to)throw Error('Choisis une période valide.');
 const rows=data.payments.filter(p=>v87InPeriod(p.payment_date,from,to));
 const received=rows.filter(v87Received),sold=data.packages.filter(p=>v87InPeriod(p.purchase_date,from,to));
 const sum=(xs,get)=>xs.reduce((n,x)=>n+(get(x)??0),0);
 const amounts={};for(const p of received){const k=Object.hasOwn(v87Methods,p.payment_method)?p.payment_method:'other';amounts[k]=(amounts[k]||0)+v87Amount(p);}
 const forPackage=received.filter(p=>!!p.package_id),direct=received.filter(p=>!p.package_id),links=new Map();
 for(const p of data.payments.filter(v87Received)){if(p.package_id)links.set(p.package_id,(links.get(p.package_id)||0)+v87Amount(p));}
 const marked=data.packages.filter(p=>p.paid===true&&v87Cents(p.purchase_price)>0);
 const markerOnly=marked.filter(p=>(links.get(p.id)||0)<v87Cents(p.purchase_price));
 const unverified=data.packages.filter(p=>p.active===true&&p.paid!==true&&v87Cents(p.purchase_price)>0);
 const discrepancies=markerOnly.map(p=>({p,received:links.get(p.id)||0})).concat(unverified.map(p=>({p,received:links.get(p.id)||0})));
 const byMonth=new Map();
 for(const p of received){const key=p.payment_date.slice(0,7);byMonth.set(key,(byMonth.get(key)||0)+v87Amount(p));}
 return {rows,received,receivedCents:sum(received,v87Amount),packCents:sum(forPackage,v87Amount),directCents:sum(direct,v87Amount),pendingCents:sum(rows.filter(p=>p.status==='pending'),v87Amount),refundedCents:sum(rows.filter(p=>p.status==='refunded'),v87Amount),soldCount:sold.length,soldCents:sum(sold,p=>v87Cents(p.purchase_price)),markedCount:marked.length,markedCents:sum(marked,p=>v87Cents(p.purchase_price)),markerOnly:markerOnly.length,unverifiedCount:unverified.length,unverifiedCents:sum(unverified,p=>Math.max(0,v87Cents(p.purchase_price)-(links.get(p.id)||0))),discrepancies,amounts,byMonth:[...byMonth].sort((a,b)=>a[0].localeCompare(b[0])),invalid:rows.filter(p=>p.status==='received'&&!v87Received(p)).length};
}
async function v87Load(s){
 if(!v87CanUse(s))throw Error('Accès au bilan non autorisé.');
 const scope='space_id=eq.'+v743Id(s.id),get=async (t,fields,order)=> (await v743Paged(t,scope+'&select='+fields,order)).filter(x=>x.space_id===s.id);
 const [payments,packages,clients,services]=await Promise.all([
  get('payments','id,space_id,client_id,package_id,amount,payment_date,payment_method,status,reference,created_at','payment_date.desc,id.asc'),
  get('packages','id,space_id,client_id,service_id,purchase_date,purchase_price,paid,active,remaining_sessions,expiry_date','purchase_date.desc,id.asc'),
  get('clients','id,space_id,firstname,lastname,active,archived_at','lastname.asc,id.asc'),
  get('services','id,space_id,name,category','id.asc')
 ]);
 return {payments,packages,clients,services};
}
const v87ClientName=(data,id)=>{const a=data.clients.find(x=>x.id===id);return a?[a.firstname,a.lastname].filter(Boolean).join(' '):'Dossier indisponible';};
const v87PackName=(data,id)=>{const p=data.packages.find(x=>x.id===id);return p?(data.services.find(s=>s.id===p.service_id)?.name||'Forfait'):'Forfait non retrouvé';};
function v87DashboardLink(grid,s){if(!v87CanUse(s))return;const b=button(grid,'',()=>{current=v87FinanceModule;return render();});b.className='card v8-stat v81-dashboard-link';el('span','€',b).className='v8-stat-icon';el('strong','Bilan financier',b);el('span','Encaissements et forfaits',b);}
function v87Receipt(data,s,uid,values,today=v84Day()){
 if(!v87CanUse(s)||!data.clients.some(c=>c.id===values.client_id&&c.space_id===s.id&&c.active===true&&!c.archived_at))throw Error('Choisis un élève actif.');
 const cents=v87Cents(values.amount),date=values.date,method=values.method,reference=String(values.reference??'').trim();
 if(cents==null||cents<=0)throw Error('Indique le montant réellement reçu, avec deux décimales au maximum.');
 if(!v87DateValid(date)||date>today)throw Error('Indique la date réelle du règlement (pas de date future).');
 if(!Object.hasOwn(v87Methods,method))throw Error('Choisis le mode de règlement.');
 if(!reference||reference.length>150)throw Error('Référence obligatoire : réservation Reservio, numéro de virement ou reçu (150 caractères maximum).');
 if(data.payments.some(p=>p.space_id===s.id&&String(p.reference||'').trim().toLowerCase()===reference.toLowerCase()))throw Error('Cette référence est déjà enregistrée. Vérifie le journal des règlements.');
 if(data.payments.some(p=>p.space_id===s.id&&p.client_id===values.client_id&&!p.package_id&&p.status==='received'&&p.payment_date===date&&p.payment_method===method&&v87Amount(p)===cents))throw Error('Un règlement identique existe déjà pour ce client et cette date. Vérifie le journal avant toute nouvelle saisie.');
 return {space_id:s.id,client_id:values.client_id,package_id:null,amount:(cents/100).toFixed(2),payment_date:date,payment_method:method,status:'received',reference,recorded_by:uid};
}
function v87FinanceSection(parent,title){const card=el('section',null,parent);card.className='card v87-section';el('h3',title,card);return card;}
function v87Metric(parent,label,value,caption){const box=el('div',null,parent);box.className='v87-metric';el('span',label,box);el('strong',value,box);if(caption)el('small',caption,box);}
function v87Bars(parent,rows){
 const max=Math.max(1,...rows.map(x=>x[1]));for(const [label,cents] of rows){const row=el('div',null,parent);row.className='v87-bar-row';el('span',label,row);const track=el('div',null,row);track.className='v87-bar-track';const fill=el('div',null,track);fill.style.width=Math.max(0,Math.min(100,cents/max*100))+'%';el('strong',v87Euro(cents),row);}
}
async function v87Finance(c,s,g){
 if(!v87CanUse(s))throw Error('Accès au bilan non autorisé.');
 const uid=session.user.id,live=()=>v743Live(s,g,uid)&&v87CanUse(s)&&current===v87FinanceModule&&c.isConnected;
 let data=null,seq=0,limit=25;
 const top=el('div',null,c);top.className='card';
 el('p','Suivi interne des paiements saisis dans l’application. Les tarifs des réservations Reservio et les forfaits ne constituent pas automatiquement des encaissements.',top);
 const buttons=el('div',null,top);buttons.className='v84-actions';
 const range=el('div',null,top);range.className='v87-range';
 const [first,last]=v87Period('month'),from=field(range,'Du',first,'date'),to=field(range,'Au',last,'date');
 const status=el('p','Chargement du journal…',top);status.setAttribute('role','status');
 const body=el('div',null,c);body.className='v87-body';
 const entry=el('div',null,c);
 const csv=el('div',null,c);v87ReservioPreview(csv,live,()=>[from.value,to.value]);
 function choose(mode){if(!live())return;const pair=v87Period(mode);from.value=pair[0];to.value=pair[1];limit=25;draw();}
 button(buttons,'Ce mois',()=>choose('month'));button(buttons,'Mois précédent',()=>choose('previous'));button(buttons,'Cette année',()=>choose('year'));
 button(buttons,'Actualiser le bilan',reload);button(buttons,'Forfaits et paiements',()=>{current=modules[2];return render()});
 from.onchange=to.onchange=()=>{limit=25;draw()};
 function draw(){
  if(!live()||!data)return;body.replaceChildren();
  let model;try{model=v87Overview(data,from.value,to.value);}catch(e){el('p',e.message,body);return;}
  const money=v87FinanceSection(body,'Encaissements enregistrés');const metrics=el('div',null,money);metrics.className='v87-metrics';
  v87Metric(metrics,'Total reçu',model.received.length?v87Euro(model.receivedCents):'Aucun',model.received.length+' règlement(s) reçu(s)');
  v87Metric(metrics,'Règlements de forfaits',v87Euro(model.packCents),'Inclus dans le total reçu');
  v87Metric(metrics,'Hors forfait',v87Euro(model.directCents),'Inclus dans le total reçu');
  v87Metric(metrics,'En attente',v87Euro(model.pendingCents),'Non inclus');
  v87Metric(metrics,'Marqués remboursés',v87Euro(model.refundedCents),'Non inclus ; date du règlement initial');
  if(!model.received.length)el('p','Aucun encaissement saisi sur cette période. Cela ne signifie pas que ton activité n’a généré aucune recette.',money).className='v85-warning';
  if(model.invalid)el('p',model.invalid+' règlement(s) reçu(s) au montant incohérent, exclus du total.',money).className='v85-warning';
  if(model.received.length){
   el('h4','Par mode de règlement',money);v87Bars(money,Object.entries(model.amounts).map(([k,v])=>[v87Methods[k],v]));
   if(model.byMonth.length>1){el('h4','Par mois',money);v87Bars(money,model.byMonth.map(([k,v])=>[k,v]));}
  }
  const pack=v87FinanceSection(body,'Forfaits · état de gestion séparé');const pk=el('div',null,pack);pk.className='v87-metrics';
  v87Metric(pk,'Prix des forfaits créés',v87Euro(model.soldCents),model.soldCount+' forfait(s) achetés sur la période selon la date enregistrée');
  v87Metric(pk,'Marqués réglés',v87Euro(model.markedCents),model.markedCount+' forfait(s) sur tout l’historique');
  v87Metric(pk,'Non couverts par les règlements saisis',v87Euro(model.unverifiedCents),model.unverifiedCount+' forfait(s) actifs non marqués réglés');
  v87Metric(pk,'Règlement à rapprocher',String(model.markerOnly),'Forfaits marqués réglés sans justificatif complet dans le journal');
  el('p','Ces montants sont des prix ou états de forfaits, pas du chiffre d’affaires encaissé. Les situations non couvertes sont à vérifier et ne constituent pas des dettes établies.',pack).className='v85-muted';
  const details=el('details',null,pack);el('summary','Dossiers de forfaits à vérifier ('+model.discrepancies.length+')',details);
  for(const x of model.discrepancies.slice(0,100)){
   const r=el('div',null,details);r.className='v87-ledger-row';el('strong',v87ClientName(data,x.p.client_id)+' · '+v87PackName(data,x.p.id),r);
   el('p',[x.p.paid===true?'Marqué réglé':'Non marqué réglé',v87Euro(v87Cents(x.p.purchase_price)||0)+' prix',v87Euro(x.received)+' réglés dans le journal'].join(' · '),r);
   button(r,'Fiche élève',()=>{if(!live())return;current=modules[1];for(const b of $('nav').querySelectorAll('button'))b.classList.toggle('active',b.textContent===moduleLabel(current,s));return v743OpenDossier(s,x.p.client_id);});
  }
  if(model.discrepancies.length>100)el('p','100 dossiers affichés. Retrouve les autres dans Forfaits et paiements.',details);
  const reservio=v87FinanceSection(body,'Réservations Reservio');
  el('p','Tarifs à rapprocher des réservations réelles : séance à l’unité, forfait déjà réglé, cadeau ou annulation. Aucun tarif n’est inventé et aucune recette n’est générée à partir d’une réservation.',reservio);
  el('p','Les données tarifaires Reservio ne sont pas incluses dans le calendrier synchronisé. Utilise l’aperçu CSV ci-dessous pour analyser les tarifs d’un export. La synchronisation tarifaire automatique reste à mettre en place.',reservio).className='v85-muted';
  const journal=v87FinanceSection(body,'Journal des paiements');el('p',model.rows.length+' paiement(s) enregistré(s) sur la période, tous états confondus.',journal);
  for(const p of model.rows.slice(0,limit)){const row=el('article',null,journal);row.className='v87-ledger-row';
   el('strong',(v87Amount(p)==null?'Montant à vérifier':v87Euro(v87Amount(p)))+' · '+v87ClientName(data,p.client_id),row);
   el('p',[v742Date(p.payment_date),v87Statuses[p.status]||'État inconnu',v87Methods[p.payment_method]||'Mode non renseigné',p.package_id?v87PackName(data,p.package_id):'Hors forfait',p.reference].filter(Boolean).join(' · '),row);
  }
  if(model.rows.length>limit)button(journal,'Afficher plus',()=>{limit+=25;draw()});
 }
 function editor(){
  if(!data||!live())return;entry.replaceChildren();
  const card=v87FinanceSection(entry,'Enregistrer un règlement à l’unité');
  el('p','Uniquement une somme effectivement reçue hors forfait (pas une réservation, ni une séance déjà couverte par un forfait ou un cadeau). Pour le règlement d’un forfait, utilise Forfaits et paiements.',card).className='v85-warning';
  const cl=searchSelect(card,'Élève',[['','Choisir'],...data.clients.filter(x=>x.active===true&&!x.archived_at).map(x=>[x.id,v87ClientName(data,x.id)])]);
  const amount=field(card,'Montant réellement encaissé (€)','','number');amount.min='0.01';amount.step='0.01';
  const date=field(card,'Date du règlement',v84Day(),'date');date.max=v84Day();
  const method=select(card,'Mode de règlement',[['','Choisir'],...Object.entries(v87Methods)]);method.value='';
  const ref=field(card,'Référence unique (réservation Reservio / reçu / virement)');ref.maxLength=150;
  button(card,'Enregistrer le règlement reçu',async()=>{
   if(!live())return;const values={client_id:cl.value,amount:amount.value,date:date.value,method:method.value,reference:ref.value};
   v87Receipt(data,s,uid,values);
   const newest=await v87Load(s);if(!live())return;const payload=v87Receipt(newest,s,uid,values);
   if(!confirm('Confirmer '+v87Euro(v87Cents(payload.amount))+' effectivement reçus de '+v87ClientName(newest,payload.client_id)+' le '+v742Date(payload.payment_date)+' ? Ce règlement est hors forfait et ne décompte aucune séance.'))return;
   const mutation={id:crypto.randomUUID(),...payload};
   try{const rows=await api('payments','POST',mutation);if(!Array.isArray(rows)||rows.length!==1||rows[0].id!==mutation.id||rows[0].space_id!==s.id||rows[0].client_id!==payload.client_id||rows[0].package_id!=null||rows[0].status!=='received')throw Error('Enregistrement non confirmé.');}
   catch(e){if(live()){await reload();notice('Vérifie le journal avant de réessayer : '+e.message);}return;}
   if(live()){await reload();notice('Règlement hors forfait enregistré. Aucun décompte.');}
  });
  button(card,'Annuler',()=>entry.replaceChildren());entry.scrollIntoView({behavior:'smooth',block:'start'});
 }
 button(buttons,'Saisir un encaissement hors forfait',editor);
 async function reload(){
  const mine=++seq;if(!live())return;data=null;body.replaceChildren();entry.replaceChildren();status.textContent='Vérification des données…';
  try{const fresh=await v87Load(s);if(!live()||mine!==seq)return;data=fresh;status.textContent='Données chargées le '+v742Timestamp(new Date().toISOString());draw();}
  catch(e){if(live()&&mine===seq)status.textContent='Bilan indisponible : '+e.message+' Utilise Actualiser les données.';}
 }
 await reload();
}
// Dog proposal. Never changes an association without the user's confirmation.
function v87DogOptions(data,p){
 const {c}=v84Context(data,p.id);const active=data.dogs.filter(d=>v84ActiveDog(p,c,d));
 const occupied=new Set(data.participants.filter(x=>x.id!==p.id&&x.dog_id).map(x=>x.dog_id));
 const available=active.filter(d=>!occupied.has(d.id));
 return {available,suggested:active.length===1&&available.length===1?available[0]:null};
}
async function v87LastDog(s,r,p,choices){
 if(!v87CanUse(s)||r.space_id!==s.id||p.space_id!==s.id||p.session_id!==r.id)throw Error('Contexte non autorisé.');
 const scope='space_id=eq.'+v743Id(s.id),allowed=new Set(choices.map(d=>d.id));
 const history=(await v743Paged('session_participants',scope+'&client_id=eq.'+v743Id(p.client_id)+'&status=eq.present&select=id,space_id,client_id,session_id,dog_id,status')).filter(x=>x.space_id===s.id&&x.client_id===p.client_id&&x.status==='present'&&x.session_id!==r.id&&allowed.has(x.dog_id));
 const sessions=(await v743Batch('sessions','id',history.map(x=>x.session_id),'id,space_id,start_at,status,activity',scope)).filter(x=>x.space_id===s.id&&x.status!=='cancelled'&&x.activity===r.activity&&Date.parse(x.start_at)<Date.parse(r.start_at));
 const map=new Map(sessions.map(x=>[x.id,x]));
 const possible=history.filter(x=>map.has(x.session_id)).sort((a,b)=>Date.parse(map.get(b.session_id).start_at)-Date.parse(map.get(a.session_id).start_at));
 if(!possible.length)return null;
 const time=Date.parse(map.get(possible[0].session_id).start_at),ids=new Set(possible.filter(x=>Date.parse(map.get(x.session_id).start_at)===time).map(x=>x.dog_id));
 if(ids.size!==1)return null;
 return {dog:choices.find(d=>d.id===possible[0].dog_id),date:map.get(possible[0].session_id).start_at};
}

// Reservio CSV preview: private in-memory analysis only. The column mapping
// and booking status are chosen explicitly; no row is inserted into the ledger.
function v87CsvRows(text,separator){
 const result=[];let row=[],value='',quoted=false,closed=false;
 const push=()=>{row.push(value);value='';closed=false;};
 const end=()=>{push();if(row.some(v=>v.trim()!==''))result.push(row);row=[];if(result.length>5001)throw Error('Plus de 5 000 réservations : réduis la période de l’export.');};
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quoted){if(ch==='"'&&text[i+1]==='"'){value+='"';i++;}else if(ch==='"'){quoted=false;closed=true;}else value+=ch;continue;}
  if(ch===separator){push();continue;}
  if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;end();continue;}
  if(closed){if(ch===' ')continue;throw Error('Champ CSV mal formé.');}
  if(ch==='"'){if(value!=='')throw Error('Guillemets CSV mal placés.');quoted=true;}else value+=ch;
 }
 if(quoted)throw Error('Guillemets CSV non fermés.');if(row.length||value!==''||closed)end();
 return result;
}
function v87ParseCsv(text){
 const raw=String(text).replace(/^\uFEFF/,'');if(raw.length>3000000)throw Error('Fichier trop volumineux.');
 const options=[];
 for(const sep of [';','\t',',']){try{const rows=v87CsvRows(raw,sep);const width=rows[0]?.length||0;if(width>=4&&width<=100&&rows.every(r=>r.length===width)&&rows.length>1)options.push(rows);}catch{}}
 if(options.length!==1)throw Error('CSV non reconnu ou délimiteur ambigu. Choisis un export régulier avec un en-tête et au moins quatre colonnes.');
 const records=options[0],headers=records[0].map(x=>x.trim());
 if(headers.some(x=>!x)||new Set(headers).size!==headers.length)throw Error('En-têtes absents ou en double.');
 return {headers,rows:records.slice(1)};
}
function v87BookingDate(value){
 const t=String(value??'').trim();
 if(/^\d{4}-\d{2}-\d{2}(?:$|[ T])/.test(t)){
  if(/T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(t)&&Number.isFinite(Date.parse(t)))return v84Day(t);
  const x=t.slice(0,10);return v87DateValid(x)?x:null;
 }
 const m=t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:$|\s)/);
 if(!m)return null;const x=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');return v87DateValid(x)?x:null;
}
function v87Forecast(file,columns,chosenStatus,from,to){
 const ids=[columns.id,columns.date,columns.price,columns.status];
 if(ids.some(x=>!Number.isInteger(x)||x<0||x>=file.headers.length)||new Set(ids).size!==4||!chosenStatus||!v87DateValid(from)||!v87DateValid(to)||from>to)throw Error('Choisis quatre colonnes distinctes, un statut et une période valides.');
 const selected=file.rows.filter(r=>r[columns.status].trim()===chosenStatus);
 const allStatuses=new Map();for(const r of file.rows){const key=r[columns.id].trim();if(!key)continue;const statuses=allStatuses.get(key)||new Set();statuses.add(r[columns.status].trim());allStatuses.set(key,statuses);}
 const groups=new Map();let invalid=0,outside=0,duplicates=0,conflicts=0,cents=0,count=0;
 for(const r of selected){
  const id=r[columns.id].trim(),date=v87BookingDate(r[columns.date]),price=v87Cents(r[columns.price].trim().replace(/^€\s*|\s*€$|\s*EUR$/i,''));
  if(!id||!date||price==null){invalid++;if(id){const rows=groups.get(id)||[];rows.push(null);groups.set(id,rows);}continue;}
  const rows=groups.get(id)||[];rows.push({date,price});groups.set(id,rows);
 }
 for(const [id,rows] of groups){
  const valid=rows.filter(Boolean);if(!valid.length)continue;
  if(allStatuses.get(id)?.size>1||valid.length!==rows.length||valid.some(x=>x.date!==valid[0].date||x.price!==valid[0].price)){conflicts++;continue;}
  duplicates+=valid.length-1;
  if(!v87InPeriod(valid[0].date,from,to)){outside++;continue;}
  cents+=valid[0].price;count++;
 }
 return {count,cents,invalid,outside,duplicates,conflicts,selected:selected.length};
}
function v87ReservioPreview(parent,live,period){
 const card=v87FinanceSection(parent,'Aperçu d’un export Reservio');
 el('p','Choisis un CSV des réservations contenant la référence unique de réservation, la date de séance, le tarif en euros et le statut. Les données restent dans cette page : aucune transmission ni écriture de paiement.',card);
 const input=el('input',null,el('label','Fichier CSV',card));input.type='file';input.accept='.csv,text/csv,text/tab-separated-values';
 const area=el('div',null,card);
 button(card,'Analyser le fichier',async()=>{
  if(!live())return;const f=input.files?.[0];if(!f||f.size>3000000)throw Error('Choisis un fichier CSV de moins de 3 Mo.');
  const parsed=v87ParseCsv(await f.text());if(!live())return;area.replaceChildren();
  el('p',parsed.rows.length+' lignes lues. Vérifie le sens de chaque colonne avant de calculer.',area);
  const map=el('div',null,area);map.className='v87-range';
  const options=[['','Choisir'],...parsed.headers.map((v,i)=>[String(i),v])];
  const id=select(map,'Référence unique',options),date=select(map,'Date de séance',options),price=select(map,'Prix de réservation (€)',options),status=select(map,'Statut de réservation',options),allowed=select(map,'Statut retenu',[]);
  const result=el('div',null,area);const setStates=()=>{allowed.replaceChildren();const blank=el('option','Choisir',allowed);blank.value='';if(status.value==='')return;for(const value of [...new Set(parsed.rows.map(r=>r[Number(status.value)].trim()).filter(Boolean))].sort()){const o=el('option',value,allowed);o.value=value;}allowed.value='';};
  status.onchange=setStates;setStates();
  button(area,'Calculer les tarifs de réservation',()=>{
   if(!live())return;result.replaceChildren();
   if([id,date,price,status].some(x=>x.value==='')||!allowed.value)throw Error('Sélectionne les colonnes et le statut.');
   const [from,to]=period();const m=v87Forecast(parsed,{id:Number(id.value),date:Number(date.value),price:Number(price.value),status:Number(status.value)},allowed.value,from,to);
   const metrics=el('div',null,result);metrics.className='v87-metrics';
   v87Metric(metrics,'Tarifs bruts du fichier',v87Euro(m.cents),m.count+' réservation(s) unique(s)');
   v87Metric(metrics,'Lignes à vérifier',String(m.invalid+m.conflicts),m.conflicts+' référence(s) contradictoire(s) exclue(s)');
   el('p','Période : '+v742Date(from)+' au '+v742Date(to)+' · Statut : '+allowed.value+' · '+m.duplicates+' doublon(s) identique(s) ignoré(s) · '+m.outside+' hors période.',result);
   el('p','Ce total ne représente ni les recettes encaissées ni les sommes dues : certains rendez-vous peuvent être couverts par un forfait ou un cadeau. Aucune somme n’a été ajoutée au journal.',result).className='v85-warning';
  });
 });button(card,'Effacer l’aperçu',()=>{input.value='';area.replaceChildren();});
}
