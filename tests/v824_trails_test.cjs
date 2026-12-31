'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({console,Date,Map,Set});
for(const f of ['gpx-auto-v821.js','trails-v824.js'])vm.runInContext(fs.readFileSync(f,'utf8'),context);
function run(code){return vm.runInContext(code,context);}
assert.equal(run('v821ExportNorm("Élodie et Saïka")'), 'lodie et sa ka');
assert.equal(run('v821Name("Oc_ane_et_Saika_30_12_2026_14_01_runner (3).gpx").name'),'oc ane et saika');
const result=run(`(()=>{
const client={id:'c',firstname:'Océane',active:true};
const active={client_id:'c',id:'active',name:'Saïka',active:true};
const archived={...active,id:'old',name:'Saika',active:false};
const ps=[{id:'p',status:'present',client_id:'c',dog_id:'active',session_id:'s'}];
const sessions=[{id:'s',start_at:'2026-12-30T12:00:00Z',end_at:'2026-12-30T19:00:00Z'}];
const t=Date.parse('2026-12-30T17:01:00Z');
const group=v821Name('Oc_ane_et_Saika_30_12_2026_18_01_dog.gpx');
const match=(cs,ds)=>v821Match(group,cs,ds,ps,sessions,t).length;
return [match([client],[{...active,name:'Saika'},archived]),match([client],[{...active,name:'Saika'},{...archived,active:true}]),match([client,{...client,id:'other'}],[{...active,name:'Saika'},{...archived,client_id:'other'}]),match([client],[archived]),v824TrackDate({dog:{start:t},runner:{start:0}}),v824ScopedPath({id:'s'},'s/abc/dog.gpx'),v824ScopedPath({id:'s'},'s/../dog.gpx'),v824ScopedPath({id:'s'},'other/abc/dog.gpx')];
})()`);
assert.deepEqual(Array.from(result),[1,0,0,0,'2026-12-30',true,false,false]);
const split=run('v824Split(Array.from({length:15},(_,i)=>({id:String(i),training_date:"2026-12-30",trail_number:i+1})))');
assert.equal(split.recent.length,10);assert.equal(split.archive.length,5);assert.equal(split.recent[0].trail_number,15);assert.equal(split.archive[0].trail_number,5);
console.log('PASS : export des accents, doublons historiques, collisions entre clients, date Paris, périmètre GPX, dix pistes et historique.');
