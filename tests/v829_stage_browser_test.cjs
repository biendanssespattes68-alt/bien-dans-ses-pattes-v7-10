'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),origin='http://localhost:8829',token='00000000-0000-4000-8000-000000000001';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 try{
 for(const viewport of [{width:1280,height:850},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport});let submitted=0;
  await ctx.route(origin+'/**',async route=>{
   const name=new URL(route.request().url()).pathname.slice(1)||'stage.html';const file=path.join(root,name);
   if(name==='preview.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><button id="print">Certificat</button><button id="report">Bilan</button>'});
   if(!fs.existsSync(file))return route.fulfill({status:404});
   return route.fulfill({path:file});
  });
  await ctx.route('https://ckhudtypjjbyfebuabpx.supabase.co/rest/v1/rpc/**',route=>{
   const url=route.request().url();
   if(url.endsWith('stage_public_info_v829'))return route.fulfill({json:[{title:'Stage fictif · Mantrailing',start_at:'2027-04-03T08:00:00+02:00',end_at:'2027-04-04T17:00:00+02:00',location:'Terrain fictif',description:'Tous niveaux'}]});
   if(url.endsWith('stage_external_signup_v829')){submitted++;const body=route.request().postDataJSON();assert.equal(body.p_token,token);assert.equal(body.p_consent,true);return route.fulfill({json:true});}
   throw Error('unexpected '+url);
  });
  const page=await ctx.newPage();await page.goto(origin+'/stage.html#'+token);await page.getByText('Stage fictif · Mantrailing').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow');
  await page.getByLabel('Prénom',{exact:true}).fill('Test');await page.getByLabel('Nom',{exact:true}).fill('Fictif');await page.getByLabel('E-mail',{exact:true}).fill('test@example.invalid');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Envoyer ma demande'}).click();await page.getByText(/Demande prise en compte/).waitFor();assert.equal(submitted,1);
  await page.goto(origin+'/preview.html');await page.addScriptTag({path:path.join(root,'stages-v829.js')});
  await page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=180;c.height=100;const cx=c.getContext('2d');cx.strokeStyle='#183d3b';cx.lineWidth=4;cx.beginPath();cx.moveTo(20,80);cx.quadraticCurveTo(100,5,160,50);cx.stroke();
   const r={id:'00000000-0000-4000-8000-000000000003',participant_name:'Camille Exemple',dog_name:'Nox',stage_title:'Perfectionnement mantrailing — techniques et conduite de piste',stage_start:'2027-04-03T08:00:00+02:00',stage_end:'2027-04-04T17:00:00+02:00',stage_location:'Lieu fictif',certificate_caption:'Pour son engagement, sa progression et la qualité du travail accompli lors de ce stage.',assessment:'Objectifs : travail en milieu urbain.\nBilan : progression de la lecture du chien.\nSuite : travailler en double aveugle.',signed_at:'2027-04-04T17:01:00+02:00',signature_png:c.toDataURL('image/png').split(',')[1]};
   for(const [id,cert] of [['print',true],['report',false]])document.getElementById(id).onclick=()=>{const w=window.open('','_blank');w.print=()=>{};v829StagePrint(cert?[r,{...r,participant_name:'Alex Exemple'}]:[r],cert,w);};
  });
  for(const [name,count] of [['print',2],['report',1]]){
   const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('#'+name).click()]);await popup.locator('.sheet').first().waitFor();
   await popup.evaluate(async()=>{await Promise.all([...document.images].map(im=>im.decode()));});
   assert.ok(await popup.locator('.logo').first().evaluate(im=>im.naturalWidth>0),'logo loaded');
   const pdf=await popup.pdf({printBackground:true,preferCSSPageSize:true});
   const pages=(pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length;
   assert.equal(pages,count,'one sheet per participant');
   if(process.env.BDSP_QA_STAGE_PDF&&viewport.width===1280&&name==='print')fs.writeFileSync(process.env.BDSP_QA_STAGE_PDF,pdf);
   await popup.close();
  }
  await ctx.close();
 }
 console.log('PASS external signup, mobile width, individual/bulk certificate and signed assessment print pagination.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
