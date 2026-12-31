'use strict';
// V8.36 Signature — preferences on this device only, navigation state in memory.
const v836ModeKey='bdsp-workbench-mode-v836';
const v836Modes={all:'Vue complète',field:'Terrain',office:'Gestion'};
const v836Order={
 all:['today','prep','review','directory','gpx','agenda','packages','payments','requests'],
 field:['today','prep','gpx','directory','agenda','review','requests','packages','payments'],
 office:['directory','packages','payments','requests','review','agenda','prep','today','gpx']
};
function v836Mode(value){return Object.hasOwn(v836Modes,value)?value:'all';}
function v836ReadMode(){try{return v836Mode(localStorage.getItem(v836ModeKey));}catch{return 'all';}}
function v836SaveMode(mode){try{localStorage.setItem(v836ModeKey,v836Mode(mode));}catch{/* preference is still usable in memory */}}
function v836Greeting(date=new Date()){
 const hour=Number(new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',hourCycle:'h23'}).formatToParts(date).find(p=>p.type==='hour')?.value);
 return (hour>=18?'Bonsoir':'Bonjour')+' Stéphane';
}
function v836OrderActions(keys,mode){
 const order=v836Order[v836Mode(mode)],weight=k=>order.includes(k)?order.indexOf(k):order.length;
 return [...keys].sort((a,b)=>weight(a)-weight(b));
}
function v836Hero(parent,s){
 const hero=el('section',null,parent);hero.className='v89-welcome v836-hero';
 const text=el('div',null,hero);el('p',s.name,text).className='v836-brand';
 el('span',new Date().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'long',day:'numeric',month:'long',year:'numeric'}),text).className='v89-date';
 el('h2',v836Greeting(),text);
 const logo=el('img',null,hero);logo.src='bdsp.jpg';logo.alt='Logo Bien dans ses pattes';logo.onerror=()=>logo.remove();
}
function v836Workbench(parent,s,g){
 if(!v84CanUse(s))return;
 const uid=session.user.id,live=()=>v743Live(s,g,uid)&&v84CanUse(s)&&current===modules[0]&&parent.isConnected;
 const block=el('section',null,parent);block.className='v836-workbench';
 const head=el('div',null,block);head.className='v836-workbench-head';el('h3','Mes raccourcis',head);
 const toggles=el('div',null,head);toggles.className='v836-mode';toggles.setAttribute('role','group');toggles.setAttribute('aria-label','Ordre des raccourcis');
 const actions=el('div',null,block);actions.className='v89-quick v836-actions';
 const targets=new Map(),modeButtons=new Map();
 function nav(target){if(live()){current=target;return render();}}
 const quick=(key,label,sub,fn,main=false)=>{
  const b=button(actions,'',()=>{if(live())return fn();});b.dataset.shortcut=key;if(main)b.className='v89-main-action';
  el('strong',label,b);el('span',sub,b);targets.set(key,b);
 };
 quick('today','Séances du jour','Présences et décomptes',()=>v89OpenToday(s),true);
 quick('prep','Préparer les séances','Inscriptions à vérifier',()=>{parent.querySelector('.v835-preparation')?.scrollIntoView({block:'start',behavior:'smooth'});});
 quick('review','Séances à régulariser','Reprendre une séance passée',()=>v89OpenReview(s));
 quick('directory','Fiches élèves','Binômes et dossiers complets',()=>nav(modules[1]));
 quick('gpx','Réception GPX','Affecter les pistes',()=>nav('Réception GPX'));
 quick('agenda','Agenda','Planning et réservations',()=>nav(modules[3]));
 if(v87CanUse(s)){quick('packages','Forfaits','Soldes, achats et tarifs',()=>nav(modules[2]));quick('payments','Règlements','Saisies et corrections',()=>nav(v87FinanceModule));}
 if(v81CanManage(s))quick('requests','Inscriptions à traiter','Nouveaux dossiers et accès',()=>nav('Inscriptions en attente'));
 const paint=mode=>{
  mode=v836Mode(mode);
  for(const key of v836OrderActions(targets.keys(),mode))actions.append(targets.get(key));
  for(const [k,b] of modeButtons)b.setAttribute('aria-pressed',String(k===mode));
  actions.dataset.mode=mode;
 };
 for(const [key,label] of Object.entries(v836Modes)){
  const b=el('button',label,toggles);b.type='button';b.onclick=()=>{if(!live())return;paint(key);v836SaveMode(key);};modeButtons.set(key,b);
 }
 paint(v836ReadMode());
}
let v836View=null,v836Dossier=null;
function v836Reset(){v836View=null;v836Dossier=null;delete document.body.dataset.v836View;}
function v836ViewState(s,module){return {user:session?.user?.id,space:s?.id,role:s?.role,module,epoch:v821Epoch};}
function v836SameView(a,b){return !!a&&!!b&&['user','space','role','module','epoch'].every(k=>a[k]===b[k]);}
function v836BeforeRender(s,module){
 const key=v836ViewState(s,module),changed=!v836SameView(v836View,key);
 v836View=key;v836Dossier=null;
 document.body.dataset.v836View=v84CanUse(s)&&module===modules[0]?'workbench':'module';
 if(changed)window.scrollTo(0,0);
}
function v836DossierEntry(s,clientId,origin,c){
 const key=v836ViewState(s,current),same=v836SameView(v836Dossier?.view,key)&&v836Dossier?.client===clientId&&v836Dossier?.origin===origin&&c.querySelector('.v743-dossier-header');
 let anchor=null;
 if(same){
  const active=document.activeElement?.closest('[data-v836-section]');
  const visible=[...c.querySelectorAll('[data-v836-section]')].filter(x=>{const r=x.getBoundingClientRect();return r.top<=Math.max(150,innerHeight/2)&&r.bottom>80;});
  anchor=(active||visible.sort((a,b)=>Math.abs(a.getBoundingClientRect().top-80)-Math.abs(b.getBoundingClientRect().top-80))[0])?.dataset.v836Section??null;
 }else v836Dossier={view:key,client:clientId,origin,returnY:window.scrollY};
 document.body.dataset.v836View='dossier';
 return {state:v836Dossier,refresh:!!same,anchor,initialY:0};
}
function v836HeaderReady(nav,title){
 if(!nav.refresh){title.tabIndex=-1;title.focus({preventScroll:true});window.scrollTo(0,0);}
 nav.initialY=window.scrollY;
}
function v836RestoreDossier(nav,ctx,grid){
 if(!nav.refresh||nav.anchor==null||!ctx.live()||Math.abs(window.scrollY-nav.initialY)>35)return;
 const target=[...grid.querySelectorAll('[data-v836-section]')].find(x=>x.dataset.v836Section===nav.anchor);
 if(target)target.scrollIntoView({block:'start',behavior:'instant'});
}
async function v836ReturnDossier(nav,ctx){
 if(!ctx.live())return;
 const saved=nav.state;
 if(!saved||!v836SameView(saved.view,v836ViewState(ctx.s,current)))return;
 v836Dossier=null;
 const expected=generation+1;await render();
 if(!v743Live(ctx.s,expected,saved.view.user)||!v836SameView(saved.view,v836ViewState(ctx.s,current)))return;
 if(saved.origin==='directory'){
  const card=[...$('content').querySelectorAll('[data-v836-client]')].find(x=>x.dataset.v836Client===saved.client);
  if(card){card.scrollIntoView({block:'center',behavior:'instant'});card.querySelector('.v836-open-dossier')?.focus({preventScroll:true});return;}
 }
 window.scrollTo(0,saved.returnY);
}
function v836DossierRail(parent,grid,ctx){
 const sections=[...grid.children].filter(x=>x.classList.contains('v743-section'));
 const rail=el('nav',null,parent);parent.insertBefore(rail,grid);rail.className='v836-rail';rail.setAttribute('aria-label','Rubriques de la fiche');
 const main=el('div',null,rail);main.className='v836-rail-primary';
 const jump=section=>{if(ctx.live())section.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});};
 const labels={'Prochaines séances':'Séances','Forfaits et historique':'Forfaits','Chiens':'Chiens','Diplômes et certificats':'Diplômes','Règlements enregistrés':'Règlements'};
 for(let i=0;i<sections.length;i++){
  const section=sections[i],label=section.querySelector('h3')?.textContent||'Rubrique';section.dataset.v836Section=String(i);
  if(Object.hasOwn(labels,label))button(main,labels[label],()=>jump(section));
 }
 const rest=el('div',null,rail);rest.className='v836-rail-rest';
 const choice=select(rest,'Aller à une rubrique',[['','Choisir…'],...sections.map((x,i)=>[String(i),x.querySelector('h3')?.textContent||'Rubrique'])]);choice.setAttribute('aria-label','Aller à une rubrique');
 choice.onchange=()=>{if(choice.value!=='')jump(sections[Number(choice.value)]);};
 button(rest,'Haut de fiche',()=>{if(ctx.live()){window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}});
}
