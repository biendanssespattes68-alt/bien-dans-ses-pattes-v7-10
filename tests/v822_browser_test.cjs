'use strict';
// Browser fixture tests. No network calls to Supabase, no real invitations.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),space=id(1),other=id(2),owner='fd861b25-c47e-444a-adc3-4785d6c41d0b',nonOwner=id(3);
const mk=(n,prenom,consent=true,structure='BDSP')=>({id:id(n),statut:'pending',structure,prenom,nom:'Fictive',nom_chien:'Chien '+n,email:prenom.toLowerCase()+'@fixture.invalid',consentement_rgpd:consent,created_at:'2026-12-30T12:00:00Z'});
let rows=[mk(10,'Alice'),mk(11,'Bob'),mk(12,'Claire',false),mk(13,'David',true,'UCRPD')];
const match={client_id:id(20),person_id:id(21),firstname:'Bob',lastname:'Fictive',email:'bob@fixture.invalid',phone:'0000000000',structure:'bdsp',active:true};
const writes=[],errors=[],clients=new Map();let user=owner,failActivation=false;
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,u.pathname==='/'?'index.html':'.'+u.pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream'));res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const route=async r=>{const req=r.request(),u=new URL(req.url()),p=u.pathname,m=req.method(),table=p.split('/').at(-1),q=u.searchParams;if(u.origin===origin)return r.continue();
  const fulfill=(d,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(d),headers:{'access-control-allow-origin':'*'}});
  if(p==='/auth/v1/token')return fulfill({access_token:'fixture',refresh_token:'fixture',expires_in:3600,user:{id:user}});
  if(p==='/auth/v1/logout')return fulfill({});
  if(table==='space_memberships')return fulfill([{space_id:space,role:'admin'},{space_id:other,role:'admin'}]);
  if(table==='spaces')return fulfill([{id:space,slug:'bdsp',name:'BDSP'},{id:other,slug:'ucrpd',name:'UCRPD'}]);
  if(table==='inscription_requests'&&m==='GET'){assert.equal(user,owner);return fulfill(rows.filter(x=>q.get('structure')==='eq.'+x.structure&&x.statut==='pending'));}
  if(table==='find_inscription_matches'){assert.equal(user,owner);const d=req.postDataJSON();return fulfill(d.p_request_id===id(11)?[match,{...match,client_id:id(22),person_id:id(23),firstname:'Autre',active:false}]:[]);}
  if(table==='integrate_inscription'){
   assert.equal(user,owner);const d=req.postDataJSON(),i=rows.findIndex(x=>x.id===d.p_request_id);assert.ok(i>=0);const row=rows[i];assert.equal(row.consentement_rgpd,true);if(row.prenom==='Bob')assert.equal(d.p_existing_client_id,match.client_id);else assert.ok(!('p_existing_client_id'in d));rows.splice(i,1);const client_id=id(30+Number(row.id.slice(-2)));clients.set(client_id,row);writes.push({op:'integrate',name:row.prenom});return fulfill({status:'approved',client_id,person_id:id(80),structure:row.structure});
  }
  if(table==='prepare_client_account'){const d=req.postDataJSON(),row=clients.get(d.p_client_id);assert.ok(row);return fulfill({client_id:d.p_client_id,space_id:row.structure==='BDSP'?space:other,email:row.email,status:'invitation_required'});}
  if(p==='/functions/v1/activation-compte-eleve'){const d=req.postDataJSON();assert.ok(clients.has(d.client_id));if(d.mode==='preview')return fulfill({success:true,status:'invitation_required',retry_after_seconds:0});assert.equal(d.mode,'activate');writes.push({op:'invite',name:clients.get(d.client_id).prenom});if(failActivation)return fulfill({message:'Invitation indisponible'},503);return fulfill({success:true,status:'invitation_sent'});}
  if(table==='get_dashboard_stats')return fulfill({active_clients:1,active_dogs:1});
  if(p.startsWith('/rest/v1/rpc/'))return fulfill([]);
  if(p.startsWith('/rest/v1/')&&m==='GET')return fulfill([]);
  if(p.startsWith('/rest/v1/'))throw Error('Unexpected mutation '+p);
  return r.fulfill({status:200,body:'',contentType:p.endsWith('.css')?'text/css':'application/javascript'});
 };
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await ctx.route('**/*',route);const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 const login=async pg=>{await pg.goto(origin);await pg.locator('input[type=email]').fill('fiction@example.invalid');await pg.locator('input[type=password]').fill('fiction');await pg.getByRole('button',{name:'Se connecter'}).click();};
 await login(page);await page.locator('#mobile-nav').getByRole('button',{name:'GPX',exact:true}).waitFor();await page.locator('#mobile-nav').getByRole('button',{name:'GPX',exact:true}).click();
 await page.locator('#content').getByRole('heading',{name:'Réception GPX',exact:true}).waitFor();
 await page.locator('#mobile-nav').getByRole('button',{name:'Menu'}).click();
 assert.ok(await page.locator('#nav .v822-nav-heading').count()>=3);
 await page.locator('#nav').getByRole('button',{name:'Inscriptions en attente',exact:true}).click();
 const card=name=>page.locator('.v822-registration').filter({has:page.getByRole('heading',{name:name+' Fictive',exact:true})});
 await card('Alice').getByRole('button',{name:'Examiner la demande'}).click();
 await card('Alice').getByText('Aucune identité correspondante.',{exact:false}).waitFor();
 assert.equal(await card('Alice').locator('input[type=checkbox]').isChecked(),false);
 await card('Alice').locator('input[type=checkbox]').check();await card('Alice').getByRole('button',{name:'Créer et valider + accès élève',exact:true}).click();
 await page.locator('.notice').getByText(/Invitation envoyée/).waitFor();assert.deepEqual(writes,[{op:'integrate',name:'Alice'},{op:'invite',name:'Alice'}]);
 await card('Bob').getByRole('button',{name:'Examiner la demande'}).click();
 await card('Bob').getByText('Identités correspondantes :',{exact:false}).waitFor();
 assert.equal(await card('Bob').getByRole('button',{name:'Rattacher et valider',exact:true}).isEnabled(),false);
 assert.equal(await card('Bob').locator('input[type=radio]').nth(1).isDisabled(),true);
 await card('Bob').locator('input[type=radio]').first().check();await card('Bob').getByRole('button',{name:'Rattacher et valider',exact:true}).click();
 await card('Bob').waitFor({state:'detached'});await page.locator('.notice').getByText(/Accès élève à gérer dans Comptes élèves/).waitFor();assert.equal(writes.length,3);assert.equal(writes[2].name,'Bob');
 await card('Claire').getByRole('button',{name:'Examiner la demande'}).click();await card('Claire').getByText(/Consentement RGPD manquant/).waitFor();await card('Claire').getByRole('button',{name:'Créer et valider',exact:true}).waitFor();assert.equal(await card('Claire').getByRole('button',{name:'Créer et valider',exact:true}).isDisabled(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:1280,height:850});await page.locator('#space').selectOption('ucrpd');await page.locator('#nav').getByRole('button',{name:'Inscriptions en attente',exact:true}).click();
 await card('David').getByRole('button',{name:'Examiner la demande'}).click();await card('David').getByText('Aucune identité correspondante.',{exact:false}).waitFor();assert.equal(await card('Claire').count(),0);
 await card('David').locator('input[type=checkbox]').check();failActivation=true;await card('David').getByRole('button',{name:'Créer et valider + accès élève',exact:true}).click();
 await page.locator('.notice').getByText(/accès à vérifier/).waitFor();assert.equal(writes.filter(w=>w.name==='David'&&w.op==='integrate').length,1);assert.equal(await card('David').count(),0);
 await page.locator('#logout').click();user=nonOwner;await page.locator('#space').selectOption('bdsp');await login(page);await page.locator('#nav').getByRole('button',{name:'Tableau de bord'}).waitFor();assert.equal(await page.locator('#nav').getByRole('button',{name:'Inscriptions en attente'}).count(),0);assert.equal(await page.locator('#nav').getByRole('button',{name:'Comptes élèves'}).count(),0);const navQuery=page.locator('#v838-nav-query');if(await navQuery.count()){await navQuery.fill('comptes élèves');assert.equal(await page.locator('#nav button[data-module]:visible').count(),0);await navQuery.fill('');}
 assert.deepEqual(errors,[]);await ctx.close();console.log('PASS : accès GPX direct, navigation groupée PC/mobile, validation unique, correspondances, consentement, invitation facultative et échec partiel, séparation des structures et du propriétaire.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
