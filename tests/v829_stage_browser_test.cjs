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
  await page.goto(origin+'/preview.html');await page.addScriptTag({path:path.join(root,'workflows-v845.js')});await page.addScriptTag({path:path.join(root,'stages-v829.js')});
  await page.addScriptTag({path:path.join(root,'network-v829.js')});
  await page.evaluate(async token=>{
   const sid='00000000-0000-4000-8000-000000000002',pid='00000000-0000-4000-8000-000000000003',did='00000000-0000-4000-8000-000000000004';
   const space=document.createElement('input');space.id='space';space.value='bdsp';document.body.append(space);
   const main=document.createElement('main');main.id='module-stage';document.body.append(main);
   window.$=id=>document.getElementById(id);window.session={user:{id:'fixture-user'}};window.generation=1;
   window.v81CanManage=s=>s.role==='admin';window.v743ValidId=x=>/^[0-9a-f-]{36}$/.test(x||'');window.v743Id=x=>x;
   window.el=(tag,txt,parent)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(parent)parent.append(n);return n};
   window.button=(p,l,f)=>{const b=el('button',l,p);b.onclick=()=>f();return b};
   window.field=(p,l,v='',type='text')=>{const b=el('input',null,el('label',l,p));b.type=type;b.value=v;return b};
   window.select=(p,l,opts)=>{const b=el('select',null,el('label',l,p));for(const [v,t] of opts)el('option',t,b).value=v;return b};
   window.notice=()=>{};window.render=async()=>{};window.stageWrites=[];
   const stage={id:token,space_id:sid,title:'Stage futur fictif',start_at:new Date(Date.now()+86400000).toISOString(),end_at:new Date(Date.now()+172800000).toISOString(),location:'Terrain fictif',description:'Tous niveaux',capacity:8,token,published:true};
   window.v743Paged=async(table,query,order)=>{if(query.includes('&order='))throw Error('double order');return table==='stages_v829'?[stage]:table==='clients'?[{id:pid,firstname:'Camille',lastname:'Exemple'}]:table==='dogs'?[{id:did,name:'Nox'}]:[]};
   window.api=async(path,method,body)=>{if(path==='rpc/get_my_dogs')return [{dog_id:did,client_id:pid,name:'Nox'}];window.stageWrites.push({path,body});return path==='rpc/stage_admin_add_v845'?did:true};
   window.stageSpace={id:sid,slug:'bdsp',role:'admin'};window.stageOwn=[{client_id:pid,firstname:'Camille',lastname:'Exemple'}];
   await v829Stages(main,stageSpace,1);
  },token);
  await page.getByText('Stage futur fictif').waitFor();
  assert.ok(await page.getByRole('link',{name:'Lien d’inscription externe'}).isVisible());
  assert.equal(await page.getByRole('link',{name:'Lien d’inscription externe'}).getAttribute('href'),origin+'/stage.html#'+token);
  await page.getByText('Ajouter un élève existant au stage',{exact:true}).click();
  await page.getByLabel('Élève à inscrire').selectOption('00000000-0000-4000-8000-000000000003');
  await page.getByLabel('Chien participant').selectOption('00000000-0000-4000-8000-000000000004');
  await page.getByLabel('Je confirme cette place avec l’élève').check();await page.getByRole('button',{name:'Confirmer cette inscription'}).click();
  await page.waitForFunction(()=>stageWrites.some(x=>x.path==='rpc/stage_admin_add_v845'&&x.body.p_stage&&x.body.p_dog==='00000000-0000-4000-8000-000000000004'));
  await page.evaluate(async()=>{const main=$('module-stage');main.replaceChildren();stageWrites.length=0;await v829Stages(main,{...stageSpace,role:'client'},1,stageOwn);});
  assert.equal(await page.getByText('Ajouter un élève existant au stage',{exact:true}).count(),0);
  await page.getByText('M’inscrire avec Camille').click();assert.equal(await page.locator('#module-stage select').inputValue(),'00000000-0000-4000-8000-000000000004');
  await page.getByRole('button',{name:'Envoyer ma demande'}).click();await page.waitForFunction(()=>stageWrites.length===1);
  assert.equal(await page.evaluate(()=>stageWrites[0].path),'rpc/stage_pupil_signup_v829');
  await page.evaluate(async()=>{
    const main=$('module-stage');main.replaceChildren();stageWrites.length=0;
    const past={id:tokenFixture(),space_id:stageSpace.id,title:'Stage passé fictif',start_at:'2020-05-14T06:00:00Z',end_at:'2020-05-17T16:00:00Z',location:'Terrain fictif',capacity:6,published:false};
    function tokenFixture(){return '00000000-0000-4000-8000-000000000001';}
    const client='00000000-0000-4000-8000-000000000003',entry={id:'00000000-0000-4000-8000-000000000004',stage_id:past.id,space_id:stageSpace.id,client_id:client,dog_id:'00000000-0000-4000-8000-000000000005',firstname:'Camille',lastname:'Exemple',dog_name:'',email:'camille@example.invalid',status:'present',participant_source:'manual_pupil'};
    const participant={id:'00000000-0000-4000-8000-000000000006',space_id:stageSpace.id,client_id:client,dog_id:entry.dog_id,status:'present'};
    const track={id:'00000000-0000-4000-8000-000000000007',participant_id:participant.id,training_date:'2020-05-15',trail_number:1,distance_meters:120,duration_seconds:100,gpx_dog_path:'dog-fixture'};
    window.v743Paged=async(table)=>table==='stages_v829'?[past]:table==='stage_participants_v829'?[entry]:table==='session_participants'?[participant]:table==='clients'?[{id:client,firstname:'Camille',lastname:'Exemple',email:'camille@example.invalid'}]:[];
    window.v743Batch=async()=>[track,{...track,id:'00000000-0000-4000-8000-000000000009',training_date:'2019-01-01'}];
    window.v82ParisToday=()=>new Date().toISOString().slice(0,10);window.v82ValidMeasure=v=>v!=null&&Number.isFinite(Number(v));window.v82Duration=v=>v+' s';window.v742Date=v=>v;window.confirm=()=>true;
    window.api=async(path,method,body)=>{if(path.startsWith('report_signature_assets_v827?'))return [{id:'00000000-0000-4000-8000-000000000008',created_at:'2020-06-01T08:00:00Z'}];stageWrites.push({path,body});return path==='stage_trails_v845'?[body]:true};
    await v829Stages(main,stageSpace,1);
  });
  await page.getByText('Pistes pédagogiques du stage',{exact:true}).click();await page.getByRole('button',{name:'Rattacher cette piste au stage'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Rattacher cette piste au stage'}).count(),1);
  await page.getByRole('button',{name:'Rattacher cette piste au stage'}).click();await page.waitForFunction(()=>stageWrites.some(x=>x.path==='stage_trails_v845'&&x.body.training_record_id==='00000000-0000-4000-8000-000000000007'));
  assert.equal(await page.getByRole('button',{name:'Publier et ouvrir les inscriptions'}).count(),0);
  await page.getByText('Créer un stage',{exact:true}).click();
  await page.getByLabel('Intitulé',{exact:true}).first().fill('Stage passé bis');
  await page.getByLabel('Début (heure locale)').fill('2020-05-14T08:00');
  await page.getByLabel('Fin (heure locale)').fill('2020-05-17T18:00');
  await page.getByLabel('Lieu réel du stage').fill('Terrain fictif');
  await page.getByRole('button',{name:'Créer le brouillon'}).click();
  await page.waitForFunction(()=>stageWrites.some(x=>x.path==='stages_v829'));
  await page.getByText('Ajouter un participant au stage passé',{exact:true}).click();
  await page.getByLabel('Type de participant').selectOption('manual_self');
  await page.getByLabel('Je confirme sa participation réelle à ce stage').check();
  await page.getByRole('button',{name:'Enregistrer la présence'}).click();
  await page.waitForFunction(()=>stageWrites.some(x=>x.path==='rpc/stage_manual_add_v830'&&x.body.p_source==='manual_self'));
  await page.getByText('Signer le certificat de participation seul',{exact:true}).click();
  await page.getByLabel('Je confirme et signe cette attestation de présence').check();
  await page.getByRole('button',{name:'Signer le certificat',exact:true}).click();
  await page.waitForFunction(()=>stageWrites.some(x=>x.path==='rpc/stage_certificate_sign_v830'&&!('p_assessment' in x.body)));
  await page.evaluate(()=>{const main=$('module-stage');main.replaceChildren();v829Network(main,stageSpace);});
  assert.ok(await page.getByText('Morgane Verschoren · Antoine Vanderlinden').isVisible());
  assert.ok(await page.getByText('Audrey Morato').isVisible());
  assert.ok(await page.getByText('Stéphane Bazin').isVisible());
  await page.locator('#module-stage').evaluate(n=>n.remove());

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
