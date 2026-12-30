'use strict';
// V8.11 — owner-only filtered journal and private, local CSV downloads.
const v811Normalize=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function v811Filtered(data,s,rows,filters={}){
 if(!v87CanUse(s))throw Error('Accès au journal non autorisé.');
 const q=v811Normalize(filters.search);
 return rows.filter(p=>p.space_id===s.id&&
   (!filters.status||p.status===filters.status)&&(!filters.mode||p.payment_method===filters.mode)&&
   (!filters.kind||(filters.kind==='package'?!!p.package_id:filters.kind==='unit'?!p.package_id:false))&&
   (!q||v811Normalize([v87ClientName(data,p.client_id),p.reference,p.package_id?v87PackName(data,p.package_id):'Hors forfait'].filter(Boolean).join(' ')).includes(q)));
}
// Always quote fields, escape quotes and neutralize spreadsheet formulas,
// including formulas hidden behind leading whitespace or control characters.
function v811CsvCell(x){
 let value=String(x??'').replace(/\u0000/g,'');
 if(/^[\s\u0000-\u001f]*[=+@-]/u.test(value)||/^[\t\r\n]/.test(value))value="'"+value;
 return '"'+value.replace(/"/g,'""')+'"';
}
const v811Csv=rows=>'\ufeff'+rows.map(row=>row.map(v811CsvCell).join(';')).join('\r\n')+'\r\n';
const v811Decimal=cents=>cents==null?'':(cents/100).toFixed(2).replace('.',',');
function v811JournalRows(data,s,rows){
 if(!v87CanUse(s))throw Error('Accès au journal non autorisé.');
 const result=[['Date réelle du règlement','Dossier','Prestation / rattachement','Mode','État','Montant de l’écriture (EUR)','Montant reçu retenu (EUR)','Référence','Identifiant écriture','Enregistré le (Paris)']];
 for(const p of rows.filter(x=>x.space_id===s.id)){
  result.push([p.payment_date,v87ClientName(data,p.client_id),p.package_id?v87PackName(data,p.package_id):'Hors forfait',v87Methods[p.payment_method]||p.payment_method,v87Statuses[p.status]||p.status,v811Decimal(v87Amount(p)),v811Decimal(v87Received(p)?v87Amount(p):0),p.reference,p.id,p.created_at?v88DateAndTime(p.created_at):'']);
 }
 return result;
}
function v811MonthRows(s,rows){
 if(!v87CanUse(s))throw Error('Accès au journal non autorisé.');
 const modes=['cash','cheque','transfer','card','online','other'],months=new Map();
 for(const p of rows.filter(x=>x.space_id===s.id&&v87Received(x)&&v87DateValid(x.payment_date))){
  const month=p.payment_date.slice(0,7);if(!months.has(month))months.set(month,{count:0,total:0,package:0,unit:0,modes:{}});
  const m=months.get(month),c=v87Amount(p),mode=Object.hasOwn(v87Methods,p.payment_method)?p.payment_method:'other';
  m.count++;m.total+=c;m[p.package_id?'package':'unit']+=c;m.modes[mode]=(m.modes[mode]||0)+c;
 }
 const result=[['Mois','Nombre de règlements reçus',...modes.map(k=>v87Methods[k]+' (EUR)'),'Forfaits inclus (EUR)','Hors forfait inclus (EUR)','Total reçu (EUR)']];
 for(const [month,m] of [...months].sort((a,b)=>a[0].localeCompare(b[0])))result.push([month,m.count,...modes.map(k=>v811Decimal(m.modes[k]||0)),v811Decimal(m.package),v811Decimal(m.unit),v811Decimal(m.total)]);
 return result;
}
function v811DownloadCsv(s,rows,name,live){
 if(!v87CanUse(s)||!live())return;
 const blob=new Blob([v811Csv(rows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function v811RenderJournal(parent,s,data,model,from,to,editor,live,state){
 if(!v87CanUse(s)||!live())return;
 const filter=el('div',null,parent);filter.className='v811-filters';
 const search=field(filter,'Élève, forfait ou référence',state.search||'');search.placeholder='Rechercher…';
 const status=select(filter,'État',[['','Tous les états'],...Object.entries(v87Statuses)]);status.value=state.status||'';
 const mode=select(filter,'Mode de règlement',[['','Tous les modes'],...Object.entries(v87Methods)]);mode.value=state.mode||'';
 const kind=select(filter,'Rattachement',[['','Tous'],['package','Forfaits'],['unit','Hors forfait']]);kind.value=state.kind||'';
 const actions=el('div',null,parent);actions.className='v84-actions';
 const summary=el('p',null,parent);summary.setAttribute('role','status');
 const list=el('div',null,parent);
 const suffix=from+'_'+to+'.csv';
 function values(){return {search:search.value,status:status.value,mode:mode.value,kind:kind.value};}
 const rows=()=>v811Filtered(data,s,model.rows,values());
 button(actions,'Exporter le journal filtré (CSV)',()=>{
  if(!live()||!parent.isConnected)return;
  v811DownloadCsv(s,v811JournalRows(data,s,rows()),'BDSP_journal_'+suffix,live);
 });
 button(actions,'Exporter la synthèse mensuelle (CSV)',()=>{
  if(!live()||!parent.isConnected)return;
  v811DownloadCsv(s,v811MonthRows(s,rows()),'BDSP_synthese_encaissements_'+suffix,live);
 });
 button(actions,'Effacer les filtres',()=>{search.value=status.value=mode.value=kind.value='';changed();});
 el('p','Export local de toutes les lignes filtrées, pas seulement celles affichées. Les encaissements reçus sont séparés des règlements en attente, annulés ou remboursés. Aucun montant de réservation n’est ajouté.',parent).className='v85-muted';
 function paint(){
  if(!live())return;
  const filtered=rows(),received=filtered.filter(v87Received),cents=received.reduce((n,p)=>n+v87Amount(p),0);
  summary.textContent=filtered.length+' / '+model.rows.length+' écriture(s) · Reçu (filtre) : '+v87Euro(cents)+' · '+received.length+' règlement(s) reçu(s)';
  list.replaceChildren();
  if(!filtered.length){el('p','Aucun règlement détaillé ne correspond aux filtres.',list);return;}
  for(const p of filtered.slice(0,state.limit||25)){
   const row=el('article',null,list);row.className='v87-ledger-row';
   el('strong',(v87Amount(p)==null?'Montant à vérifier':v87Euro(v87Amount(p)))+' · '+v87ClientName(data,p.client_id),row);
   el('p',[v742Date(p.payment_date),v87Statuses[p.status]||'État inconnu',v87Methods[p.payment_method]||'Mode non renseigné',p.package_id?v87PackName(data,p.package_id):'Hors forfait',p.reference].filter(Boolean).join(' · '),row);
   if(['received','pending'].includes(p.status))button(row,'Modifier le règlement',()=>editor({payment:p}));
   v88History(row,s,p,live);
  }
  if(filtered.length>(state.limit||25))button(list,'Afficher plus',()=>{state.limit=(state.limit||25)+25;paint()});
 }
 function changed(){Object.assign(state,values(),{limit:25});paint();}
 search.addEventListener('input',changed);for(const select of [status,mode,kind])select.addEventListener('change',changed);
 paint();
}
