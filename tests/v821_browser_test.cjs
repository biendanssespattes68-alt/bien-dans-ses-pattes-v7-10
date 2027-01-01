'use strict';
// Chromium, simulated Supabase only; tests PC and phone-sized PWA UI.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),space=id(1),user=id(2),client=id(3),dog=id(4),participant=id(5),session=id(6),date='2026-12-30';
const database={inbox:[],records:[],objects:new Map()},failures=[],writes=[];
let valid=true,lostNext=false;
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,u.pathname==='/'?'index.html':'.'+u.pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'));res.end(fs.readFileSync(f));});
const xml=(a,b)=>'<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="47" lon="7"><time>'+date+'T'+a+'Z</time></trkpt><trkpt lat="47.001" lon="7.001"><time>'+date+'T'+b+'Z</time></trkpt></trkseg></trk></gpx>';
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const route=async r=>{
  const req=r.request(),u=new URL(req.url()),p=u.pathname,m=req.method(),table=p.split('/').at(-1),q=u.searchParams;
  if(u.origin===origin)return r.continue();
  const fulfill=(d,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(d),headers:{'access-control-allow-origin':'*'}});
  if(p==='/auth/v1/token'){valid=true;return fulfill({access_token:'fixture-access',refresh_token:'fixture-refresh',expires_in:3600,user:{id:user}});}
  if(p==='/auth/v1/user')return valid?fulfill({id:user}):fulfill({message:'Session invalid'},401);
  if(p==='/auth/v1/logout'){valid=false;return fulfill({});}
  if(p==='/rest/v1/space_memberships')return fulfill([{space_id:space,role:'admin'}]);
  if(p==='/rest/v1/spaces')return fulfill([{id:space,slug:'bdsp',name:'BDSP'}]);
  if(table==='clients')return fulfill([{id:client,firstname:'Élodie',lastname:'Fictive'}]);
  if(table==='dogs')return fulfill([{id:dog,client_id:client,name:'Luna'}]);
  if(table==='sessions')return fulfill([{id:session,title:'Séance fictive',start_at:date+'T09:00:00Z',end_at:date+'T12:00:00Z',location:'Fixture'}]);
  if(table==='session_participants')return fulfill([{id:participant,client_id:client,dog_id:dog,session_id:session,status:'present'}]);
  if(table==='gpx_inbox_v819'){
   const scope=()=>database.inbox.filter(x=>q.get('space_id')==='eq.'+x.space_id&&q.get('owner_user_id')==='eq.'+x.owner_user_id&&(!q.has('file_hash')||q.get('file_hash')==='eq.'+x.file_hash)&&(!q.has('id')||q.get('id')==='eq.'+x.id));
   if(m==='POST'){const d=req.postDataJSON();assert.equal(d.space_id,space);assert.equal(crypto.createHash('sha256').update(Buffer.from(d.content_base64,'base64')).digest('hex'),d.file_hash);if(!database.inbox.some(x=>x.file_hash===d.file_hash))database.inbox.push({...d,id:crypto.randomUUID(),owner_user_id:user,received_at:date+'T12:00:00Z'});return fulfill([]);}
   if(m==='DELETE'){const rows=scope();database.inbox=database.inbox.filter(x=>!rows.includes(x));return fulfill(rows.map(x=>({id:x.id})));}
   return fulfill(scope().map(x=>{if(q.get('select').includes('content_base64'))return x;const {content_base64,...rest}=x;return rest;}));
  }
  if(table==='training_records'){
   if(m==='POST'){const d=req.postDataJSON();assert.equal(d.participant_id,participant);writes.push(d);database.records.push(d);if(lostNext){lostNext=false;return fulfill({message:'Réponse perdue (test)'},503);}return fulfill([d]);}
   return fulfill(database.records.filter(x=>(!q.has('gpx_dog_path')||q.get('gpx_dog_path')==='eq.'+x.gpx_dog_path)&&(!q.has('id')||q.get('id')==='eq.'+x.id)&&(!q.has('participant_id')||q.get('participant_id')==='eq.'+x.participant_id||q.get('participant_id').startsWith('in.(')&&q.get('participant_id').slice(4,-1).split(',').includes(x.participant_id))));
  }
  if(p.includes('/storage/v1/object/')){const key=p.replace('/authenticated/','/');if(m==='POST'){database.objects.set(key,req.postDataBuffer());return fulfill({Key:key});}const b=database.objects.get(key);return b?r.fulfill({status:200,body:b}):fulfill({statusCode:'404',code:'NoSuchKey',message:'Object not found'},400);}
  if(p.endsWith('/get_dashboard_stats'))return fulfill({active_clients:1,active_dogs:1});
  if(p.startsWith('/rest/v1/rpc/'))return fulfill([]);
  if(p.startsWith('/rest/v1/')&&m==='GET')return fulfill([]);
  if(p.startsWith('/rest/v1/'))throw Error('Unexpected mutation: '+p);
  return r.fulfill({status:200,body:'',contentType:p.endsWith('.css')?'text/css':'application/javascript'});
 };
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await context.route('**/*',route);const page=await context.newPage();page.on('pageerror',e=>failures.push(e.message));page.setDefaultTimeout(15000);
 await page.goto(origin);await page.locator('input[type=email]').fill('fiction@example.invalid');await page.locator('input[type=password]').fill('fiction');await page.getByLabel(/Rester connecté/).check();await page.getByRole('button',{name:'Se connecter'}).click();await page.locator('#mobile-nav').getByRole('button',{name:'Menu'}).waitFor();await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('bdsp:v821:session:')));await page.locator('#mobile-nav').getByRole('button',{name:'Menu'}).click();
 await page.locator('#nav').getByRole('button',{name:/Réception GPX/}).click();await page.getByRole('button',{name:/Activer le partage automatique/}).waitFor();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:/Activer le partage automatique/}).click();await page.getByRole('button',{name:/Désactiver le partage automatique/}).waitFor();
 // Actual CacheStorage share staging, with both tracks delivered by the share target.
 await page.evaluate(async rows=>{const cache=await caches.open('gpx-inbox-v1');for(const [name,body] of rows)await cache.put(new Request(location.origin+'/gpx-inbox/'+encodeURIComponent(name)),new Response(body,{headers:{'X-GPX-Name':encodeURIComponent(name)}}));},[['_lodie_et_Luna_30_12_2026_11_00_runner.gpx',xml('10:00:00','10:02:00')],['_lodie_et_Luna_30_12_2026_11_03_dog.gpx',xml('10:03:00','10:05:00')]]);
 await page.goto(origin+'/?gpx=ok');await page.getByText('Aucun fichier en attente dans cette structure.',{exact:true}).waitFor();assert.equal(database.records.length,1);assert.equal(database.inbox.length,0);assert.equal(database.objects.size,2);
 assert.equal(await page.locator('input[type=password]').count(),0);
 await page.reload();await page.locator('#mobile-nav').getByRole('button',{name:'Menu'}).waitFor();
 const pc=await browser.newContext({viewport:{width:1280,height:800}});await pc.route('**/*',route);const desktop=await pc.newPage();await desktop.goto(origin);await desktop.locator('input[type=email]').fill('fiction@example.invalid');await desktop.locator('input[type=password]').fill('fiction');await desktop.getByRole('button',{name:'Se connecter'}).click();await desktop.locator('#nav').getByRole('button',{name:'Suivi pédagogique',exact:true}).click();await desktop.locator('#content .card strong').filter({hasText:/Élodie Fictive · Luna/}).first().waitFor();
 // Simulate the real Storage API's 400/NoSuchKey after a record has already been saved.
 const missingKey=[...database.objects.keys()].find(k=>k.endsWith('/runner.gpx'));
 assert.ok(missingKey);const originalRunner=database.objects.get(missingKey);const originalRecord=JSON.stringify(database.records[0]);
 database.objects.delete(missingKey);
 await desktop.getByRole('button',{name:'Modifier la piste',exact:true}).click();
 await desktop.getByText(/Traceur : original absent du stockage/).waitFor();
 await desktop.getByText('Binôme : GPX chargé.',{exact:true}).waitFor();
 assert.equal(await desktop.locator('canvas').isVisible(),true);assert.equal(database.objects.size,1);assert.equal(writes.length,1);
 await desktop.getByRole('button',{name:'Réessayer les GPX enregistrés'}).click();await desktop.getByText(/Traceur : original absent du stockage/).waitFor();
 assert.equal(database.objects.size,1);assert.equal(writes.length,1);await desktop.getByRole('button',{name:'Annuler',exact:true}).click();
 // Re-importing the original pair must restore the missing object, not create another record.
 await desktop.locator('#nav').getByRole('button',{name:/Réception GPX/}).click();
 await desktop.locator('.v824-drop').waitFor();
 const drop=await desktop.evaluateHandle(rows=>{const d=new DataTransfer();for(const [name,body] of rows)d.items.add(new File([body],name,{type:'application/gpx+xml'}));return d;},[['_lodie_et_Luna_30_12_2026_11_00_runner.gpx',xml('10:00:00','10:02:00')],['_lodie_et_Luna_30_12_2026_11_03_dog.gpx',xml('10:03:00','10:05:00')]]);
 await desktop.locator('.v824-drop').dispatchEvent('drop',{dataTransfer:drop});
 await desktop.getByText('2 fichier(s) sélectionné(s).',{exact:true}).waitFor();
 await desktop.getByRole('button',{name:'Importer et sauvegarder en ligne'}).click();
 await desktop.getByText('2 fichier(s) sauvegardé(s) en attente',{exact:true}).waitFor();
 desktop.once('dialog',d=>d.accept());await desktop.getByRole('button',{name:'Analyser et affecter les paires reconnues'}).click();
 await desktop.getByText('Aucun fichier en attente dans cette structure.',{exact:true}).waitFor();
 assert.equal(database.records.length,1);assert.equal(database.objects.size,2);assert.equal(writes.length,1);assert.equal(JSON.stringify(database.records[0]),originalRecord);assert.deepEqual(database.objects.get(missingKey),originalRunner);
 // A manual import must use the date carried by the GPX, not today's date.
 await desktop.getByRole('button',{name:'Créer une nouvelle fiche pédagogique'}).click();
 await desktop.getByRole('heading',{name:'Nouvelle piste'}).waitFor();
 await desktop.getByLabel('GPX binôme (rouge)').setInputFiles({name:'nouveau_dog.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(xml('11:03:00','11:05:00'))});
 await desktop.waitForFunction(()=>[...document.querySelectorAll('input[type=date]')].some(x=>x.value==='2026-12-30'));
 assert.equal(await desktop.getByLabel('Date',{exact:true}).inputValue(),'2026-12-30');
 await desktop.getByRole('button',{name:'Annuler',exact:true}).click();
 // Guided pair: the two originals are transferred to the form without a second selection.
 const pair2=[['Elodie_et_Luna_30_12_2026_12_00_runner.gpx',xml('10:30:00','10:32:00')],['Elodie_et_Luna_30_12_2026_12_03_dog.gpx',xml('10:33:00','10:35:00')]];
 async function guided(){
  await desktop.locator('#nav').getByRole('button',{name:/Réception GPX/}).click();
  await desktop.locator('input[type=file]').setInputFiles(pair2.map(([name,body])=>({name,mimeType:'application/gpx+xml',buffer:Buffer.from(body)})));
  await desktop.getByRole('button',{name:'Importer et sauvegarder en ligne'}).click();await desktop.getByRole('button',{name:'Préparer cette paire',exact:true}).click();
  await desktop.getByText('GPX sélectionnés chargés. Vérifie le binôme, les mesures et enregistre la fiche.',{exact:true}).waitFor();
  const chosen=desktop.locator('select').filter({has:desktop.locator('option[value="'+participant+'"]')});assert.equal(await chosen.inputValue(),participant);
  assert.equal(await desktop.getByLabel('Date',{exact:true}).inputValue(),date);
  assert.equal(await desktop.getByLabel('Distance (m)',{exact:true}).inputValue(),'135');
  assert.equal(await desktop.getByLabel('Durée (secondes)',{exact:true}).inputValue(),'120');
 }
 await guided();lostNext=true;await desktop.getByRole('button',{name:'Enregistrer la piste',exact:true}).click();await desktop.waitForFunction(()=>document.querySelector('.notice').textContent.includes('Piste enregistrée.'));
 assert.equal(database.records.length,2);assert.equal(database.inbox.length,1);assert.equal(writes.length,2);
 // Re-importing the exact same pair links the same record; no duplicate is created.
 await guided();await desktop.getByRole('button',{name:'Enregistrer la piste',exact:true}).click();await desktop.waitForFunction(()=>document.querySelector('.notice').textContent.includes('Piste enregistrée.'));assert.equal(database.records.length,2);assert.equal(writes.length,2);assert.equal(database.inbox.length,1);
 await page.locator('#mobile-nav').getByRole('button',{name:'Menu'}).click();await page.locator('#mobile-actions').getByRole('button',{name:'Déconnexion'}).click();await page.locator('input[type=password]').waitFor();assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('bdsp:v821:session:'))),false);
 assert.equal(writes.length,2);assert.deepEqual(failures,[]);await pc.close();await context.close();console.log('PASS : mobile share, persisted session, auto assignment, desktop pedagogical history, guided GPX, missing archive restoration, partial map, lost response recovery, repeated import, logout.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
