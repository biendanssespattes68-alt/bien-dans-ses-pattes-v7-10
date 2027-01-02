const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[],unexpected=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  if(route.request().url()==='http://127.0.0.1/fixture')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body data-structure="bdsp" data-theme="light"><header><div>Gestion cynotechnique</div><label>Structure <select><option>Bien dans ses pattes</option></select></label></header><aside id="nav"></aside><main><section id="content"></section></main></body></html>'});
  if(route.request().resourceType()==='image')return route.fulfill({status:200,body:''});
  unexpected.push(route.request().url());return route.abort();
 });
 await page.goto('http://127.0.0.1/fixture');
 for(const f of ['style.css','evaluations-v849.css','progression-v851.css'])await page.addStyleTag({content:read(f)});
 await page.addScriptTag({content:`
 const space={id:'00000000-0000-4000-8000-000000000001',slug:'bdsp',role:'admin'};
 const v815CanUse=s=>s.slug==='bdsp'&&s.role==='admin',v743ValidId=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x),v743Id=x=>x;
 function el(tag,txt,parent){const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(parent)parent.append(n);return n}
 function field(parent,label,value='',type='text'){const l=el('label',label,parent),i=el('input',null,l);i.type=type;i.value=value;return i}
 function select(parent,label,items){const l=el('label',label,parent),s=el('select',null,l);for(const [v,t] of items){const o=el('option',t,s);o.value=v}return s}
 function button(parent,label,fn){const b=el('button',label,parent);b.onclick=fn;return b}
 const v742Date=t=>t;function v743Line(parent,label,text){el('p',label+': '+text,parent)}
 `});
 for(const f of ['evaluations-v849.js','progression-v82.js'])await page.addScriptTag({content:read(f)});
 await page.evaluate(()=>{
  const content=document.querySelector('#content'),shell=el('div',null,content);shell.className='card v849-panel';
  const date=v849Today(),ratings=v849Criteria.instructeur.map((x,i)=>i%4?'A':'NO');
  const before={id:'a',observed_on:date,created_at:'2026-01-01T10:00:00Z',theory:'EC',ratings:v849Criteria.instructeur.map(()=> 'EC')};
  const after={...before,id:'b',created_at:'2026-01-02T10:00:00Z',theory:'A',ratings};
  v850Longitudinal(shell,{course:'instructeur'},[after,before],()=>true);shell.querySelector('details').open=true;
  const evidence=el('textarea',null,el('label','Faits observés / preuves',shell)),next=el('textarea',null,el('label','Remédiation et prochaine situation',shell));
  v852Pilot(shell,evidence,next,()=>true);shell.querySelector('.v852-pilot').open=true;
  const notes='Test fictif de mise en situation et de lecture des comportements. '.repeat(15);
  const rows=Array.from({length:15},(_,i)=>({id:String(i),dog_id:'d1',training_date:'2026-'+String(1+i%12).padStart(2,'0')+'-15',trail_number:i+1,distance_meters:i===2?null:5500+i*500,duration_seconds:i===2?null:3600+i*60,next_objectives:notes,instructor_feedback:'retour fictif',private_notes:'non affiché'}));
  v82ProgressPanel(content,rows,[['d1','Conducteur et chien fictifs avec un libellé de dossier particulièrement long']]);
  for(const d of content.querySelectorAll('.v851-history'))d.open=true;
 });
 const checks=await page.locator('.v850-criterion').count();assert.equal(checks,19);
 for(const width of [320,390,768,1280])for(const theme of ['light','dark'])for(const density of ['signature','terrain']){
  await page.setViewportSize({width,height:844});await page.evaluate(({theme,density})=>{document.body.dataset.theme=theme;document.body.dataset.v839Density=density;},{theme,density});
  const result=await page.evaluate(()=>{
   const root=document.querySelector('#content').getBoundingClientRect();
   const bad=[...document.querySelectorAll('#content input,#content select,#content textarea,#content button,#content .v850-criterion,#content .v851-month,#content .v851-timeline-item,#content .v852-pilot')].filter(e=>{
    const b=e.getBoundingClientRect();return b.width>0&&(b.left<root.left-1||b.right>root.right+1||b.right>innerWidth+1);
   }).map(e=>({label:e.getAttribute('aria-label')||e.className||e.textContent.slice(0,40),right:Math.round(e.getBoundingClientRect().right),boundary:Math.round(root.right)}));
   return {bad,viewport:innerWidth,contentRight:Math.round(root.right)};
  });
  assert.deepEqual(result.bad,[],JSON.stringify({width,theme,density,...result}));
  assert.equal(await page.locator('.v852-pilot button').evaluate(e=>e.getBoundingClientRect().height>=44),true);
 }
 assert.equal(await page.getByText('non affiché',{exact:true}).count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 console.log('PASS actual CSS: 16 combinations of width/theme/density; controls fit; touch target; no private notes or network data');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
