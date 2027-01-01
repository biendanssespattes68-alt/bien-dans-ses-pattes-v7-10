'use strict';
(() => {
 const source=document.getElementById('nav'), bar=document.getElementById('mobile-nav'), theme=document.getElementById('theme');
 const mobile=window.matchMedia('(max-width:700px)');
 const backdrop=document.createElement('div');backdrop.id='v838-menu-backdrop';backdrop.hidden=true;backdrop.setAttribute('aria-hidden','true');document.body.append(backdrop);
 let expanded=false;const actions=document.createElement('div');actions.id='mobile-actions';actions.hidden=true;const exit=document.createElement('button');exit.type='button';exit.textContent='Déconnexion';exit.onclick=()=>{menu(false);document.getElementById('logout').click()};actions.append(exit);document.body.append(actions);
 const openAppearance=v839SetupAppearance(theme);
 const appearance=document.createElement('button');appearance.type='button';appearance.textContent='Apparence';appearance.setAttribute('aria-haspopup','dialog');
 appearance.onclick=()=>{menu(false);openAppearance(bar.querySelector('[data-menu]'))};
 actions.prepend(appearance);
 function menu(open,restoreFocus=false){const wasOpen=expanded;expanded=open&&mobile.matches;open=expanded;document.body.classList.toggle('mobile-menu-open',open);const b=bar.querySelector('[data-menu]');if(b){b.setAttribute('aria-expanded',String(open));b.lastElementChild.textContent=open?'Fermer':'Menu';b.firstElementChild.textContent=open?'×':'☰';}const actions=document.getElementById('mobile-actions');if(actions)actions.hidden=!open;backdrop.hidden=!open;
 if(wasOpen&&!open){const input=source.querySelector('#v838-nav-query');if(input?.value){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));}if(restoreFocus&&mobile.matches)b?.focus({preventScroll:true});}
 if(open&&!wasOpen)source.scrollTop=0;
 }
 let lastKeys='';
 function rebuild(){const focused=bar.contains(document.activeElement)&&document.activeElement?.hasAttribute('data-menu');const buttons=[...source.querySelectorAll('button[data-module]')],keys=buttons.map(b=>b.dataset.module||b.textContent).join('|'),retain=expanded&&lastKeys===keys;lastKeys=keys;bar.replaceChildren();bar.hidden=!buttons.length;if(!buttons.length){menu(false);return;}
 const common=[['Tableau de bord','Accueil','⌂'],['Clients et chiens','Binômes','🐾'],['Mode terrain','Terrain','✓'],['Réception GPX','GPX','⌖'],['Agenda','Agenda','▦'],['Suivi pédagogique','Suivi','◎'],['Communication','Communication','✉']];
 const personal=[['Mon profil','Mon espace','⌂'],['Mes rendez-vous','Mes séances','▦'],['Mes forfaits','Forfaits','▤'],['Mes certificats','Certificats','★'],['Mes chiens','Mes chiens','🐾'],['Mon suivi pédagogique','Mon suivi','◎']];
 const picks=source.dataset.role==='client'?personal:common;
 const used=new Set();for(const [match,label,icon] of picks){const original=buttons.find(b=>b.dataset.module===match||(!b.dataset.module&&(match==='Clients et chiens'?b.textContent.includes(' et chiens'):b.textContent.includes(match))));if(!original||used.has(original)||used.size>=4)continue;used.add(original);const b=document.createElement('button');b.type='button';const pict=document.createElement('span');pict.className='nav-icon';pict.textContent=icon;pict.setAttribute('aria-hidden','true');const caption=document.createElement('span');caption.textContent=label;b.append(pict,caption);b.className=original.classList.contains('active')?'active':'';if(b.className)b.setAttribute('aria-current','page');b.onclick=()=>{menu(false);original.click();window.scrollTo(0,0)};bar.append(b);}
 const more=document.createElement('button');more.type='button';const icon=document.createElement('span');icon.className='nav-icon';icon.textContent='☰';icon.setAttribute('aria-hidden','true');const caption=document.createElement('span');caption.textContent='Menu';more.append(icon,caption);more.dataset.menu='';more.setAttribute('aria-controls','nav');if(buttons.some(b=>!used.has(b)&&b.classList.contains('active')))more.className='active';more.onclick=()=>menu(!expanded);bar.append(more);menu(retain);if(focused&&mobile.matches)more.focus({preventScroll:true});
 }
 new MutationObserver(records=>{if(records.some(r=>!(r.target.nodeType===1?r.target:r.target.parentElement)?.closest('.v838-nav-search')))rebuild()}).observe(source,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});source.addEventListener('click',e=>{if(e.target.closest('button[data-module]')){menu(false);window.scrollTo(0,0)}});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded){e.preventDefault();menu(false,true)}});backdrop.addEventListener('click',()=>menu(false,true));mobile.addEventListener('change',()=>menu(false));rebuild();
})();

