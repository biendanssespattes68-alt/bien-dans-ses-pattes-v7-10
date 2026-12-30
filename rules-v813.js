'use strict';
// V8.13 — official public source links. No copied rules, private data,
// automatic sending, or changes to exam/authorization logic.
const v813Rules=Object.freeze({
 MT1:'https://alliance-mantrailing.org/brevet-mt1/',
 MT2:'https://alliance-mantrailing.org/brevet-mt2/',
 MT3:'https://alliance-mantrailing.org/brevet-mt3/',
 MT4:'https://alliance-mantrailing.org/brevet-mt4/',
 MT5:'https://alliance-mantrailing.org/brevet-mt5/',
 MTOP:'https://alliance-mantrailing.org/brevet-mtop/'
});
function v813Rule(level){
 const key=String(level??'').trim().toUpperCase();
 if(!Object.hasOwn(v813Rules,key))return null;
 const name=key==='MTOP'?'MTOp':key;
 return {key,name,title:'Règlement du brevet '+name+' – AMI',url:v813Rules[key]};
}
function v813RuleEmail(level){
 const rule=v813Rule(level);if(!rule)return null;
 const subject=rule.title;
 const body='Bonjour,\n\nVoici le lien vers le règlement officiel du brevet '+rule.name+' de l’Alliance Mantrailing Internationale :\n'+rule.url+'\n\nBonne lecture.';
 return 'mailto:?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
async function v813ShareRule(level,device,live){
 const rule=v813Rule(level);if(!rule||!live())return 'unavailable';
 const payload={title:rule.title,text:'Règlement officiel AMI',url:rule.url};
 if(typeof device.share==='function'){
  try{
   if(typeof device.canShare!=='function'||device.canShare(payload)){
    await device.share(payload);return 'shared';
   }
  }catch(e){if(e?.name==='AbortError')return 'cancelled';}
 }
 if(!live())return 'unavailable';
 if(typeof device.clipboard?.writeText==='function'){
  try{await device.clipboard.writeText(rule.url);return 'copied';}catch{}
 }
 return 'manual';
}
function v813RuleActions(parent,s,level,live,contextual=false){
 if(!v812CanUse(s)||!live())return;
 const rule=v813Rule(level);if(!rule)return;
 const valid=()=>live()&&v812CanUse(s);
 const box=el('div',null,parent);box.className='v813-rule-actions';
 const open=el('a','Consulter / imprimer',box);open.href=rule.url;open.target='_blank';open.rel='noopener noreferrer';
 const mail=el('a','Envoyer par e-mail',box);mail.href=v813RuleEmail(level);
 for(const a of [open,mail])a.addEventListener('click',e=>{if(!valid())e.preventDefault();});
 const status=el('p','',parent);status.className='v813-rule-status';status.setAttribute('role','status');
 const fallback=el('div',null,parent);fallback.hidden=true;
 const copy=el('input',null,fallback);copy.type='url';copy.value=rule.url;copy.readOnly=true;copy.setAttribute('aria-label','Lien officiel du brevet '+rule.name);
 button(box,'Partager / copier le lien',async()=>{
  if(!valid())return;fallback.hidden=true;
  const result=await v813ShareRule(level,navigator,valid);
  if(!valid())return;
  if(result==='shared')status.textContent='Lien transmis au menu de partage.';
  else if(result==='copied')status.textContent='Lien officiel copié. Tu peux le coller dans un e-mail, SMS ou WhatsApp.';
  else if(result==='cancelled')status.textContent='Partage annulé.';
  else if(result==='manual'){status.textContent='Copie le lien officiel ci-dessous.';fallback.hidden=false;copy.focus();copy.select();}
  else status.textContent='Action indisponible.';
 });
 if(contextual)el('p','Dans le règlement ouvert, utilise Imprimer pour imprimer ou enregistrer un PDF. Les boutons d’envoi partagent le lien officiel.',parent).className='v742-caption';
}
function v813RulesPanel(parent,s,live){
 if(!v812CanUse(s)||!live())return;
 const section=el('section',null,parent);section.className='v813-rule-section';
 el('h3','Règlements officiels des brevets AMI',section);
 el('p','Les règlements s’ouvrent sur le site officiel de l’AMI. Dans la page ouverte, utilise Imprimer (Ctrl+P sur ordinateur) pour imprimer ou enregistrer en PDF. Tu peux envoyer directement le lien officiel, ou joindre le PDF enregistré à ton message.',section).className='v742-caption';
 const grid=el('div',null,section);grid.className='v813-rule-grid';
 for(const key of Object.keys(v813Rules)){
  const rule=v813Rule(key),card=el('article',null,grid);card.className='card v813-rule-card';
  el('h4','Brevet '+rule.name,card);if(key==='MTOP')el('p','Examen opérationnel, hors parcours ludique.',card).className='v742-caption';
  v813RuleActions(card,s,key,live);
 }
}
