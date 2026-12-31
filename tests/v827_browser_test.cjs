'use strict';
// Fictitious report only. Network, private scan and server validation are mocked.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),uid='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002',rid='00000000-0000-4000-8000-000000000003',aid='00000000-0000-4000-8000-000000000004';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 try{
  for(const viewport of [{width:1280,height:850},{width:390,height:844}]){
   const context=await browser.newContext({viewport});let blocked=true,tileCalls=0,osm=0;
   await context.route('http://localhost:8827/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><input id="space" value="bdsp"><button id="open">Ouvrir bilan</button>'}));
   const page=await context.newPage();await page.goto('http://localhost:8827/');
   const tile=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');ctx.fillStyle='#e2e8de';ctx.fillRect(0,0,256,256);ctx.fillStyle='#fff';ctx.fillRect(10,110,235,14);return canvas.toDataURL('image/png').split(',')[1]});
   await context.route('https://data.geopf.fr/**',r=>{tileCalls++;return blocked?r.fulfill({status:403,body:'Access blocked',headers:{'access-control-allow-origin':'*'}}):r.fulfill({status:200,contentType:'image/png',body:Buffer.from(tile,'base64'),headers:{'access-control-allow-origin':'*'}});});
   await context.route('https://tile.openstreetmap.org/**',r=>{osm++;return r.abort()});
   await page.evaluate(({uid,sid,rid,aid})=>{
    window.$=id=>document.getElementById(id);window.session={user:{id:uid}};window.v743Owner=uid;window.v821Epoch=1;
    window.v743ValidId=x=>/^[0-9a-f-]{36}$/.test(x||'');window.names={bdsp:'Bien dans ses pattes'};window.preferredMap='topo';
    window.person=c=>c?c.firstname+' '+c.lastname:'';window.v815TrailCanUse=()=>true;window.v815TrailValid=()=>true;window.v815TrailPath=()=>true;
    window.trainingFields=[['training_date','Date'],['trail_number','Numéro de piste'],['distance_meters','Distance'],['duration_seconds','Durée'],['trail_age_minutes','Ancienneté'],['location','Localisation'],['traceur_name','Nom du traceur'],['weather','Météo'],['temperature','Température'],['wind_direction','Vent'],['difficulty','Difficulté'],['objectives','Objectifs'],['result','Résultat'],['dog_behavior','Comportement du chien'],['handler_behavior','Comportement du conducteur'],['difficulties_observed','Difficultés observées'],['instructor_feedback','Bilan de l’instructeur'],['next_objectives','Prochains objectifs'],['private_notes','Privé']];
    window.formatGPXDuration=n=>Math.floor(n/60)+' min '+n%60+' s';
    window.parseGPX=()=>{const pts=Array.from({length:15},(_,i)=>({lat:47.6+i*.0008,lon:7.1+Math.sin(i)*.005,time:1+i*10000}));return {points:pts,segs:[pts],start:1,end:140001,distance:2500};};
    window.gpxStorage=async()=>new Blob(['fake']);
    const can=document.createElement('canvas');can.width=can.height=180;const cx=can.getContext('2d');cx.strokeStyle='#243675';cx.lineWidth=8;cx.beginPath();cx.moveTo(20,150);cx.quadraticCurveTo(100,10,160,100);cx.stroke();
    window.asset={id:aid,space_id:sid,owner_user_id:uid,png_base64:can.toDataURL('image/png').split(',')[1],created_at:'2026-12-30T12:00:00Z'};
    window.validation=null;window.signWrites=0;window.api=async(p,m,b)=>{
     if(p.startsWith('report_signature_assets_v827?'))return [asset];
     if(p.startsWith('report_validations_v827?'))return validation?[validation]:[];
     if(p==='rpc/save_report_validation_v827'){signWrites++;return [validation={space_id:sid,owner_user_id:uid,report_key:b.p_report_key,fingerprint:b.p_fingerprint,signature_id:b.p_signature_id,signed_at:'2026-12-31T08:06:31Z'}];}
     if(p==='rpc/remove_report_validation_v827'){validation=null;return true;}
     throw Error('Unexpected '+p);
    };
    window.space={id:sid,slug:'bdsp',role:'admin',name:'BDSP'};
    window.row={id:rid,participant_id:'pt',training_date:'2026-12-30',trail_number:1,distance_meters:3000,duration_seconds:2300,trail_age_minutes:160,location:'Lieu fictif',traceur_name:'Traceur fictif',weather:'Pluie',temperature:3,wind_direction:'Sud',difficulty:'Technique',objectives:'Analyser le comportement du chien sur plusieurs situations.',result:'Réussi',dog_behavior:'Travail régulier avec quelques hésitations.',handler_behavior:'Vérification des indications et adaptation du rythme.',difficulties_observed:'Marquages. '.repeat(15),instructor_feedback:'Observation détaillée. '.repeat(34),next_objectives:'Objectifs pédagogiques à travailler. '.repeat(12),private_notes:'DONNEE PRIVEE NE PAS IMPRIMER',gpx_runner_path:sid+'/a/runner.gpx',gpx_dog_path:sid+'/b/dog.gpx',gpx_runner_distance_m:2500,gpx_dog_distance_m:3000,gpx_runner_duration_s:1350,gpx_dog_duration_s:2300};
    window.participants=[{id:'pt',client_id:'c',dog_id:'d',session_id:'se'}];window.clients=[{id:'c',firstname:'Élève',lastname:'Fictif'}];window.dogs=[{id:'d',name:'Fido'}];window.sessions=[{id:'se',location:'Lieu fictif'}];
   },{uid,sid,rid,aid});
   await page.addScriptTag({path:path.join(root,'trails-v824.js')});await page.addScriptTag({path:path.join(root,'report-v827.js')});
   const app=fs.readFileSync(path.join(root,'app.js'),'utf8');await page.addScriptTag({content:app.slice(app.indexOf('async function printPedagogy('),app.indexOf('if(new URLSearchParams(location.search)'))});
   await page.evaluate(()=>{ $('open').onclick=()=>printPedagogy(space,[row],participants,clients,dogs,sessions); });
   const open=async()=>{const [w]=await Promise.all([page.waitForEvent('popup'),page.locator('#open').click()]);await w.getByText('Bilan individuel · une feuille A4').waitFor({timeout:20000});return w;};
   let w=await open();await w.getByText(/Fond IGN indisponible : schéma GPS/).waitFor();assert.equal(await w.locator('.v827-map svg image').count(),0);assert.equal(osm,0);
   assert.equal(await w.getByText('DONNEE PRIVEE NE PAS IMPRIMER').count(),0);assert.equal(await w.getByText('Scan privé disponible. Vérifie le bilan avant de signer.').count(),1);
   w.once('dialog',d=>d.accept());await w.getByRole('button',{name:'Valider et signer ce bilan'}).click();await w.getByText('Signature conservée en ligne pour ce bilan.').waitFor();assert.equal(await w.locator('.v827-ink img').isVisible(),true);
   const pdf=await w.pdf({printBackground:true,preferCSSPageSize:true});if(process.env.BDSP_QA_PDF&&viewport.width===1280)fs.writeFileSync(process.env.BDSP_QA_PDF,pdf);assert.equal((pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,1,'Bilan individuel imprimé sur une page');
   await w.close();blocked=false;w=await open();await w.getByText(/Plan IGN · © IGN/).waitFor();assert.ok(await w.locator('.v827-map svg image').count()>0);await w.getByText(/Validé et signé le/).waitFor();assert.equal(await page.evaluate(()=>signWrites),1);assert.equal(await w.locator('.v827-ink img').isVisible(),true);await w.close();
   await page.evaluate(()=>row.result='Modifié après validation');w=await open();await w.getByText(/Bilan modifié depuis sa dernière signature/).waitFor();assert.equal(await w.locator('.v827-ink img').isVisible(),false);w.once('dialog',d=>d.accept());await w.getByRole('button',{name:'Valider et signer ce bilan'}).click();await w.getByText('Signature conservée en ligne pour ce bilan.').waitFor();w.once('dialog',d=>d.accept());await w.getByRole('button',{name:'Retirer la signature'}).click();await w.getByText('Bilan non signé',{exact:true}).waitFor();await w.close();
   w=await open();await w.getByText('Bilan non signé',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>validation),null);assert.ok(tileCalls>0&&osm===0);await w.close();
   // Non-owner role never exposes the stored scan or signing controls.
   await page.evaluate(()=>{space.role='client';});w=await open();assert.equal(await w.getByRole('button',{name:'Valider et signer ce bilan'}).count(),0);await w.close();await context.close();
  }
  console.log('PASS : carte IGN et repli GPX sur 403, une page PDF A4, signature privée persistante, modification exige revalidation, retrait persistant, PC/mobile, accès propriétaire.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
