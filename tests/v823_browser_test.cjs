'use strict';
// Mock all external routes. Never send real GPX, SMS or writes to Supabase.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),space=id(1),other=id(2),alice=id(10),bob=id(11),a=id(20),b=id(21),expired=id(22),service=id(30),owner='fd861b25-c47e-444a-adc3-4785d6c41d0b',nonOwner=id(99);
const clients=[{id:alice,space_id:space,active:true,firstname:'Élodie',lastname:'Fictive',archived_at:null},{id:bob,space_id:space,active:true,firstname:'Bob',lastname:'Fictif',archived_at:null}];
const packages=[{id:a,space_id:space,client_id:alice,service_id:service,active:true,expiry_date:'2035-01-01',total_sessions:5,used_sessions:5,remaining_sessions:0,purchase_price:150,paid:true,purchase_date:'2026-12-01'},{id:b,space_id:space,client_id:bob,service_id:service,active:true,expiry_date:'2035-01-01',total_sessions:10,used_sessions:5,remaining_sessions:5,purchase_price:340,paid:true,purchase_date:'2026-12-01'}];
packages.push({...packages[1],id:expired,expiry_date:'2020-01-01'});
const writes=[],history=[],errors=[];let user=owner,simulateRace=false;
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,u.pathname==='/'?'index.html':'.'+u.pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'));res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await ctx.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await ctx.route('**/*',async r=>{const req=r.request(),u=new URL(req.url()),p=u.pathname,m=req.method(),table=p.split('/').at(-1),q=u.searchParams;if(u.origin===origin)return r.continue();
  const fulfill=d=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(d),headers:{'access-control-allow-origin':'*'}});
  const filter=rows=>rows.filter(x=>['id','space_id','client_id','active','expiry_date','service_id','total_sessions','used_sessions','remaining_sessions'].every(k=>!q.get(k)?.startsWith('eq.')||q.get(k)==='eq.'+x[k]));
  if(p==='/auth/v1/token')return fulfill({access_token:'fixture',refresh_token:'fixture',expires_in:3600,user:{id:user}});
  if(p==='/auth/v1/logout')return fulfill({});
  if(table==='space_memberships')return fulfill([{space_id:space,role:'admin'},{space_id:other,role:'admin'}]);
  if(table==='spaces')return fulfill([{id:space,slug:'bdsp',name:'BDSP'},{id:other,slug:'ucrpd',name:'UCRPD'}]);
  if(table==='get_dashboard_stats')return fulfill({active_clients:2,active_packages:2});
  if(table==='clients'&&m==='GET')return fulfill(filter(clients));
  if(table==='services')return fulfill([{id:service,space_id:space,name:'Pass Pisteur',price:180,session_count:5,active:true}]);
  if(table==='packages'){
   assert.equal(user,owner);
   if(m==='GET')return fulfill(filter(packages));
   assert.equal(m,'PATCH');assert.equal(q.get('space_id'),'eq.'+space);assert.equal(q.get('active'),'eq.true');
   const found=filter(packages);assert.equal(found.length,1);const row=found[0];assert.equal(q.get('client_id'),'eq.'+row.client_id);assert.equal(q.get('service_id'),'eq.'+row.service_id);
   assert.equal(q.get('total_sessions'),'eq.'+row.total_sessions);assert.equal(q.get('used_sessions'),'eq.'+row.used_sessions);assert.equal(q.get('remaining_sessions'),'eq.'+row.remaining_sessions);assert.equal(q.get('expiry_date'),'eq.'+row.expiry_date);
   const payload=req.postDataJSON();assert.deepEqual(payload,{total_sessions:row.total_sessions+1});writes.push({id:row.id,payload});
   if(simulateRace)return fulfill([]);
   history.push({package_id:row.id,action:'balance',recorded_at:'2026-12-30T12:05Z',before_total:row.total_sessions,after_total:row.total_sessions+1,before_remaining:row.remaining_sessions,after_remaining:row.remaining_sessions+1});
   row.total_sessions++;row.remaining_sessions++;return fulfill([row]);
  }
  if(table==='get_package_history_v742'){assert.equal(req.postDataJSON().p_space_id,space);return fulfill(history.filter(x=>x.package_id===req.postDataJSON().p_package_id));}
  if(p.startsWith('/rest/v1/rpc/'))return fulfill([]);
  if(p.startsWith('/rest/v1/')&&m==='GET')return fulfill([]);
  if(p.startsWith('/rest/v1/'))throw Error('Unexpected mutation '+p);
  return r.fulfill({status:200,body:'',contentType:p.endsWith('.css')?'text/css':'application/javascript'});
 });
 const login=async()=>{await page.goto(origin);await page.locator('input[type=email]').fill('fiction@example.invalid');await page.locator('input[type=password]').fill('fiction');await page.getByRole('button',{name:'Se connecter'}).click();};
 const openPackages=async()=>{await page.locator('#mobile-nav').getByRole('button',{name:'Menu'}).click();await page.locator('#nav').getByRole('button',{name:'Forfaits et paiements',exact:true}).click();};
 const card=name=>page.locator('.package-card').filter({hasText:name});
 await login();await page.locator('#mobile-nav').getByRole('button',{name:'Menu'}).waitFor();await openPackages();
 await page.getByLabel('Afficher les forfaits').selectOption('done');
 const ac=card('Élodie Fictive');await ac.getByRole('button',{name:'Ajouter 1 séance',exact:true}).click();await ac.getByText('0 séance(s) restante(s)',{exact:true}).waitFor();assert.equal(writes.length,0);
 await ac.getByRole('button',{name:'Annuler',exact:true}).click();assert.equal(writes.length,0);assert.equal(await ac.getByRole('button',{name:'Confirmer le crédit de 1 séance'}).isVisible(),false);
 await ac.getByRole('button',{name:'Ajouter 1 séance',exact:true}).click();await ac.getByRole('button',{name:'Confirmer le crédit de 1 séance'}).click();
 await page.locator('.notice').getByText(/Une séance ajoutée à/).waitFor();assert.equal(writes.length,1);assert.equal(packages[0].remaining_sessions,1);assert.equal(packages[0].used_sessions,5);assert.equal(packages[0].purchase_price,150);
 await page.getByLabel('Rechercher dans les forfaits').fill('elodie');await ac.waitFor();assert.equal(await card('Bob Fictif').count(),0);
 await ac.getByText('Historique horodaté des mouvements').click();await ac.getByText('Crédit de séance · +1 séance(s)',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.getByLabel('Rechercher dans les forfaits').fill('');await page.getByLabel('Afficher les forfaits').selectOption('expired');assert.equal(await card('Bob Fictif').getByRole('button',{name:'Ajouter 1 séance',exact:true}).count(),0);
 // Desktop dossier, after a competing update response: no automatic retry.
 await page.setViewportSize({width:1280,height:850});await page.locator('#nav').getByRole('button',{name:'Élèves et chiens'}).click();await page.locator('#content .card').filter({hasText:'Élodie Fictive'}).getByRole('button',{name:'Consulter la fiche complète'}).click();
 await page.getByText('Fiche complète chargée',{exact:false}).waitFor();const dossier=page.locator('.v823-credit').filter({hasText:'Élodie Fictive'});await dossier.getByRole('button',{name:'Ajouter 1 séance',exact:true}).click();simulateRace=true;await dossier.getByRole('button',{name:'Confirmer le crédit de 1 séance'}).click();await dossier.getByText(/Crédit non confirmé/).waitFor();assert.equal(writes.length,2);assert.equal(packages[0].remaining_sessions,1);assert.equal(await dossier.getByRole('button',{name:'Confirmer le crédit de 1 séance'}).isDisabled(),true);
 await dossier.getByRole('button',{name:'Actualiser avant de réessayer'}).click();await page.getByText('Fiche complète chargée',{exact:false}).waitFor();assert.equal(writes.length,2);
 await page.locator('#space').selectOption('ucrpd');await page.locator('#nav').getByRole('button',{name:'Adhérents et chiens'}).waitFor();assert.equal(await page.locator('#nav').getByRole('button',{name:'Forfaits et paiements'}).count(),0);
 await page.locator('#logout').click();user=nonOwner;await page.locator('#space').selectOption('bdsp');await login();await page.locator('#nav').getByRole('button',{name:'Tableau de bord'}).waitFor();assert.equal(await page.locator('#nav').getByRole('button',{name:'Forfaits et paiements'}).count(),0);assert.deepEqual(errors,[]);
 console.log('PASS : forfait épuisé crédité une fois, annulation sans effet, recherche, historique horodaté, prix et usage inchangés, expiration, fiche 360 sur PC, concurrence sans nouvel essai et accès propriétaire.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
