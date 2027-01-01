'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),sid='00000000-0000-4000-8000-000000000001',rid='00000000-0000-4000-8000-000000000002',cid='00000000-0000-4000-8000-000000000003',did='00000000-0000-4000-8000-000000000004',pid='00000000-0000-4000-8000-000000000005';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});try{
 for(const viewport of [{width:1280,height:850},{width:390,height:844}]){
  const page=await browser.newPage({viewport,acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><header><select id="space"><option value="bdsp">BDSP</option></select></header><aside id="nav"></aside><main><p class="notice"></p><section id="content"></section></main>');await page.addStyleTag({path:path.join(root,'style.css')});
  await page.evaluate(({sid,rid,cid,did,pid})=>{
   window.$=id=>document.getElementById(id);window.session={user:{id:pid}};window.generation=1;window.busy=false;window.current='Formations et examens';window.modules=[null,null,null,null,null,'Formations et examens'];window.space={id:sid,slug:'bdsp',role:'admin'};window.v81CanManage=s=>s.slug==='bdsp'&&s.role==='admin';window.person=c=>c?c.firstname+' '+c.lastname:'';window.writes=[];window.render=async()=>{};window.saveRow=async(t,s,r,d)=>{writes.push({t,s,r,d});};window.confirm=()=>true;
   window.cl={id:cid,space_id:sid,firstname:'Élève',lastname:'Fictif',active:true,person_id:pid};window.dog={id:did,client_id:cid,name:'Chien fictif',active:true,identification_number:'000000000000001',breed:'Berger'};
   window.exam={id:rid,space_id:sid,client_id:cid,dog_id:did,issuing_organization:'AMI',certification_name:'Examen AMI MT3',level:'MT3',exam_date:'2026-01-03',result:'passed',attempt_number:1,examiner_name:'Examinateur fictif',ami_exam_location:'Lieu fictif',ami_traceur_name:'Traceur fictif',ami_grid_reference:'Grille fictive',ami_score:42,ami_min_score:40,ami_eliminatory:false,exam_fee:100};
   window.mem={id:'00000000-0000-4000-8000-000000000006',space_id:sid,person_id:pid,status:'verified',verified_at:'2026-01-01T10:00:00Z',verified_by:pid,valid_from:'2026-01-01',valid_until:'2026-12-31',membership_number:'AFC-FICTIF',created_at:'2026-01-01T10:00:00Z',updated_at:'2026-01-01T10:00:00Z'};
   window.api=async(q)=>q.startsWith('clients?')?[cl]:q.startsWith('dogs?')?[dog]:q.startsWith('certifications?')?[exam]:q.startsWith('ami_examiner_authorizations?')?['MT1','MT2','MT3','MT4','MT5'].map(level=>({level,active:true})):q.startsWith('afc_memberships_v814?')?[mem]:Promise.reject(Error('Unknown fixture query '+q));
  },{sid,rid,cid,did,pid});
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8');const helpers=['function el(','function button(','function notice(','function field(','function select(','function formFields('].map(x=>app.slice(app.indexOf(x),app.indexOf('\n',app.indexOf(x)))).join('\n');
  await page.addScriptTag({content:helpers+'\n'+app.slice(app.indexOf('function normSearch('),app.indexOf('function parseGPX('))});
  for(const f of ['student-v742.js','dossier-v743.js','afc-v814.js','ami-dossier-v832.js','workflows-v845.js','progression-v82.js'])await page.addScriptTag({path:path.join(root,f)});
  await page.evaluate(()=>v82AmiExams($('content'),space,generation));
  await page.locator('.v845-exam-readiness').getByText('Dossier AFC à assembler / transmettre',{exact:true}).waitFor();
  await page.getByLabel('État de préparation AFC').selectOption('ready');await page.getByText('Aucun dossier correspondant.').waitFor();await page.getByLabel('État de préparation AFC').selectOption('assemble');
  await page.getByRole('button',{name:'Déclarer la transmission réelle'}).click();const transmission=page.locator('.v82-exam-form');assert.equal(await transmission.getByLabel('Suivi de reconnaissance').inputValue(),'submitted');assert.equal(await transmission.getByLabel('Date de transmission AMI / AFC').inputValue(),'');
  await transmission.getByRole('button',{name:'Enregistrer le dossier AMI'}).click();await page.waitForFunction(()=>document.querySelector('.notice').textContent.includes('date réelle de transmission'));assert.equal(await page.evaluate(()=>writes.length),0);await transmission.getByRole('button',{name:'Fermer',exact:true}).click();
  await page.getByRole('button',{name:'Nouvel examen AMI',exact:true}).click();const form=page.locator('.v82-exam-form');await form.waitFor({timeout:5000});assert.ok(await form.locator('select').count()>=3,'Formulaire incomplet : '+await page.locator('.notice').textContent());
  const selectByPrefix=label=>form.locator('label').filter({hasText:new RegExp('^'+label)}).locator('select');
  await selectByPrefix('Conducteur').selectOption(cid);await selectByPrefix('Chien').selectOption(did);await form.getByText('000000000000001',{exact:true}).waitFor();
  const tariff=form.locator('label').filter({hasText:'Tarif par binôme (€)'}).locator('input');assert.equal(await tariff.inputValue(),'60');assert.equal(await tariff.evaluate(e=>e.readOnly),false);
  await selectByPrefix('Niveau AMI').selectOption('MT5');assert.equal(await tariff.inputValue(),'100');assert.equal(await selectByPrefix('Niveau AMI').locator('option').count(),5);await tariff.fill('112.50');await selectByPrefix('Chien').selectOption(did);assert.equal(await tariff.inputValue(),'112.50');
  assert.equal(await form.locator('label').filter({hasText:/Numéro de certificat|Expiration/}).count(),0);await form.getByRole('button',{name:'Enregistrer le dossier AMI',exact:true}).click();
  await page.waitForFunction(()=>writes.length===1,undefined,{timeout:5000}).catch(async e=>{throw Error('Enregistrement fictif non confirmé : '+await page.locator('.notice').textContent()+' / '+e.message);});
  assert.equal(await page.evaluate(()=>writes[0]?.d.exam_fee),112.5);assert.equal(await page.evaluate(()=>Object.hasOwn(writes[0].d,'certificate_number')),false);assert.equal(await page.evaluate(()=>Object.hasOwn(writes[0].d,'expiry_date')),false);
  await form.getByRole('button',{name:'Fermer',exact:true}).click();await page.getByText('Dossier de transmission AFC — 3 PDF',{exact:true}).click();
  const grid=page.getByLabel('Grille officielle AMI remplie (PDF)',{exact:true}),proof=page.getByLabel('Carte ou justificatif d’adhésion AFC (PDF)',{exact:true});
  const zipButton=page.getByRole('button',{name:'Télécharger le dossier complet (ZIP)',exact:true});await zipButton.click();await page.waitForFunction(()=>document.querySelector('.notice').textContent.includes('choisir un PDF valide'));
  await grid.setInputFiles({name:'grille.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nFAUSSE GRILLE\n%%EOF')});await proof.setInputFiles({name:'preuve.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nFAUX JUSTIFICATIF\n%%EOF')});
  await page.getByText(/2\/2 PDF originaux sélectionnés/).waitFor();
  const [zip]=await Promise.all([page.waitForEvent('download'),zipButton.click()]);assert.equal(zip.suggestedFilename(),'Dossier-AFC-MT3-2026-01-03.zip');const zipBytes=fs.readFileSync(await zip.path());assert.equal(zipBytes.readUInt32LE(0),0x04034b50);assert.equal(zipBytes.readUInt16LE(zipBytes.length-12),3);
  await page.getByText(/Dossier complet téléchargé : 3 PDF/).waitFor();assert.equal(await page.evaluate(()=>writes.length),1);assert.deepEqual(errors,[]);
  // Responsive: the new UI stays within the viewport.
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await page.close();
 }
 console.log('PASS : parcours AMI, tarification, champs, puce et ZIP sur ordinateur et mobile (données fictives, aucune transmission).');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
