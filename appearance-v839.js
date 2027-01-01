'use strict';
// Visual preferences only: no user identifier, remote storage or business data.
function v839Theme(value){return ['light','dark','auto'].includes(value)?value:'light'}
function v839Density(value){return ['signature','terrain','compact'].includes(value)?value:'signature'}
function v839SetupAppearance(themeButton){
 const dialog=document.getElementById('v839-appearance'),desktopButton=document.getElementById('v839-appearance-open');
 const scheme=window.matchMedia('(prefers-color-scheme: dark)');
 const themeKey='interface-theme',densityKey='interface-density-v839';
 function read(key){try{return localStorage.getItem(key)}catch{return null}}
 function write(key,value){try{localStorage.setItem(key,value)}catch{}}
 let theme=v839Theme(read(themeKey)),density=v839Density(read(densityKey)),returnFocus=null;
 function apply(){
  const dark=theme==='dark'||(theme==='auto'&&scheme.matches);
  document.body.dataset.theme=dark?'dark':'light';
  document.body.dataset.v839Density=density;
  document.body.dataset.v839Theme=theme;
  themeButton.textContent=dark?'☀':'☾';themeButton.title=dark?'Mode clair':'Mode sombre';
  themeButton.setAttribute('aria-label',themeButton.title);themeButton.setAttribute('aria-pressed',String(dark));
  for(const control of dialog.querySelectorAll('input[name="v839-theme"]'))control.checked=control.value===theme;
  for(const control of dialog.querySelectorAll('input[name="v839-density"]'))control.checked=control.value===density;
 }
 function chooseTheme(value){theme=v839Theme(value);write(themeKey,theme);apply()}
 function chooseDensity(value){density=v839Density(value);write(densityKey,density);apply()}
 function open(trigger){
  if(dialog.open)return;
  returnFocus=trigger;apply();dialog.showModal();
 }
 dialog.addEventListener('change',e=>{
  if(e.target.name==='v839-theme')chooseTheme(e.target.value);
  if(e.target.name==='v839-density')chooseDensity(e.target.value);
 });
 dialog.querySelector('[data-v839-reset]').addEventListener('click',()=>{theme='light';density='signature';write(themeKey,theme);write(densityKey,density);apply()});
 dialog.querySelector('[data-v839-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});returnFocus=null});
 desktopButton.addEventListener('click',()=>open(desktopButton));
 themeButton.onclick=()=>chooseTheme(document.body.dataset.theme==='dark'?'light':'dark');
 scheme.addEventListener('change',()=>{if(theme==='auto')apply()});
 window.addEventListener('storage',e=>{if(e.key===themeKey||e.key===densityKey||e.key===null){theme=v839Theme(read(themeKey));density=v839Density(read(densityKey));apply()}});
 apply();
 return open;
}
