'use strict';
// Fictitious identities only. All network calls are intercepted.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),owner='fd861b25-c47e-444a-adc3-4785d6c41d0b';
const spaces=[{id:id(1),slug:'bdsp',name:'BDSP'},{id:id(2),slug:'ucrpd',name:'UCRPD Grand Est'}];
const profiles=[{id:id(3),person_id:id(4),source_client_id:id(5),first_name:'Camille',last_name:'Exemple',portrait_opt_out:false,portrait_back_only:false},{id:id(6),person_id:null,source_client_id:null,first_name:'Alex',last_name:null,portrait_opt_out:false,portrait_back_only:true}];
let affiliations=[{id:id(7),profile_id:id(3),space_id:id(1),section:'lead',roles:['Direction'],qualifications:['Qualification A','Qualification B','Qualification C'],display_order:0,active:true},{id:id(8),profile_id:id(6),space_id:id(1),section:'technical',roles:['Traceur'],qualifications:[],display_order:1,active:true},{id:id(9),profile_id:id(3),space_id:id(2),section:'lead',roles:['Présidence'],qualifications:[],display_order:0,active:true},{id:id(10),profile_id:id(6),space_id:id(2),section:'committee',roles:['Membre du comité'],qualifications:[],display_order:1,active:true}];
const fixturePortrait='/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAMAAwDAREAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAT/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCtYIoAAB//2Q==';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css'},server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,ownerMode=true,backConfirmed=true,invalidPhoto=false,photoOffline=false;const writes=[],errors=[],privateCalls=[];
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1280,height:850}});page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname,m=req.method(),table=p.split('/').at(-1);if(u.origin===origin)return route.continue();
  let result=[];const payload=()=>req.postDataJSON();
  if(p==='/auth/v1/token')result={access_token:'fixture',refresh_token:'fixture',expires_in:3600,user:{id:ownerMode?owner:id(99)}};
  else if(p==='/auth/v1/logout')result={};
  else if(p==='/rest/v1/space_memberships')result=spaces.map(s=>({space_id:s.id,role:'admin'}));
  else if(p==='/rest/v1/spaces')result=spaces;
  else if(p.endsWith('/get_dashboard_stats'))result={active_clients:0,active_dogs:0,active_packages:0,remaining_sessions:0,upcoming_sessions:0};
  else if(table==='clients'&&u.searchParams.get('id')==='eq.'+id(5))result=[{id:id(5),space_id:id(1),person_id:id(4),firstname:'Camille',lastname:'Exemple',active:true}];
  else if(table==='organization_profiles_v817'){
   privateCalls.push(table);assert.ok(ownerMode);
   if(m==='PATCH'){const r=profiles.find(r=>'eq.'+r.id===u.searchParams.get('id'));Object.assign(r,payload());writes.push({table,...payload()});result=[r];}else result=profiles;
  }else if(table==='organization_affiliations_v817'){
   privateCalls.push(table);assert.ok(ownerMode);
   if(m==='PATCH'){const r=affiliations.find(r=>'eq.'+r.id===u.searchParams.get('id')&&'eq.'+r.space_id===u.searchParams.get('space_id'));Object.assign(r,payload());writes.push({table,...payload()});result=[r];}else result=affiliations.filter(r=>'eq.'+r.space_id===u.searchParams.get('space_id'));
  }else if(table==='organization_portraits_v817'){
   privateCalls.push(table);assert.ok(ownerMode);
   const fields=u.searchParams.get('select').split(',');
   // Mimic PostgREST: omitted columns are NOT included in the response.
   assert.deepEqual(fields,['id','photo_base64','back_view_confirmed']);
   if(photoOffline)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Photo service unavailable'})});
   result=profiles.filter(x=>u.searchParams.get('id').includes(x.id)).map(x=>{
    const row={id:x.id,photo_base64:invalidPhoto&&x.id===id(3)?'invalid':fixturePortrait,back_view_confirmed:x.id===id(6)&&backConfirmed};
    return Object.fromEntries(fields.map(f=>[f,row[f]]));
   });
  }
  else if(m!=='GET'&&p.startsWith('/rest/v1/')&&!p.includes('/rpc/'))throw Error('Unexpected write: '+p);
  else if(!p.startsWith('/rest/')&&!p.startsWith('/auth/'))return route.fulfill({status:200,contentType:p.endsWith('.css')?'text/css':'application/javascript',body:''});
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result),headers:{'access-control-allow-origin':'*'}});
 });
 await page.goto(origin);await page.locator('input[type=email]').fill('fixture@example.invalid');await page.locator('input[type=password]').fill('fixture');await page.getByRole('button',{name:'Se connecter'}).click();
 const nav=page.locator('#nav'),content=page.locator('#content');await nav.getByRole('button',{name:'Organigramme',exact:true}).click();
 await content.getByRole('heading',{name:'Camille',exact:true}).waitFor();assert.equal(await content.locator('.v817-person').count(),2);await content.locator('.v817-avatar img').first().waitFor();assert.equal(await content.locator('.v817-avatar img').count(),2);assert.equal(await content.locator('.v817-quals strong').count(),3);assert.equal(await content.getByText('Camille Exemple',{exact:true}).count(),0);
 await content.locator('.v817-person').first().getByRole('button',{name:'Voir la fiche'}).click();await content.getByRole('heading',{name:'Camille Exemple'}).waitFor();assert.equal(await content.getByRole('button',{name:'Ouvrir le dossier élève'}).count(),1);await content.getByRole('button',{name:'Ouvrir le dossier élève'}).click();await content.getByRole('heading',{name:'Camille Exemple',exact:true}).waitFor();await content.getByRole('button',{name:'← Retour à l’organigramme'}).click();await content.locator('.v817-board').waitFor();
 await page.locator('#space').selectOption('ucrpd');await nav.getByRole('button',{name:'Organigramme',exact:true}).click();await content.getByText('Membre du comité',{exact:true}).waitFor();
 const member=content.locator('.v817-person').filter({has:page.getByRole('heading',{name:'Alex',exact:true})});
 await member.getByRole('button',{name:'Modifier'}).click();assert.equal(await content.getByLabel('Préférence de photo').inputValue(),'back');assert.equal(await content.locator('input[type=file]').isDisabled(),false);assert.equal(await content.getByLabel('Je confirme que cette photo montre la personne de dos, sans visage visible').isChecked(),false);await content.getByLabel('Fonctions (une par ligne)').fill('Membre du comité\nTrésorier');await content.getByRole('button',{name:'Enregistrer',exact:true}).click();await content.getByText('Trésorier',{exact:true}).waitFor();
 assert.equal(affiliations.find(x=>x.id===id(8)).roles[0],'Traceur');assert.equal(affiliations.find(x=>x.id===id(10)).roles[1],'Trésorier');assert.equal(writes.length,2);assert.equal(profiles[1].portrait_back_only,true);
 const popupPromise=page.waitForEvent('popup');await content.getByRole('button',{name:'Imprimer / PDF'}).click();const popup=await popupPromise;await popup.getByText('Trésorier',{exact:true}).waitFor();assert.equal(await popup.getByRole('button',{name:'Modifier'}).count(),0);await popup.close();
 // Unconfirmed restricted photo is never shown, but valid peers remain visible.
 backConfirmed=false;await nav.getByRole('button',{name:'Organigramme',exact:true}).click();await content.getByText('Certains portraits indisponibles',{exact:false}).waitFor();assert.equal(await content.locator('.v817-person').count(),2);assert.equal(await content.locator('.v817-avatar img').count(),1);assert.equal(await member.locator('.v817-avatar img').count(),0);
 // A corrupt portrait or a failing photo endpoint must not hide profiles.
 invalidPhoto=true;await nav.getByRole('button',{name:'Organigramme',exact:true}).click();await content.getByText('Certains portraits indisponibles',{exact:false}).waitFor();assert.equal(await content.locator('.v817-person').count(),2);assert.equal(await content.locator('.v817-avatar img').count(),0);
 photoOffline=true;await nav.getByRole('button',{name:'Organigramme',exact:true}).click();await content.getByText('Certains portraits indisponibles',{exact:false}).waitFor();assert.equal(await content.locator('.v817-person').count(),2);assert.equal(await content.locator('.v817-avatar img').count(),0);
 photoOffline=false;invalidPhoto=false;backConfirmed=true;await nav.getByRole('button',{name:'Organigramme',exact:true}).click();await content.locator('.v817-avatar img').first().waitFor();assert.equal(await content.locator('.v817-avatar img').count(),2);
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);
 await page.setViewportSize({width:1280,height:850});await page.locator('#logout').click();ownerMode=false;await page.locator('#space').selectOption('bdsp');await page.locator('input[type=email]').fill('other@example.invalid');await page.locator('input[type=password]').fill('fixture');await page.getByRole('button',{name:'Se connecter'}).click();await nav.getByRole('button',{name:'Organigramme',exact:true}).click();assert.equal(await content.locator('.v817-board').count(),0);assert.deepEqual(errors,[]);
 console.log('PASS : BDSP et UCRPD, prénom prioritaire, qualifications, fiche liée, édition isolée, PDF, mobile, accès non-propriétaire.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
