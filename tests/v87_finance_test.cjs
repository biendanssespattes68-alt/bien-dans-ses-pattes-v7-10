'use strict';
// Fictitious ledger and CSV. No payment, production record or account modified.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const s={id:id(1),slug:'bdsp',role:'admin'},foreign={id:id(2),slug:'ucrpd',role:'admin'},uid=id(3),cl={id:id(4),space_id:s.id,active:true,archived_at:null,firstname:'Alpha',lastname:'Fictive'};
const pkg={id:id(5),space_id:s.id,client_id:cl.id,paid:true,active:true,purchase_date:'2026-12-01',purchase_price:'150.00',service_id:id(6)};
const other={...pkg,id:id(7),paid:false,purchase_price:'180.00'};
const payments=[
 {id:id(8),space_id:s.id,client_id:cl.id,package_id:pkg.id,amount:'50.05',status:'received',payment_method:'cash',payment_date:'2026-12-05',reference:'FAKE-1'},
 {id:id(9),space_id:s.id,client_id:cl.id,package_id:null,amount:'40.10',status:'received',payment_method:'card',payment_date:'2026-12-10',reference:'FAKE-2'},
 {id:id(10),space_id:s.id,client_id:cl.id,package_id:null,amount:'120',status:'pending',payment_method:'transfer',payment_date:'2026-12-11'},
 {id:id(11),space_id:s.id,client_id:cl.id,package_id:null,amount:'80',status:'refunded',payment_method:'card',payment_date:'2026-12-12'},
 {id:id(12),space_id:s.id,client_id:cl.id,package_id:null,amount:'999',status:'received',payment_method:'cash',payment_date:'2026-11-30'},
 {id:id(13),space_id:s.id,client_id:cl.id,package_id:null,amount:'1.234',status:'received',payment_method:'cash',payment_date:'2026-12-11'}
];
const data={payments,packages:[pkg,other],clients:[cl],services:[{id:id(6),space_id:s.id,name:'Forfait fictif'}]};
const r={id:id(14),space_id:s.id,title:'Séance fictive',activity:'mantrailing',status:'planned',start_at:'2026-12-30T14:00:00Z'};
const p={id:id(15),space_id:s.id,session_id:r.id,client_id:cl.id,session_deducted:false,dog_id:null,status:'confirmed'};
const d1={id:id(16),client_id:cl.id,name:'Flair',active:true},d2={id:id(17),client_id:cl.id,name:'Truffe',active:true};
const terrain={r,participants:[p],clients:[cl],dogs:[d1],passes:[],gifts:[],tracks:[]};
const prev={id:id(18),space_id:s.id,client_id:cl.id,dog_id:d2.id,status:'present',session_id:id(19)};
const prevSession={id:id(19),space_id:s.id,start_at:'2026-12-29T13:00:00Z',activity:'mantrailing',status:'planned'};
let calls=[];
const ctx=vm.createContext({s,foreign,uid,cl,pkg,other,data,terrain,r,p,d1,d2,Date,Map,Set,console,v81CanManage:x=>x.role==='admin',v743Id:x=>x,v743Paged:async(t,q)=>{calls.push({t,q});if(t==='session_participants')return [prev,{...prev,space_id:foreign.id}];return [...data[t],{...data[t][0],space_id:foreign.id,id:id(90)}]},v743Batch:async(t,k,ids,select,scope)=>[prevSession,{...prevSession,space_id:foreign.id}]});
for(const f of ['terrain-v84.js','finance-v87.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const run=x=>vm.runInContext(x,ctx),json=x=>JSON.parse(JSON.stringify(x));
(async()=>{
 assert.equal(run('v87CanUse(foreign)'),false);assert.equal(run('v87Cents("1 234,56")'),123456);assert.equal(run('v87Cents("1.234")'),null);
 assert.deepEqual(json(run('v87Period("previous","2027-01-03")')),['2026-12-01','2026-12-31']);
 const m=run('v87Overview(data,"2026-12-01","2026-12-31")');
 assert.equal(m.receivedCents,9015);assert.equal(m.packCents,5005);assert.equal(m.directCents,4010);assert.equal(m.pendingCents,12000);assert.equal(m.refundedCents,8000);assert.equal(m.soldCents,33000);assert.equal(m.markedCents,15000);assert.equal(m.markerOnly,1);assert.equal(m.unverifiedCents,18000);assert.equal(m.invalid,1);
 const clean=await run('v87Load(s)');assert.ok(clean.payments.every(x=>x.space_id===s.id));assert.ok(calls.every(x=>x.q.includes('space_id=eq.'+s.id)));await assert.rejects(run('v87Load(foreign)'),/non autorisé/);
 const values={client_id:cl.id,amount:'40.50',date:'2026-12-15',method:'cash',reference:'RECEIPT-UNIQUE'};ctx.values=values;
 const receipt=run('v87Receipt(data,s,uid,values,"2026-12-30")');assert.equal(receipt.amount,'40.50');assert.equal(receipt.package_id,null);assert.equal(receipt.recorded_by,uid);
 assert.throws(()=>run('v87Receipt(data,s,uid,{...values,reference:"fake-1"},"2026-12-30")'),/déjà/);
 assert.throws(()=>run('v87Receipt(data,s,uid,{...values,date:"2026-12-31"},"2026-12-30")'),/future/);
 assert.throws(()=>run('v87Receipt(data,s,uid,{...values,amount:"40.10",date:"2026-12-10",method:"card"},"2026-12-30")'),/identique/);
 assert.throws(()=>run('v87Receipt(data,s,uid,{...values,reference:""},"2026-12-30")'),/obligatoire/);
 assert.equal(run('v87DogOptions(terrain,p).suggested.id'),d1.id);
 terrain.dogs.push(d2);assert.equal(run('v87DogOptions(terrain,p).suggested'),null);assert.equal((await run('v87LastDog(s,r,p,terrain.dogs)')).dog.id,d2.id);
 terrain.participants.push({...p,id:id(26),dog_id:d2.id});assert.deepEqual(json(run('v87DogOptions(terrain,p).available.map(x=>x.id)')),[d1.id]);assert.equal(run('v87DogOptions(terrain,p).suggested'),null);
 const csv='ID;Date;Tarif;Statut\r\nR1;30/12/2026;40,50 €;Confirmé\r\nR1;30/12/2026;40,50 €;Confirmé\r\nR2;2026-12-31;150;Confirmé\r\nR3;2026-12-30;60;Annulé\r\nR4;2026-12-30;50;Confirmé\r\nR4;2026-12-30;60;Confirmé\r\nR5;2026-12-30;80;Confirmé\r\nR5;2026-12-30;80;Annulé\r\nR6;2026-12-30;"xx";Confirmé\r\nR7;2027-01-01;30;Confirmé';
 ctx.csv=csv;const preview=run('v87Forecast(v87ParseCsv(csv),{id:0,date:1,price:2,status:3},"Confirmé","2026-12-01","2026-12-31")');
 assert.equal(preview.count,2);assert.equal(preview.cents,19050);assert.equal(preview.duplicates,1);assert.equal(preview.conflicts,2);assert.equal(preview.invalid,1);assert.equal(preview.outside,1);
 assert.equal(run('v87BookingDate("31/02/2026")'),null);assert.equal(run('v87BookingDate("2026-12-29T23:30:00Z")'),'2026-12-30');
 const snapshot=fs.readFileSync('index.html','utf8');assert.ok(snapshot.indexOf('finance-v87.js')<snapshot.indexOf('app.js?v='));
 console.log('PASS: centimes exacts, séparation forfait/reçu, exclusions, périodes, contrôle de structure, reçu unitaire, doublons, chien unique et historique, aperçu CSV sans écritures.');
})().catch(err=>{console.error(err);process.exitCode=1;});
