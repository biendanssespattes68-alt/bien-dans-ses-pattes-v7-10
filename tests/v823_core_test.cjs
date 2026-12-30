'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),space=id(1),client=id(2),pkg=id(3),service=id(4),s={id:space,slug:'bdsp',role:'admin'},c={id:client,space_id:space,active:true,firstname:'Élodie',lastname:'Fictive'},p={id:pkg,space_id:space,client_id:client,service_id:service,active:true,expiry_date:'2035-01-01',total_sessions:5,used_sessions:5,remaining_sessions:0};
let owner=true,live=true,freshP=p,freshC=c,calls=[],mode='ok';
const context=vm.createContext({v87CanUse:x=>owner&&x.slug==='bdsp'&&x.role==='admin',v743ValidId:x=>/^[-a-f0-9]{36}$/.test(x||''),v743Id:x=>x,v742Today:()=> '2026-12-30',api:async(path,method='GET',body)=>{calls.push({path,method,body});if(method==='PATCH'){if(mode==='network')throw Error('Network');if(mode==='stale')return [];return [{...p,total_sessions:6,remaining_sessions:1,...(mode==='foreign'?{space_id:id(9)}:{})}];}return path.startsWith('clients?')?[freshC]:[freshP];}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../package-credit-v823.js'),'utf8'),context);
const {v823CreditEligible:eligible,v823CreditOne:credit,v823PackageMatches:matches}=context;
const reset=()=>{calls=[];owner=true;live=true;freshP=p;freshC=c;mode='ok';};
(async()=>{
 assert.ok(eligible(s,p,c));assert.ok(matches('elodie fictive pisteur',c,{name:'Pass Pisteur'}));assert.ok(!matches('inconnu',c,{name:'Pass Pisteur'}));
 for(const bad of [{...p,active:false},{...p,expiry_date:'2026-12-29'},{...p,expiry_date:null},{...p,total_sessions:2147483647},{...p,remaining_sessions:2},{...p,client_id:id(8)},{...p,space_id:id(8)}])assert.equal(eligible(s,bad,c),false);
 assert.equal(eligible(s,p,{...c,active:false}),false);assert.equal(eligible(s,p,{...c,archived_at:'2026-12-01'}),false);assert.equal(eligible({...s,slug:'ucrpd'},p,c),false);
 owner=false;await assert.rejects(credit(s,p,c,()=>live));assert.equal(calls.length,0);reset();
 live=false;await assert.rejects(credit(s,p,c,()=>live));assert.equal(calls.length,0);reset();
 const updated=await credit(s,p,c,()=>live);assert.equal(updated.remaining_sessions,1);assert.equal(updated.used_sessions,5);
 const write=calls.filter(x=>x.method==='PATCH');assert.equal(write.length,1);assert.deepEqual(JSON.parse(JSON.stringify(write[0].body)),{total_sessions:6});
 for(const predicate of ['space_id=eq.'+space,'id=eq.'+pkg,'client_id=eq.'+client,'service_id=eq.'+service,'active=eq.true','expiry_date=eq.2035-01-01','total_sessions=eq.5','used_sessions=eq.5','remaining_sessions=eq.0'])assert.ok(write[0].path.includes(predicate),predicate);
 reset();freshP={...p,total_sessions:6,remaining_sessions:1};await assert.rejects(credit(s,p,c,()=>live),/modifié/);assert.equal(calls.filter(x=>x.method==='PATCH').length,0);
 reset();freshC={...c,active:false};await assert.rejects(credit(s,p,c,()=>live),/modifié/);assert.equal(calls.filter(x=>x.method==='PATCH').length,0);
 for(const failure of ['network','stale','foreign']){reset();mode=failure;await assert.rejects(credit(s,p,c,()=>live));assert.equal(calls.filter(x=>x.method==='PATCH').length,1);}
 reset();let n=0;await assert.rejects(credit(s,p,c,()=>++n===1));assert.equal(calls.filter(x=>x.method==='PATCH').length,0);
 console.log('PASS : crédit unitaire, contrôle du propriétaire et du périmètre, forfait épuisé admissible, expiration et archivage refusés, recherche avec accents, écriture conditionnelle, concurrence et absence de nouvelle tentative automatique.');
})().catch(e=>{console.error(e);process.exitCode=1;});
