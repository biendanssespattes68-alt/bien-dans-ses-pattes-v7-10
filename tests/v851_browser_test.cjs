const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(5000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://127.0.0.1/fixture',route=>route.fulfill({contentType:'text/html',body:'<main></main>'}));await page.goto('http://127.0.0.1/fixture');
 await page.addStyleTag({content:fs.readFileSync(path.resolve(__dirname,'../progression-v851.css'),'utf8')+'\nmain{max-width:100%;}button,input,select{font:inherit;max-width:100%}label{display:block}'});
 await page.addScriptTag({content:`
 function el(tag,txt,parent){const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(parent)parent.append(n);return n}
 function field(parent,label,value='',type='text'){const l=el('label',label,parent),i=el('input',null,l);i.type=type;i.value=value;return i}
 function select(parent,label,items){const l=el('label',label,parent),s=el('select',null,l);for(const [v,t] of items){const o=el('option',t,s);o.value=v}return s}
 function button(parent,label,fn){const b=el('button',label,parent);b.onclick=fn;return b}
 const v742Date=t=>t;function v743Line(parent,label,text){el('p',label+': '+text,parent)}
 `});
 await page.addScriptTag({content:fs.readFileSync(path.resolve(__dirname,'../progression-v82.js'),'utf8')});
 await page.evaluate(()=>{const year=Number(v82ParisToday().slice(0,4));const rows=[
 {id:'a',dog_id:'d1',training_date:(year-1)+'-12-30',distance_meters:1200,duration_seconds:1000,next_objectives:'Exercice fictif A',private_notes:'NE PAS MONTRER'},
 {id:'b',dog_id:'d1',training_date:(year-1)+'-12-18',distance_meters:null,duration_seconds:0,instructor_feedback:'Retour fictif B'},
 {id:'c',dog_id:'d2',training_date:year+'-01-02',distance_meters:2300,duration_seconds:null,next_objectives:'Objectif autre chien'},
 ...Array.from({length:11},(_,i)=>({id:'i'+i,dog_id:'d1',training_date:(year-1)+'-11-'+String(i+1).padStart(2,'0'),next_objectives:'Objectif fictif '+i}))
 ];v82ProgressPanel(document.querySelector('main'),rows,[['d1','Chien 1'],['d2','Chien 2']]);});
 await page.getByText('Activité mensuelle enregistrée',{exact:true}).click();
 assert.equal(await page.locator('.v851-month').count(),3);
 await page.getByText('Objectifs et retours au fil des pistes',{exact:true}).click();
 await page.getByText('Sélectionne un seul binôme pour consulter son historique pédagogique.').waitFor();
 await page.getByLabel('Binôme / chien').selectOption('d1');
 await page.getByText('Objectifs et retours au fil des pistes',{exact:true}).click();
 assert.equal(await page.locator('.v851-timeline-item').count(),10);
 await page.getByRole('button',{name:'Afficher 3 autres retours'}).click();assert.equal(await page.locator('.v851-timeline-item').count(),13);
 assert.equal(await page.getByText('NE PAS MONTRER',{exact:true}).count(),0);
 assert.equal(await page.locator('.v851-timeline').getByText('Objectif autre chien').count(),0);
 const year=await page.evaluate(()=>Number(v82ParisToday().slice(0,4)));
 await page.getByLabel('Période rapide').selectOption(String(year-1));assert.equal(await page.getByLabel('Depuis',{exact:true}).inputValue(),(year-1)+'-01-01');
 await page.getByText('Activité mensuelle enregistrée',{exact:true}).click();
 assert.equal(await page.locator('.v851-month').count(),2);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
 await page.getByLabel('Depuis',{exact:true}).fill(year+'-01-01');assert.equal(await page.getByLabel('Période rapide').inputValue(),'custom');await page.getByText('Période invalide.',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log('PASS browser: multi-dog isolation, filters, year shortcut, timeline pagination, mobile, private notes omitted');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
