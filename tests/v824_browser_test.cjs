'use strict';
// Actual DOM on desktop and phone, fictitious history only, no network/production.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 try{
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main id="root"></main>');
  await page.addStyleTag({path:path.join(root,'style.css')});
  await page.evaluate(()=>{
   window.el=(tag,text,parent)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;parent?.append(n);return n;};
   window.button=(p,l,fn)=>{const n=el('button',l,p);n.onclick=fn;return n;};
   window.field=(p,l,v,t)=>{const lab=el('label',l,p),n=el('input',null,lab);n.type=t;n.value=v;return n;};
   window.select=(p,l,opts)=>{const n=el('select',null,el('label',l,p));for(const [v,t] of opts){el('option',t,n).value=v;}return n;};
   window.v743Line=(p,l,v)=>{if(v!=null&&v!=='')el('p',l+': '+v,p);};
   window.v742Date=s=>s.split('-').reverse().join('/');
   window.v743Label=s=>s;
  });
  await page.addScriptTag({path:path.join(root,'trails-v824.js')});
  await page.addScriptTag({path:path.join(root,'progression-v82.js')});
  await page.evaluate(()=>v82ProgressPanel(document.querySelector('#root'),Array.from({length:15},(_,i)=>({id:String(i),dog_name:'Chien fictif',dog_id:'d',session_id:'s'+i,training_date:'2026-12-'+String(i+1).padStart(2,'0'),trail_number:1,distance_meters:100,duration_seconds:20,instructor_feedback:'Bilan fictif '+(i+1)})),[['d','Chien fictif']],v824SharedDetails));
  assert.equal(await page.locator('.v824-trail').count(),10);
  assert.match(await page.locator('.v82-progress-metrics').innerText(),/15/);
  assert.match(await page.locator('.v824-trail').first().innerText(),/15\/12\/2026/);
  await page.locator('.v824-trail summary').first().click();await page.getByText('Bilan de l’instructeur: Bilan fictif 15',{exact:true}).waitFor();
  await page.locator('.v824-history summary').click();await page.waitForFunction(()=>document.querySelectorAll('.v824-trail').length===15);
  assert.match(await page.locator('.v824-history .v824-trail').last().innerText(),/01\/12\/2026/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.getByLabel('Depuis').fill('2026-12-10');assert.equal(await page.locator('.v824-trail').count(),6);
  assert.match(await page.locator('.v824-history summary').innerText(),/\(0\)/);
  // Signature preview is owner-only and requires an explicit confirmation.
  await page.evaluate(()=>{
   window.session={user:{id:'owner'}};window.v743Owner='owner';window.v821Epoch=1;
   window.$=()=>({value:'bdsp'});window.confirm=()=>true;
   const add=(t,v,p=document.body)=>el(t,v,p);
   v824ReportSignature(window,document,add,{slug:'bdsp',role:'client'},{},'owner',1);
   v824ReportSignature(window,document,add,{slug:'bdsp',role:'admin'},{},'owner',1);
  });
  assert.equal(await page.getByRole('button',{name:'Valider et signer ce bilan'}).count(),1);
  await page.getByLabel('Choisir le scan de signature').setInputFiles({name:'signature-fictive.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==','base64')});
  await page.getByRole('button',{name:'Valider et signer ce bilan'}).click();
  await page.getByText('Signature apposée sur cet aperçu. Enregistre le PDF.').waitFor();
  await page.getByRole('button',{name:'Retirer la signature'}).click();
  await page.getByText('Bilan non signé',{exact:true}).waitFor();
  await page.evaluate(()=>{session=null;v824ResetSignature();});
  await page.getByRole('button',{name:'Valider et signer ce bilan'}).click();
  await page.getByText('Connexion modifiée : ouvre à nouveau le bilan.').waitFor();
  await page.close();
 }
 console.log('PASS : 10 pistes, historique, détails accessibles, cumul complet, filtre chronologique et formats PC/téléphone.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
