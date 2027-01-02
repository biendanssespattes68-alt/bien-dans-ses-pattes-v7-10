// End-to-end Chromium test with fictitious API, PDF and GPX only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),space=id(1),other=id(2),owner='fd861b25-c47e-444a-adc3-4785d6c41d0b';
const time='2026-12-30T12:00:00Z',courseDoc={id:id(3),space_id:space,course:'instructeur',doc_key:'course_instructeur_'+id(3).replaceAll('-',''),title:'Support fictif',source_url:'https://www.canva.com/d/fixture',created_at:time,updated_at:time};
const db={docs:[courseDoc],trails:[],inbox:[],versions:[],chunks:[]},uploads=new Map(),writes=[],errors=[];
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f));});
const gpx=Buffer.from('<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1"><trk><trkseg><trkpt lat="47.6" lon="7.1"><time>2026-12-30T10:00:00Z</time></trkpt><trkpt lat="47.601" lon="7.101"><time>2026-12-30T10:02:00Z</time></trkpt></trkseg></trk></gpx>');
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,ownerMode=true,failInbox=false;try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:850},acceptDownloads:true});page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 const routeApi=async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname,m=req.method(),table=p.split('/').at(-1);if(u.origin===origin)return route.continue();
  let result=[];const payload=()=>req.postDataJSON();
  if(p==='/auth/v1/token')result={access_token:'fixture',refresh_token:'fixture',expires_in:3600,user:{id:ownerMode?owner:id(99)}};
  else if(p==='/auth/v1/logout')result={};
  else if(p==='/rest/v1/space_memberships')result=[{space_id:space,role:'admin'},{space_id:other,role:'admin'}];
  else if(p==='/rest/v1/spaces')result=[{id:space,slug:'bdsp',name:'Bien dans ses pattes'},{id:other,slug:'ucrpd',name:'UCRPD Grand Est'}];
  else if(p.endsWith('/get_dashboard_stats'))result={active_clients:0,active_dogs:0,active_packages:0,remaining_sessions:0,upcoming_sessions:0};
  else if(table==='gpx_inbox_v819'){
   const uid=ownerMode?owner:id(99); const scoped=()=>db.inbox.filter(r=>r.owner_user_id===uid&&u.searchParams.get('space_id')==='eq.'+r.space_id&&u.searchParams.get('owner_user_id')==='eq.'+uid&&(!u.searchParams.has('id')||u.searchParams.get('id')==='eq.'+r.id)&&(!u.searchParams.has('file_hash')||u.searchParams.get('file_hash')==='eq.'+r.file_hash));
   if(m==='POST'){if(failInbox)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Test sauvegarde indisponible'})});const d=payload();assert.ok(!('owner_user_id' in d));assert.equal(crypto.createHash('sha256').update(Buffer.from(d.content_base64,'base64')).digest('hex'),d.file_hash);const existing=db.inbox.find(r=>r.owner_user_id===uid&&r.space_id===d.space_id&&r.file_hash===d.file_hash);if(!existing){const row={...d,id:crypto.randomUUID(),owner_user_id:uid,received_at:time};db.inbox.push(row);result=[row];}}
   else if(m==='DELETE'){result=scoped().map(r=>({id:r.id}));db.inbox=db.inbox.filter(r=>!result.some(x=>x.id===r.id));}
   else result=scoped().map(r=>{const {content_base64,...meta}=r;return u.searchParams.get('select').includes('content_base64')?r:meta;});
  }
  else if(table==='training_documents_v815'){assert.ok(ownerMode);if(m==='POST'){const d=payload();writes.push({table,d});const doc={...d,id:id(4),doc_key:'course_'+d.course+'_'+id(4).replaceAll('-',''),created_at:time,updated_at:time};db.docs.push(doc);result=[doc];}else result=db.docs;}
  else if(table==='ami_reference_versions_v812'){if(m==='POST'){const d=payload();const r={...d,id:id(5),published:false,published_at:null};db.versions.push(r);result=[r];}else if(m==='PATCH'){db.versions[0].published=true;db.versions[0].published_at=time;result=[db.versions[0]];}else result=db.versions.filter(r=>r.published&&u.searchParams.get('doc_key')==='eq.'+r.doc_key);}
  else if(table==='ami_reference_chunks_v812'){if(m==='POST'){db.chunks.push(...payload());return route.fulfill({status:201,body:''});}else result=db.chunks.map(({ordinal,data})=>({ordinal,data}));}
  else if(table==='personal_training_records_v815'){assert.ok(ownerMode);if(m==='POST'){const d=payload();writes.push({table,d});assert.equal(d.space_id,space);assert.ok(!('participant_id'in d)&&!('client_id'in d));const r={...d,id:id(6),owner_user_id:owner,created_at:time,updated_at:time,gpx_runner_path:d.gpx_runner_path??null,gpx_dog_path:d.gpx_dog_path??null};db.trails.push(r);result=[r];}else result=db.trails;}
  else if(p.includes('/storage/v1/object/')){if(m==='POST'&&p.includes('/mantrailing-gpx/')){assert.match(p,new RegExp('/'+space+'/personal/[^/]+/dog[.]gpx$'));uploads.set(p,req.postDataBuffer());result={Key:'fixture'};}
   else if(m==='GET'&&p.includes('/authenticated/mantrailing-gpx/')){const b=uploads.get(p.replace('/authenticated/','/'));assert.ok(b);return route.fulfill({status:200,contentType:'application/gpx+xml',body:b});}else return route.fulfill({status:404,body:''});}
  else if(m!=='GET'&&p.startsWith('/rest/v1/')&&!p.includes('/rpc/'))throw Error('Unexpected write: '+p);
  else if(!p.startsWith('/rest/')&&!p.startsWith('/auth/'))return route.fulfill({status:200,contentType:p.endsWith('.css')?'text/css':'application/javascript',body:''});
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result),headers:{'access-control-allow-origin':'*'}});
 };
 await page.route('**/*',routeApi);
 await page.goto(origin);await page.locator('input[type=email]').fill('fixture@example.invalid');await page.locator('input[type=password]').fill('fixture');await page.getByRole('button',{name:'Se connecter'}).click();
 const nav=page.locator('#nav'),content=page.locator('#content');
 await nav.getByRole('button',{name:'Mes formations',exact:true}).click();
 await content.getByText('Support fictif',{exact:true}).waitFor();assert.equal(await content.locator('.v815-course').count(),4);
 assert.equal(await content.getByRole('link',{name:'Ouvrir la source Canva'}).count(),1);
 const ami=content.locator('.v815-course').filter({has:page.getByRole('heading',{name:'Formation instructeur certifiant — AMI',exact:true})});
 assert.equal(await ami.getByRole('heading',{name:'Formation instructeur certifiant AMI',exact:true}).count(),1);
 assert.equal(await content.getByRole('heading',{name:'Formation instructeur mantrailing ludique — BDSP',exact:true}).count(),1);
 const traceur=content.locator('.v815-course').filter({has:page.getByRole('heading',{name:'Formation traceur mantrailing',exact:true})});
 await traceur.getByText('Ajouter un document',{exact:true}).click();await traceur.getByLabel('Titre du document').fill('Guide fictif');const pdf=Buffer.from('%PDF-1.4\n%%EOF');await traceur.locator('input[type=file]').setInputFiles({name:'guide-fictif.pdf',mimeType:'application/pdf',buffer:pdf});await traceur.getByRole('button',{name:'Enregistrer le document'}).click();
 await content.getByText('Guide fictif',{exact:true}).waitFor();await traceur.getByText('PDF disponible',{exact:true}).waitFor();
 const [cover]=await Promise.all([page.waitForEvent('popup'),traceur.getByRole('button',{name:'Page de garde BDSP',exact:true}).click()]);
 await cover.getByRole('heading',{name:'Guide fictif',exact:true}).waitFor();await cover.waitForFunction(()=>document.querySelector('img')?.naturalWidth>0);
 assert.equal(await cover.getByRole('img',{name:'Logo Bien dans ses pattes'}).count(),1);
 assert.equal(await cover.getByRole('button',{name:'Imprimer / enregistrer en PDF'}).isEnabled(),true);
 assert.match(await cover.locator('main').innerText(),/PDF original reste inchangé/);await cover.close();
 const [download]=await Promise.all([page.waitForEvent('download'),traceur.getByRole('button',{name:'Télécharger',exact:true}).click()]);assert.equal(download.suggestedFilename(),'guide-fictif.pdf');assert.equal(db.versions[0].sha256,crypto.createHash('sha256').update(pdf).digest('hex'));
 // Prepare the teaching PDF with a real, byte-verified in-memory download.
 const pocket=content.locator('#v846-pocket');
 await content.getByLabel('Rechercher un support pédagogique').fill('Guide fictif');
 assert.equal(await traceur.isVisible(),true);assert.equal(await ami.isVisible(),false);
 await content.getByLabel('Rechercher un support pédagogique').fill('');
 await content.getByRole('button',{name:'Préparer les PDF instructeur et traceur',exact:true}).click();
 await pocket.getByText('Guide fictif',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>v846Files.size),1);
 await page.setViewportSize({width:390,height:844});assert.ok(await pocket.evaluate(x=>x.scrollWidth<=x.clientWidth+2));
 await page.setViewportSize({width:1280,height:850});
 await page.context().setOffline(true);
 await pocket.getByLabel('Rechercher dans la pochette').fill('absent');assert.equal(await pocket.getByText('Guide fictif',{exact:true}).isVisible(),false);
 await pocket.getByLabel('Rechercher dans la pochette').fill('guide');assert.equal(await pocket.getByText('Guide fictif',{exact:true}).isVisible(),true);
 const [cachedCatalog]=await Promise.all([page.waitForEvent('download'),traceur.getByRole('button',{name:'Télécharger',exact:true}).click()]);assert.ok(fs.readFileSync(await cachedCatalog.path()).equals(pdf));
 const [offlinePdf]=await Promise.all([page.waitForEvent('download'),pocket.getByRole('button',{name:'Télécharger ce PDF',exact:true}).click()]);assert.equal(offlinePdf.suggestedFilename(),'guide-fictif.pdf');assert.ok(fs.readFileSync(await offlinePdf.path()).equals(pdf));
 const [offlineZip]=await Promise.all([page.waitForEvent('download'),pocket.getByRole('button',{name:'Télécharger la pochette ZIP'}).click()]);assert.match(offlineZip.suggestedFilename(),/^Pochette-terrain-BDSP-\d{4}-\d{2}-\d{2}\.zip$/);const zipBytes=fs.readFileSync(await offlineZip.path());assert.equal(zipBytes.readUInt32LE(0),0x04034b50);assert.ok(zipBytes.includes(pdf));
 await page.context().setOffline(false);
 await nav.getByRole('button',{name:'Mode terrain',exact:true}).click();await content.locator('#v846-pocket summary').click();await content.locator('#v846-pocket').getByText('Guide fictif',{exact:true}).waitFor();assert.equal(await content.locator('#v846-pocket').getByRole('button',{name:'Accéder à Mes formations'}).isVisible(),true);
 await page.context().setOffline(true);
 const [offlineCover]=await Promise.all([page.waitForEvent('popup'),content.locator('#v846-pocket').getByRole('button',{name:'Page de garde BDSP',exact:true}).click()]);
 await offlineCover.waitForFunction(()=>document.querySelector('img')?.naturalWidth>0);assert.equal(await offlineCover.getByRole('heading',{name:'Guide fictif',exact:true}).count(),1);await offlineCover.close();
 const [fieldPdf]=await Promise.all([page.waitForEvent('download'),content.locator('#v846-pocket').getByRole('button',{name:'Télécharger ce PDF',exact:true}).click()]);assert.ok(fs.readFileSync(await fieldPdf.path()).equals(pdf));await page.context().setOffline(false);
 await nav.getByRole('button',{name:'Mes formations',exact:true}).click();await traceur.getByText('PDF disponible',{exact:true}).waitFor();await traceur.getByRole('button',{name:'Ajouter à la pochette terrain',exact:true}).click();
 assert.equal(await page.evaluate(()=>v846Files.size),1);
 db.versions.push({id:id(18),space_id:space,doc_key:'formation',file_name:'AMI-fictif.pdf',size_bytes:pdf.length,sha256:crypto.createHash('sha256').update(pdf).digest('hex'),chunk_count:1,published:true,published_at:time,created_at:time});
 await content.getByRole('button',{name:'Actualiser les documents'}).click();
 await ami.getByText('AMI-fictif.pdf',{exact:true}).waitFor();
 assert.equal(await ami.getByText('PDF disponible',{exact:true}).count(),1);assert.equal(await ami.getByRole('button',{name:'Page de garde BDSP',exact:true}).count(),0);
 assert.equal(await traceur.getByText('AMI-fictif.pdf',{exact:true}).count(),0);

 // Simulate GPS file received by the Android/PWA share target.
 await page.evaluate(async xml=>{const cache=await caches.open('gpx-inbox-v1');await cache.put(new Request(location.origin+'/gpx-inbox/fixture'),new Response(xml,{headers:{'X-GPX-Name':'dog.gpx'}}));},gpx.toString());
 await nav.getByRole('button',{name:/Réception GPX/}).click();
 await content.getByText('1 fichier(s) reçu(s) sur cet appareil, pas encore sauvegardé(s) en ligne.').waitFor();
 failInbox=true;page.once('dialog',d=>d.accept());await content.getByRole('button',{name:'Synchroniser les GPX reçus'}).click();await page.locator('.notice').getByText(/Restés sur cet appareil/).waitFor();assert.equal(db.inbox.length,0);assert.equal(await page.evaluate(async()=> (await (await caches.open('gpx-inbox-v1')).keys()).length),1);failInbox=false;
 page.once('dialog',d=>d.accept());await content.getByRole('button',{name:'Synchroniser les GPX reçus'}).click();
 await content.getByText('dog.gpx',{exact:true}).waitFor();assert.equal(db.inbox.length,1);assert.equal(await page.evaluate(async()=> (await (await caches.open('gpx-inbox-v1')).keys()).length),0);
 // Duplicate via manual import, then a different browser context with no local cache.
 await content.locator('input[type=file]').setInputFiles({name:'dog.gpx',mimeType:'application/gpx+xml',buffer:gpx});await content.getByRole('button',{name:'Importer et sauvegarder en ligne'}).click();await content.getByText('dog.gpx',{exact:true}).waitFor();assert.equal(db.inbox.length,1);
 const second=await browser.newPage();await second.route('**/*',routeApi);await second.goto(origin);await second.locator('input[type=email]').fill('fixture@example.invalid');await second.locator('input[type=password]').fill('fixture');await second.getByRole('button',{name:'Se connecter'}).click();await second.locator('#nav').getByRole('button',{name:/Réception GPX/}).click();await second.locator('#content').getByText('dog.gpx',{exact:true}).waitFor();
 await second.locator('#space').selectOption('ucrpd');await second.locator('#nav').getByRole('button',{name:/Réception GPX/}).click();await second.locator('#content').getByText('Aucun fichier en attente dans cette structure.').waitFor();await second.locator('#logout').click();await second.locator('#space').selectOption('bdsp');await second.locator('input[type=email]').fill('fixture@example.invalid');await second.locator('input[type=password]').fill('fixture');await second.getByRole('button',{name:'Se connecter'}).click();await second.locator('#nav').getByRole('button',{name:/Réception GPX/}).click();await second.locator('#content').getByText('dog.gpx',{exact:true}).waitFor();await second.close();
 await content.getByRole('button',{name:'Mon propre binôme — Thalia ou Charlotte'}).click();
 await content.getByRole('heading',{name:'Nouvelle piste personnelle'}).waitFor();await content.getByLabel('Mon propre binôme').selectOption('Charlotte');await content.getByLabel('Lieu de la piste').fill('Lieu fictif');await content.getByLabel('Date',{exact:true}).fill('2026-12-30');
 await content.getByRole('button',{name:'Utiliser ce GPX'}).click();await content.getByRole('button',{name:'Appliquer les mesures du binôme'}).click();assert.ok(Number(await content.getByLabel('Distance (m)',{exact:true}).inputValue())>100);
 await content.getByRole('button',{name:'Enregistrer ma piste'}).click();await content.getByText('Stéphane · Charlotte',{exact:false}).first().waitFor();
 assert.equal(db.trails.length,1);assert.equal(db.inbox.length,0);assert.equal(db.trails[0].dog_name,'Charlotte');assert.equal(db.trails[0].duration_seconds,120);assert.equal(uploads.size,1);assert.ok([...uploads.values()][0].equals(gpx));
 assert.equal(await page.evaluate(async()=> (await (await caches.open('gpx-inbox-v1')).keys()).length),0);
 await content.getByRole('button',{name:'Modifier la piste'}).click();await content.getByText('GPX enregistrés chargés.',{exact:true}).waitFor();
 await content.getByRole('button',{name:'Annuler',exact:true}).click();
 const pop=page.waitForEvent('popup');await content.getByRole('button',{name:'Bilan PDF de la piste'}).click();const report=await pop;await report.getByText('Chien : Charlotte').waitFor();assert.ok((await report.locator('body').innerText()).includes('Localisation : Lieu fictif'));await report.close();
 await page.locator('#space').selectOption('ucrpd');assert.equal(await page.evaluate(()=>v846Files.size),0);assert.equal(await nav.getByRole('button',{name:'Mes formations',exact:true}).count(),0);assert.equal(await nav.getByRole('button',{name:'Mes pistes personnelles',exact:true}).count(),0);
 await page.locator('#logout').click();ownerMode=false;await page.locator('#space').selectOption('bdsp');await page.locator('input[type=email]').fill('other@example.invalid');await page.locator('input[type=password]').fill('fixture');await page.getByRole('button',{name:'Se connecter'}).click();await nav.getByRole('button',{name:'Tableau de bord'}).waitFor();
 assert.equal(await nav.getByRole('button',{name:'Mes formations',exact:true}).count(),0);assert.equal(await nav.getByRole('button',{name:'Mes pistes personnelles',exact:true}).count(),0);assert.deepEqual(errors,[]);
 console.log('PASS : catalogue 4 parcours, PDF original importé/téléchargé, partage GPX sauvegardé, échec sans perte, doublon ignoré, deuxième navigateur, reconnexion, affectation à Charlotte, historique, bilan, restriction propriétaire et structure, aucune écriture de présence ou forfait.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});

