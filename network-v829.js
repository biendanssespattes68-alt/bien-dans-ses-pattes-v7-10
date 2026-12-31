'use strict';
// Directory information: AMI founder page and partner sites, plus owner-confirmed qualifications.
const v829NetworkModule='Réseau AMI';
function v829Network(parent,s){
 if(s.slug!=='bdsp')return;
 const logo=el('img',null,parent);logo.src='partners/ami.webp';logo.alt='Alliance Mantrailing Internationale';logo.className='v829-ami-logo';
 el('p','Conseils, progression et examens dans le réseau Alliance Mantrailing Internationale. Pour passer un examen auprès d’un autre instructeur certifiant, prends contact directement avec lui afin de convenir des modalités.',parent);
 function link(p,txt,url){const a=el('a',txt,p);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
 link(parent,'Site officiel de l’AMI','https://alliance-mantrailing.org/');
 el('h3','Instructeurs certifiants AMI',parent);
 const grid=el('div',null,parent);grid.className='v829-partner-grid';
 const entries=[
 ['Bien dans ses pattes','Stéphane Jeannerey','Éducateur comportementaliste canin · Instructeur certifié EMP · Instructeur certifiant AMI','bdsp.jpg','https://bien-dans-ses-pattes.com/'],
 ['L’Essence de la Meute','Morgane Verschoren · Antoine Vanderlinden','Fondateurs AMI · Instructeurs certifiants · Belgique','partners/essence.webp','https://essencedelameute.be/'],
 ['Cyn’ergie','Zoé Vandenbulcke','Fondatrice AMI · Instructrice certifiante · Grand Est','partners/cynergie.webp','https://cynergie-mantrailing.fr/']
 ];
 for(const [name,person,subtitle,src,url] of entries){
  const card=el('article',null,grid);card.className='card v829-partner';
  const img=el('img',null,card);img.alt=name;img.src=src;img.loading='lazy';
  el('h4',name,card);el('strong',person,card);el('p',subtitle,card);link(card,'Visiter le site',url);
 }
 el('h3','Instructeurs affiliés AMI',parent);
 const affiliates=el('div',null,parent);affiliates.className='v829-partner-grid';
 for(const [person,school] of [['Audrey Morato',''],['Stéphane Bazin','Knipif']]){const card=el('article',null,affiliates);card.className='card';el('strong',person,card);if(school)el('p',school,card);el('p','Instructeur affilié AMI',card);}
 link(parent,'Consulter les informations du réseau','https://alliance-mantrailing.org/');
}
