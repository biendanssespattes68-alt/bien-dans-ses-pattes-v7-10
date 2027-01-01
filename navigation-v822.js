'use strict';
// Group only the modules already admitted by the application's role predicates.
// No new authorization is implied by a navigation entry.
const v822NavGroups=[
 ['Quotidien',['Tableau de bord','Agenda','Mode terrain','Réception GPX','Clients et chiens']],
 ['Élèves et accès',['Inscriptions en attente','Comptes élèves','Suivi pédagogique','Formations et examens','Stages','Registre des certificats']],
 ['Gestion',['Forfaits et paiements','Bilan financier','🎁 Bons cadeaux','Statistiques']],
 ['Formation et ressources',['Mes pistes personnelles','Mes formations','Référentiels AMI','Réseau AMI','Documents']],
 ['Structure',['Organigramme','Communication','Galerie','Paramètres']]
];
function v822Grouped(items){
 const unused=new Set(items);const sections=[];
 for(const [label,keys] of v822NavGroups){
  const found=keys.filter(k=>unused.delete(k));if(found.length)sections.push([label,found]);
 }
 if(unused.size)sections.push(['Autres modules',[...unused]]);
 return sections;
}
function v822RenderNav(allowed,s,g){
 const nav=$('nav');nav.replaceChildren();nav.dataset.role=s.role;
 for(const [label,items] of v822Grouped(allowed)){
  const section=el('section',null,nav);section.className='v822-nav-group';
  const heading=el('div',label,section);heading.className='v822-nav-heading';
  for(const m of items){
   const b=el('button',moduleLabel(m,s),section);b.type='button';b.dataset.module=m;b.className=m===current?'active':'';
   if(m===current)b.setAttribute('aria-current','page');
   if(m==='Réception GPX')void v819Nav(b,s,g);
   b.onclick=()=>{current=m;render()};
  }
 }
 v838AttachNavSearch(nav);
}

// V8.38 — local search of authorized navigation entries, without data requests.
const v838NavAliases={
 'Tableau de bord':'accueil',
 'Clients et chiens':'binômes adhérents élèves',
 'Mode terrain':'présences séance',
 'Réception GPX':'import tracés pistes',
 'Suivi pédagogique':'progression pistes',
 'Registre des certificats':'diplômes attestations',
 'Mes certificats':'diplômes attestations',
 'Forfaits et paiements':'solde règlement',
 'Mes forfaits':'solde séances restantes',
 'Mes rendez-vous':'agenda séances',
 'Mon suivi pédagogique':'progression pistes',
 'Mon profil':'accueil espace élève'
};
function v838NavNormalize(value){
 return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,' ').trim();
}
function v838NavMatches(module,label,query){
 const words=v838NavNormalize(query).split(' ').filter(Boolean);
 const searchable=v838NavNormalize(module+' '+label+' '+(Object.hasOwn(v838NavAliases,module)?v838NavAliases[module]:''));
 return words.every(word=>searchable.includes(word));
}
function v838AttachNavSearch(nav){
 const buttons=[...nav.querySelectorAll('button[data-module]')];
 if(buttons.length<6)return;
 const box=document.createElement('div');box.className='v838-nav-search';
 const label=document.createElement('label');label.htmlFor='v838-nav-query';label.textContent='Rechercher un module';
 const row=document.createElement('div');row.className='v838-nav-search-row';
 const input=document.createElement('input');input.id=label.htmlFor;input.type='search';input.placeholder='Agenda, GPX, chien…';input.autocomplete='off';input.spellcheck=false;
 const clear=document.createElement('button');clear.type='button';clear.dataset.v838NavControl='';clear.textContent='×';clear.setAttribute('aria-label','Effacer la recherche');clear.hidden=true;
 const status=document.createElement('p');status.className='v838-nav-status';status.setAttribute('role','status');
 row.append(input,clear);box.append(label,row,status);nav.prepend(box);
 function filter(){
  let count=0;
  for(const button of buttons){const match=v838NavMatches(button.dataset.module,button.textContent,input.value);button.hidden=!match;if(match)count++;}
  for(const group of nav.querySelectorAll('.v822-nav-group'))group.hidden=!group.querySelector('button[data-module]:not([hidden])');
  clear.hidden=!input.value;
  status.textContent=input.value.trim()?(count?count+' module'+(count===1?'':'s'):'Aucun module trouvé'):'';
 }
 const reset=()=>{input.value='';filter();input.focus()};
 clear.addEventListener('click',reset);
 input.addEventListener('input',filter);
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&input.value){e.preventDefault();e.stopPropagation();reset();}
  if(e.key==='Enter'){e.preventDefault();const visible=buttons.filter(b=>!b.hidden);if(visible.length===1)visible[0].click();else if(visible.length)visible[0].focus();}
 });
}
