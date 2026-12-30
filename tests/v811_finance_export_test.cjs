'use strict';
// Fictitious ledger. Tests do not read production receipts or create files.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s={id:'BDSP',slug:'bdsp',role:'admin'},outside={id:'TCEC',slug:'tcec',role:'admin'};
const data={clients:[{id:'a',firstname:'Élodie',lastname:'Fictive'},{id:'b',firstname:'Test',lastname:'Dupont'}],packages:[{id:'pack',service_id:'srv'}],services:[{id:'srv',name:'Pass de test'}]};
const row=(id,over={})=>({id,space_id:s.id,client_id:'a',package_id:null,amount:20.55,payment_date:'2026-10-12',payment_method:'cash',status:'received',reference:'FAKE-'+id,created_at:'2026-12-30T03:00:00Z',...over});
const rows=[row('a'),row('b',{amount:100.10,package_id:'pack',payment_method:'transfer',payment_date:'2026-10-03'}),row('c',{amount:25,client_id:'b',status:'pending',payment_method:'cheque'}),row('d',{amount:50,status:'cancelled'}),row('e',{amount:70,status:'refunded',payment_method:'card'}),row('f',{amount:0.01,payment_date:'2026-11-01',reference:' =SUM(2+2)'}),row('foreign',{space_id:outside.id,amount:1000})];
const ctx=vm.createContext({s,outside,data,rows,console,Date,Map,Set,v81CanManage:x=>x.role==='admin',v88DateAndTime:()=> '30/12/2026 04:00'});
for(const f of ['finance-v87.js','finance-v811.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const run=x=>vm.runInContext(x,ctx),json=x=>JSON.parse(JSON.stringify(x));
assert.equal(run('v811Filtered(data,s,rows,{}).length'),6);
assert.equal(run('v811Filtered(data,s,rows,{search:"elodie"}).length'),5);
assert.equal(run('v811Filtered(data,s,rows,{search:"PASS",status:"received",kind:"package",mode:"transfer"})[0].id'),'b');
assert.equal(run('v811Filtered(data,s,rows,{search:"fake-a",kind:"unit"}).length'),1);
assert.throws(()=>run('v811Filtered(data,outside,rows)'),/non autorisé/);
const ledger=json(run('v811JournalRows(data,s,rows)'));
assert.equal(ledger.length,7);assert.equal(ledger[1][5],'20,55');assert.equal(ledger[1][6],'20,55');
assert.equal(ledger[3][5],'25,00');assert.equal(ledger[3][6],'0,00');assert.equal(ledger[4][6],'0,00');assert.equal(ledger[5][6],'0,00');
assert.equal(ledger[1][9],'30/12/2026 04:00');
const monthly=json(run('v811MonthRows(s,rows)'));
assert.equal(monthly.length,3);assert.equal(monthly[1][0],'2026-10');assert.equal(monthly[1][1],2);
assert.equal(monthly[1].at(-3),'100,10');assert.equal(monthly[1].at(-2),'20,55');assert.equal(monthly[1].at(-1),'120,65');
assert.equal(monthly[2].at(-1),'0,01');
for(const value of ['=1+1',' +SUM(A1)','-1+2','@evil','\t=9','\n=3']){ctx.value=value;assert.ok(run('v811CsvCell(value)').startsWith('"\''));}
ctx.value='texte; "avec guillemets"';assert.equal(run('v811CsvCell(value)'),'"texte; ""avec guillemets"""');
const csv=run('v811Csv(v811JournalRows(data,s,rows))');assert.equal(csv.charCodeAt(0),0xfeff);assert.ok(csv.includes('";"'));assert.ok(csv.includes('"\' =SUM(2+2)"'));assert.ok(!csv.includes('foreign'));
assert.equal(run('v811MonthRows(s,rows.filter(x=>x.status==="pending")).length'),1);
const html=fs.readFileSync('index.html','utf8');assert.ok(html.indexOf('finance-v811.js')<html.indexOf('app.js?v='));
console.log('PASS : filtres combinés, périmètre, centimes exacts, séparation des états, synthèse mensuelle, CSV UTF-8 et neutralisation des formules.');
