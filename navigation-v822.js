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
}
