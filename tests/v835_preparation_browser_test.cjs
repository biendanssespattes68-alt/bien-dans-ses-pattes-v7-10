'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const sid=id(1),oid=id(2),a=id(3),b=id(4),c=id(5),dog=id(6),party=id(7),se=id(8),foreignDog=id(9),foreignSe=id(10);
const owner=fs.readFileSync(path.join(root,'dossier-v743.js'),'utf8').match(/const v743Owner='([^']+)'/)[1];
const clients=[{id:a,space_id:sid,firstname:'Élodie',lastname:'Test',active:true},{id:b,space_id:sid,firstname:'Marc',lastname:'Test',active:true},{id:c,space_id:oid,firstname:'AUTRE STRUCTURE',active:true}];
const dogs=[{id:dog,client_id:a,name:'Théa',breed:'Berger',active:true},{id:foreignDog,client_id:c,name:'CHIEN INTERDIT',active:true}];
const next=new Date(Date.now()+36*3600000).toISOString(),end=new Date(Date.now()+39*3600000).toISOString();
const sessions=[{id:se,space_id:sid,title:'Séance à préparer (4/4)',activity:'mantrailing',capacity:4,status:'planned',start_at:next,end_at:end,source:'manual',calendar_sync_status:'review_required',calendar_sync_error:'4 places réservées pour 1 conducteur (simulation)'},{id:foreignSe,space_id:oid,title:'SÉANCE INTERDITE',activity:'mantrailing',capacity:4,status:'planned',start_at:next,end_at:end}];
const participants=[{id:party,space_id:sid,client_id:b,session_id:se,dog_id:null,package_id:null,gift_voucher_id:null,status:'confirmed',session_deducted:false},{id:id(11),space_id:oid,client_id:c,session_id:foreignSe,dog_id:null,status:'confirmed'}];
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css'};const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),target=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));if(!target.startsWith(root+path.sep)||!fs.existsSync(target)||!fs.statSync(target).isFile()){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fs.readFileSync(target));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],writes=[],queries=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin===origin)return route.continue();const table=u.pathname.split('/').pop(),q=u.searchParams,method=route.request().method();let value;
  if(u.pathname==='/auth/v1/token')value={access_token:'fictitious',refresh_token:'fictitious',expires_in:3600,user:{id:owner}};
  else if(table==='space_memberships')value=[{space_id:sid,role:'admin'},{space_id:oid,role:'admin'}];
  else if(table==='spaces')value=[{id:sid,slug:'bdsp',name:'Bien dans ses pattes'},{id:oid,slug:'ucrpd',name:'UCRPD Grand Est'}];
  else if(table==='get_dashboard_stats')value={active_clients:2,active_dogs:1,upcoming_sessions:1};
  else if(['clients','dogs','sessions','session_participants'].includes(table)){
   if(method!=='GET')writes.push(table);
   queries.push({table,space:q.get('space_id'),client:q.get('client_id'),pid:q.get('id'),session:q.get('session_id')});
   // Deliberately return mixed rows to test defensive filtering.
   value=({clients,dogs,sessions,session_participants:participants})[table];
   if(q.get('id')?.startsWith('eq.'))value=value.filter(x=>x.id===q.get('id').slice(3));
  }else if(['packages','payments','services','certifications','stage_participants_v829','stage_documents_v829','documents','notifications','media_files','gift_vouchers','training_records','training_feedback','attendance_reviews_v810','afc_memberships_v814'].includes(table))value=[];
  else if(u.pathname.includes('/rpc/'))value=[];
  else return route.fulfill({status:200,contentType:u.pathname.endsWith('.css')?'text/css':'application/javascript',body:''});
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(value),headers:{'access-control-allow-origin':'*'}});
 });
 await page.goto(origin);await page.locator('input[type=email]').fill('fiction@example.invalid');await page.locator('input[type=password]').fill('fiction');await page.getByRole('button',{name:'Se connecter'}).click();
 const prep=page.locator('.v835-preparation');await prep.getByText('Marc Test',{exact:true}).waitFor();await prep.getByText('Chien non associé',{exact:true}).waitFor();await prep.getByText('4 places réservées pour 1 conducteur (simulation)',{exact:true}).waitFor();await prep.getByText('1 inscription(s) interne(s)',{exact:true}).waitFor();assert.equal(await prep.getByText('SÉANCE INTERDITE',{exact:true}).count(),0);
 await prep.getByRole('button',{name:'Ouvrir la fiche de Marc Test'}).click();await page.locator('.v743-dossier-header').getByRole('heading',{name:'Marc Test',exact:true}).waitFor();await page.getByText('Fiche complète chargée',{exact:false}).waitFor();await page.getByRole('button',{name:'Retour au tableau de bord',exact:false}).click();await prep.getByText('Marc Test',{exact:true}).waitFor();
 await page.locator('#mobile-nav').getByRole('button',{name:'Binômes'}).click();const search=page.getByLabel('Rechercher un binôme');await page.getByText('Chiens : Théa · Berger',{exact:true}).waitFor();await search.fill('elodie thea');assert.equal(await page.locator('#content .card').filter({hasText:'Marc Test'}).count(),0);assert.equal(await page.getByText('CHIEN INTERDIT',{exact:false}).count(),0);await page.locator('#content .card').filter({hasText:'Élodie Test'}).getByRole('button',{name:'Consulter la fiche complète'}).click();await page.locator('.v743-dossier-header').getByRole('heading',{name:'Élodie Test'}).waitFor();await page.getByText('Fiche complète chargée',{exact:false}).waitFor();await page.getByRole('button',{name:'Retour à la liste',exact:false}).click();await search.waitFor();assert.equal(await search.inputValue(),'elodie thea');await page.getByText('Chiens : Théa · Berger',{exact:true}).waitFor();
 await search.fill('');await page.locator('#content select').first().selectOption('missing');assert.equal(await page.locator('#content .card').filter({hasText:'Marc Test'}).count(),1);assert.equal(await page.locator('#content .card').filter({hasText:'Élodie Test'}).count(),0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.setViewportSize({width:1280,height:850});await page.locator('#space').selectOption('ucrpd');await page.locator('#nav').getByRole('button',{name:'Adhérents et chiens'}).click();await page.getByText('Chiens : CHIEN INTERDIT',{exact:true}).waitFor();assert.equal(await search.inputValue(),'');assert.equal(await page.getByText('Élodie Test',{exact:true}).count(),0);assert.equal(await prep.count(),0);assert.equal(writes.length,0);assert.deepEqual(errors,[]);
 assert.ok(queries.some(x=>x.table==='dogs'&&x.client?.includes(a)&&x.client?.includes(b)&&!x.client?.includes(c)));assert.ok(queries.some(x=>x.table==='sessions'&&x.space==='eq.'+sid));
 console.log('PASS : préparation future, accès au dossier exact, retour et recherche par chien, filtre incomplet, structure distincte, aucun changement de donnée, mobile et ordinateur.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
