'use strict';
(() => {
 const source=document.getElementById('nav'), bar=document.getElementById('mobile-nav'), theme=document.getElementById('theme');
 let expanded=false;
 function apply(dark){document.body.dataset.theme=dark?'dark':'light';theme.textContent=dark?'Mode clair':'Mode sombre';theme.setAttribute('aria-pressed',String(dark));}
 try{apply(localStorage.getItem('interface-theme')==='dark')}catch{apply(false)}
 theme.onclick=()=>{const dark=document.body.dataset.theme!=='dark';apply(dark);try{localStorage.setItem('interface-theme',dark?'dark':'light')}catch{}};
 function menu(open){expanded=open;document.body.classList.toggle('mobile-menu-open',open);const b=bar.querySelector('[data-menu]');if(b)b.setAttribute('aria-expanded',String(open));}
 function rebuild(){const buttons=[...source.querySelectorAll('button')];bar.replaceChildren();bar.hidden=!buttons.length;menu(false);if(!buttons.length)return;
 const picks=[['Tableau de bord','Accueil','⌂'],['Agenda','Agenda','▦'],[' et chiens','Binômes','🐾'],['Communication','Communication','✉'],['Mon profil','Mon espace','⌂'],['Mes rendez-vous','Mes séances','▦'],['Mes chiens','Mes chiens','🐾'],['Mon suivi pédagogique','Mon suivi','◎'],['Suivi pédagogique','Suivi','◎']];
 const used=new Set();for(const [match,label,icon] of picks){const original=buttons.find(b=>b.textContent.includes(match));if(!original||used.has(original)||used.size>=4)continue;used.add(original);const b=document.createElement('button');b.type='button';b.textContent=icon+' '+label;b.className=original.classList.contains('active')?'active':'';if(b.className)b.setAttribute('aria-current','page');b.onclick=()=>{menu(false);original.click();window.scrollTo(0,0)};bar.append(b);}
 const more=document.createElement('button');more.type='button';more.textContent='☰ Menu';more.dataset.menu='';more.setAttribute('aria-controls','nav');more.setAttribute('aria-expanded','false');if(buttons.some(b=>!used.has(b)&&b.classList.contains('active')))more.className='active';more.onclick=()=>menu(!expanded);bar.append(more);
 }
 new MutationObserver(rebuild).observe(source,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});source.addEventListener('click',()=>{menu(false);window.scrollTo(0,0)});document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});rebuild();
})();
