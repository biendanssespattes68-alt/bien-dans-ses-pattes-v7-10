const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
try {
const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(5000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
const source=fs.readFileSync(path.resolve(__dirname,'../evaluations-v849.js'),'utf8'),css=fs.readFileSync(path.resolve(__dirname,'../evaluations-v849.css'),'utf8');
await page.route('http://127.0.0.1/fixture',route=>route.fulfill({contentType:'text/html',body:'<style>body{font-family:Arial;}button,input,select,textarea{font:inherit;padding:.45rem;} .card{padding:1rem;border:1px solid #ccc;}</style><main></main>'}));await page.goto('http://127.0.0.1/fixture');
await page.addStyleTag({content:css});
await page.addScriptTag({content:`
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),space={id:id(1),slug:'bdsp',role:'admin'},db={candidates:[],assessments:[]};let permitted=true,active=true;
const v815CanUse=s=>permitted&&s.slug==='bdsp'&&s.role==='admin',v743ValidId=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x),v743Id=x=>x;
function el(tag,txt,parent){const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(parent)parent.append(n);return n}
function field(parent,label,value='',type='text'){const l=el('label',label,parent),i=el('input',null,l);i.type=type;i.value=value;return i}
function select(parent,label,items){const l=el('label',label,parent),s=el('select',null,l);for(const [v,t] of items){const o=el('option',t,s);o.value=v}return s}
function button(parent,label,fn){const b=el('button',label,parent);b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){window.lastError=e.message}finally{b.disabled=false}};return b}
async function api(url,method,body){if(!active||!permitted)throw Error('interdit');const table=url.split('?')[0];if(method!=='POST'||body.space_id!==space.id)throw Error('bad test API request');const data={...body,created_at:new Date().toISOString()};db[table.endsWith('candidates_v849')?'candidates':'assessments'].push(data);return [data];}
async function v743Paged(table,scope){if(!active||!permitted||!scope.includes('space_id=eq.'+space.id))throw Error('bad test read');if(table.includes('candidates'))return db.candidates.slice();const id=scope.match(/candidate_id=eq\\.([^&]+)/)?.[1];return db.assessments.filter(row=>row.candidate_id===id).reverse();}
`});
await page.addScriptTag({content:source});await page.evaluate(()=>v849Mount(document.querySelector('main'),space,()=>active));
assert.equal(await page.evaluate(()=>v849MinDate('2026-12-31')),'2027-02-28');assert.equal(await page.evaluate(()=>v849MinDate('2027-01-31')),'2027-03-31');
await page.getByText('Évaluations et suivi des compétences BDSP',{exact:true}).click();
await page.getByLabel('Nom du candidat').fill('Candidat fictif');await page.getByLabel('Début du parcours').fill('2026-09-01');
await page.getByRole('button',{name:'Créer le dossier de formation'}).click();await page.getByRole('heading',{name:'Candidat fictif · Traceur'}).waitFor();
await page.getByText('Nouvelle observation',{exact:true}).click();assert.equal(await page.locator('[data-v849-grid] select').count(),10);
assert.equal(await page.locator('.v852-pilot').count(),0);
assert.equal(await page.locator('option[value=validated]').evaluate(o=>o.disabled),true);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
await page.getByLabel('Théorie',{exact:true}).selectOption('A');await page.getByLabel('Séances réalisées (0 à 10)').fill('10');
for(const s of await page.locator('[data-v849-grid] select').all())await s.selectOption('A');
await page.getByLabel('Décision interne').selectOption('validated');await page.getByLabel('Faits observés / preuves').fill('Observation fictive documentée.');
await page.locator('[data-v849-grid] select').nth(1).selectOption('NO');assert.equal(await page.getByLabel('Décision interne').inputValue(),'consolidation');assert.equal(await page.locator('option[value=validated]').evaluate(o=>o.disabled),true);
await page.locator('[data-v849-grid] select').nth(1).selectOption('A');await page.getByLabel('Décision interne').selectOption('validated');
page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Enregistrer l’observation'}).click();await page.getByText('Observation enregistrée.',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>db.assessments.length),1);
await page.getByText(/10\/10 acquis · Validé/).click();await page.getByText('Faits : Observation fictive documentée.').waitFor();
await page.getByText('Progression dans le temps',{exact:true}).click();
await page.getByText('Une deuxième observation est nécessaire pour comparer.',{exact:true}).waitFor();
await page.evaluate(()=>{const a=db.assessments[0];db.assessments.push({...a,id:id(50),ratings:['A','NO','A','A','A','NA','A','A','A','A'],decision:'consolidation'});});
await page.getByRole('button',{name:'Actualiser les dossiers'}).click();
await page.getByText('Progression dans le temps',{exact:true}).click();
await page.getByText(/Acquis observés : 10\/10 → 8\/10/).waitFor();
assert.equal(await page.locator('.v850-criterion').count(),10);
await page.getByLabel('Afficher',{exact:true}).selectOption('critical');
assert.equal(await page.locator('.v850-criterion').count(),3);
await page.getByLabel('Afficher',{exact:true}).selectOption('unobserved');
assert.equal(await page.locator('.v850-criterion').count(),1);
assert.ok((await page.locator('.v850-criterion').textContent()).includes('Non observé à la dernière date'));
await page.getByLabel('Afficher',{exact:true}).selectOption('recheck');
assert.equal(await page.locator('.v850-criterion').count(),1);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
assert.equal(await page.evaluate(()=>db.assessments.length),2);

await page.getByLabel('Parcours',{exact:true}).selectOption('instructeur');await page.getByLabel('Nom du candidat').fill('Instructeur fictif');await page.getByLabel('Début du parcours').fill(await page.evaluate(()=>v849Today()));await page.getByRole('button',{name:'Créer le dossier de formation'}).click();await page.getByRole('heading',{name:'Instructeur fictif · Instructeur'}).waitFor();
await page.getByText('Nouvelle observation',{exact:true}).click();assert.equal(await page.locator('[data-v849-grid] select').count(),19);
await page.getByText('Fiche guidée · épreuve intégrée instructeur (pilote)',{exact:true}).click();
await page.getByLabel('Étape pédagogique du pilote').selectOption('s1');
await page.getByLabel('Éléments factuels ou prévus',{exact:true}).fill('Observation pilote fictive');
await page.getByLabel('Étape pédagogique du pilote').selectOption('bilan');
assert.equal(await page.getByLabel('Étape pédagogique du pilote').inputValue(),'s1');
await page.getByLabel('Faits observés / preuves').fill('Note précédente');
await page.getByLabel('Adaptation et suite',{exact:true}).fill('Consolidation fictive');
await page.getByRole('button',{name:'Reporter dans la nouvelle observation'}).click();
assert.match(await page.getByLabel('Faits observés / preuves').inputValue(),/Note précédente[\s\S]*Observation pilote fictive/);
assert.match(await page.getByLabel('Remédiation et prochaine situation').inputValue(),/Consolidation fictive/);
assert.equal(await page.getByLabel('Éléments factuels ou prévus',{exact:true}).inputValue(),'');
assert.equal(await page.evaluate(()=>db.assessments.length),2);
assert.equal(await page.locator('option[value=validated]').evaluate(o=>o.disabled),true);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
await page.getByLabel('Parcours d’au moins deux mois terminé').check();await page.getByLabel('Théorie',{exact:true}).selectOption('A');for(const s of await page.locator('[data-v849-grid] select').all())await s.selectOption('A');assert.equal(await page.locator('option[value=validated]').evaluate(o=>o.disabled),true);
await page.evaluate(()=>{permitted=false;document.querySelector('main').replaceChildren();v849Mount(document.querySelector('main'),space,()=>true)});assert.equal(await page.locator('.v849-panel').count(),0);
assert.deepEqual(errors,[]);console.log('PASS browser: traceur, instructor, critical gate, date gate, history, mobile, owner visibility');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
