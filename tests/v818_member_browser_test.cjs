'use strict';
// Fictitious accounts and portraits only. Network is mocked.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const spaces=[{id:id(1),slug:'bdsp',name:'Bien dans ses pattes'},{id:id(2),slug:'ucrpd',name:'UCRPD Grand Est'}];
const chart={ [id(1)]:[{space_id:id(1),section:'student',first_name:'Camille',roles:['Élève'],qualifications:[],display_order:1,photo_base64:null}],
 [id(2)]:[{space_id:id(2),section:'committee',first_name:'Alex',roles:['Membre du comité'],qualifications:['Qualification fictive'],display_order:1,photo_base64:null}] };
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css'},server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser,dual=true,activated=false;const calls=[],errors=[];
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname;if(u.origin===origin)return route.continue();
  let result=[];
  if(p==='/auth/v1/token')result={access_token:'fixture',refresh_token:'fixture',expires_in:3600,user:{id:id(90)}};
  else if(p==='/auth/v1/logout')result={};
  else if(p.endsWith('/activate_my_approved_dual_v818')){activated=true;result=dual?1:0;calls.push('activate');}
  else if(p==='/rest/v1/space_memberships'){assert.ok(activated,'Association before loading scopes');result=(dual?spaces:spaces.slice(0,1)).map(s=>({space_id:s.id,role:'client'}));}
  else if(p==='/rest/v1/spaces')result=dual?spaces:spaces.slice(0,1);
  else if(p.endsWith('/get_my_client_profile'))result=(dual?spaces:spaces.slice(0,1)).map((s,i)=>({client_id:id(i+20),structure:s.name,firstname:'Élève',lastname:'Fictif'}));
  else if(p.endsWith('/get_member_chart_v818')){const scope=req.postDataJSON().p_space_id;assert.ok(dual||scope===spaces[0].id);calls.push(scope);result=chart[scope];}
  else if(p.includes('/organization_')||p.endsWith('/approve_org_dual_access_v818'))throw Error('Member tried owner-only endpoint');
  else if(!p.startsWith('/rest/')&&!p.startsWith('/auth/'))return route.fulfill({status:200,contentType:p.endsWith('.css')?'text/css':'application/javascript',body:''});
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result),headers:{'access-control-allow-origin':'*'}});
 });
 const login=async()=>{await page.locator('input[type=email]').fill('fixture@example.invalid');await page.locator('input[type=password]').fill('fixture');await page.getByRole('button',{name:'Se connecter'}).click();};
 const nav=page.locator('#nav'),content=page.locator('#content');
 await page.goto(origin);await login();
 await nav.getByRole('button',{name:'Organigramme',exact:true}).waitFor();assert.equal(await page.locator('#space option').count(),2);
 await nav.getByRole('button',{name:'Organigramme',exact:true}).click();
 await content.getByRole('heading',{name:'Camille',exact:true}).waitFor();
 assert.equal(await content.getByText('Consultation uniquement',{exact:false}).count(),1);
 assert.equal(await content.getByRole('button',{name:/modifier|ajouter|fiche|imprimer/i}).count(),0);
 assert.equal(await content.getByText('Alex',{exact:true}).count(),0);
 await page.locator('#space').selectOption('ucrpd');await nav.getByRole('button',{name:'Organigramme',exact:true}).click();
 await content.getByRole('heading',{name:'Alex',exact:true}).waitFor();
 assert.equal(await content.getByText('Camille',{exact:true}).count(),0);
 assert.equal(await content.getByRole('button',{name:/modifier|ajouter|fiche|imprimer/i}).count(),0);
 assert.equal(await nav.getByRole('button',{name:'Mes forfaits',exact:true}).count(),0);
 assert.deepEqual(calls,['activate',id(1),id(2)]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),true);
 await page.locator('#logout').click();dual=false;activated=false;await login();await nav.getByRole('button',{name:'Organigramme',exact:true}).waitFor();
 assert.equal(await page.locator('#space option').count(),1);
 assert.equal(await page.locator('#space').inputValue(),'bdsp');assert.deepEqual(errors,[]);
 console.log('PASS : compte double ou simple, organigrammes lecture seule, navigation mobile et données séparées.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
