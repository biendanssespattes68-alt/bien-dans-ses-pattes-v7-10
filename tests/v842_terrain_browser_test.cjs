'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const sid=id(1),client=id(2),dog=id(3),participant=id(4),se=id(5),other=id(6);
const owner=fs.readFileSync(path.join(root,'dossier-v743.js'),'utf8').match(/const v743Owner='([^']+)'/)[1];
const sessionRow={id:se,space_id:sid,title:'Terrain fictif',activity:'mantrailing',status:'planned',start_at:new Date(Date.now()-60000).toISOString(),end_at:new Date(Date.now()+3600000).toISOString(),capacity:4,source:'manual'};
const clients=[{id:client,space_id:sid,firstname:'Alice',lastname:'Fictive',active:true}];
const dogs=[{id:dog,client_id:client,name:'Luna',active:true}];
const parties=[{id:participant,space_id:sid,client_id:client,dog_id:dog,session_id:se,status:'present',package_id:null,gift_voucher_id:null,session_deducted:false}];
const tracks=[],writes=[],queries=[];let outcome='success',failRead=false;
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css'};const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),target=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile()){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fs.readFileSync(target));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin===origin)return route.continue();const table=u.pathname.split('/').pop(),q=u.searchParams,method=route.request().method();
  const fulfill=(x,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(x),headers:{'access-control-allow-origin':'*'}});
  if(u.pathname==='/auth/v1/token')return fulfill({access_token:'fictitious',refresh_token:'fictitious',expires_in:3600,user:{id:owner}});
  if(u.pathname==='/auth/v1/user')return fulfill({id:owner});
  if(u.pathname==='/auth/v1/logout')return fulfill({});
  if(table==='space_memberships')return fulfill([{space_id:sid,role:'admin'},{space_id:other,role:'admin'}]);
  if(table==='spaces')return fulfill([{id:sid,slug:'bdsp',name:'Bien dans ses pattes'},{id:other,slug:'ucrpd',name:'UCRPD Grand Est'}]);
  if(table==='get_dashboard_stats')return fulfill({active_clients:1,active_dogs:1,upcoming_sessions:1});
  if(['sessions','clients','dogs','session_participants','training_records','attendance_reviews_v810','packages','gift_vouchers'].includes(table)){
   queries.push({table,method});
   if(table==='sessions'&&failRead)return fulfill({message:'simulation indisponible'},503);
   if(table==='training_records'&&method==='POST'){
    const d=route.request().postDataJSON();assert.equal(d.participant_id,participant);writes.push(d);
    if(outcome==='notApplied')return fulfill({message:'échec simulé'},503);
    const row={...d,id:id(100+writes.length)};tracks.push(row);
    if(outcome==='lostReply')return fulfill({message:'réponse perdue simulée'},503);
    return fulfill([row]);
   }
   if(method!=='GET')throw Error('Mutation inattendue : '+table);
   let rows=({sessions:[sessionRow],clients,dogs,session_participants:parties,training_records:tracks,attendance_reviews_v810:[],packages:[],gift_vouchers:[]})[table];
   if(q.get('space_id'))rows=rows.filter(x=>x.space_id===q.get('space_id').slice(3));
   if(q.get('id')?.startsWith('eq.'))rows=rows.filter(x=>x.id===q.get('id').slice(3));
   return fulfill(rows);
  }
  if(u.pathname.startsWith('/rest/v1/'))return fulfill([]);
  return route.fulfill({status:200,contentType:u.pathname.endsWith('.css')?'text/css':'application/javascript',body:''});
 });
 await page.goto(origin);await page.locator('input[type=email]').fill('fiction@example.invalid');await page.locator('input[type=password]').fill('fiction');await page.getByRole('button',{name:'Se connecter'}).click();
 await page.locator('#nav').getByRole('button',{name:'Mode terrain',exact:true}).click();
 const form=page.locator('.v84-piste'),recovery=page.locator('.v842-recovery'),net=page.locator('#v842-network');
 await form.waitFor();await page.setViewportSize({width:390,height:844});await form.locator('summary').click();
 const distance=form.getByLabel('Distance (m)'),notes=form.getByLabel('Bilan partagé avec l’élève');
 await distance.fill('450');await notes.fill('Observation fictive');
 const setOnline=async online=>page.evaluate(online=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>online});window.dispatchEvent(new Event(online?'online':'offline'));},online);
 await setOnline(false);await net.getByText(/Hors connexion/).waitFor();
 const before=queries.length;await form.getByRole('button',{name:'Enregistrer la piste'}).click();await recovery.getByText(/La validation n’a pas été lancée/).waitFor();
 assert.equal(await distance.inputValue(),'450');assert.equal(await notes.inputValue(),'Observation fictive');assert.equal(await form.getByRole('button',{name:'Enregistrer la piste'}).isDisabled(),true);assert.equal(queries.length,before);assert.equal(writes.length,0);
 await setOnline(true);await net.getByText(/réseau semble revenu/).waitFor();await net.getByRole('button',{name:'Vérifier la connexion'}).click();await net.getByText(/Connexion au serveur rétablie/).waitFor();assert.equal(writes.length,0);
 await recovery.getByRole('button',{name:'Vérifier la séance sans renvoyer'}).click();await recovery.waitFor({state:'hidden'});assert.equal(await distance.inputValue(),'450');assert.equal(await notes.inputValue(),'Observation fictive');
 outcome='lostReply';await form.getByRole('button',{name:'Enregistrer la piste'}).click();await recovery.getByText(/Résultat de la validation non confirmé/).waitFor();assert.equal(writes.length,1);assert.equal(tracks.length,1);assert.equal(await notes.inputValue(),'Observation fictive');assert.equal(await form.getByRole('button',{name:'Enregistrer la piste'}).isDisabled(),true);
 failRead=true;await recovery.getByRole('button',{name:'Vérifier la séance sans renvoyer'}).click();await recovery.getByText(/Séance non actualisée/).waitFor();assert.equal(await notes.inputValue(),'Observation fictive');assert.equal(writes.length,1);
 failRead=false;await recovery.getByRole('button',{name:'Vérifier la séance sans renvoyer'}).click();await form.getByText(/Une piste de ce numéro est déjà enregistrée/).waitFor();assert.equal(writes.length,1);assert.equal(await form.getByRole('button',{name:'Enregistrer la piste'}).count(),0);
 await form.getByRole('button',{name:'Abandonner ce brouillon'}).click();await form.locator('button').filter({hasText:'Enregistrer la piste'}).waitFor({state:'attached'});assert.equal(await form.getByLabel('Numéro de piste').inputValue(),'2');assert.equal(await notes.inputValue(),'');
 await form.locator('summary').click();await distance.fill('620');await notes.fill('Second brouillon');
 outcome='notApplied';await form.getByRole('button',{name:'Enregistrer la piste'}).click();await recovery.getByText(/Résultat de la validation non confirmé/).waitFor();assert.equal(writes.length,2);assert.equal(tracks.length,1);
 await recovery.getByRole('button',{name:'Vérifier la séance sans renvoyer'}).click();await recovery.waitFor({state:'hidden'});assert.equal(await distance.inputValue(),'620');assert.equal(await notes.inputValue(),'Second brouillon');assert.equal(writes.length,2);
 outcome='success';await form.getByRole('button',{name:'Enregistrer la piste'}).click();await page.waitForFunction(()=>document.querySelector('.notice').textContent.includes('Piste enregistrée.'));assert.equal(writes.length,3);assert.equal(tracks.length,2);assert.equal(await notes.inputValue(),'');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.evaluate(()=>Object.values(localStorage).some(x=>x.includes('Observation fictive')||x.includes('Second brouillon'))),false);
 await page.setViewportSize({width:1280,height:850});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.locator('#space').selectOption('ucrpd');await page.waitForFunction(()=>document.body.dataset.structure==='ucrpd');assert.equal(await form.count(),0);assert.deepEqual(errors,[]);
 console.log('PASS : hors ligne sans requête, reprise manuelle, réponse perdue après écriture, lecture indisponible, blocage doublon, brouillon conservé, unique renvoi explicite, isolation et mobile/PC.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
