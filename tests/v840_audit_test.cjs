'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),sid=id(1),foreign=id(2);
const s={id:sid,slug:'bdsp',role:'admin'},club={id:foreign,slug:'ucrpd',role:'admin'};
const [a,b,other,dog,notdog,se,p1,p2,pack,otherpack,t1,t2,synthetic,syntheticP,reviewP,validP,gift]=Array.from({length:17},(_,i)=>id(i+10));
const now=Date.parse('2026-12-31T12:00:00Z'),past='2026-12-30T10:00:00Z',end='2026-12-30T12:00:00Z';
const clients=[{id:a,space_id:sid,firstname:'Alice',active:true},{id:b,space_id:sid,firstname:'Bob',active:true},{id:other,space_id:foreign,firstname:'SECRET INTERDIT',active:true}];
const sessions=[{id:se,space_id:sid,title:'Séance fictive',activity:'mantrailing',status:'planned',start_at:past,end_at:end,capacity:1},{id:synthetic,space_id:sid,title:'Historique',source:'pedagogy_v825',activity:'mantrailing',status:'planned',start_at:past,end_at:end,capacity:1},{id:id(70),space_id:foreign,title:'SÉANCE INTERDITE',start_at:past,end_at:end}];
const base={space_id:sid,session_id:se,client_id:a,dog_id:dog,status:'present',package_id:null,gift_voucher_id:null,session_deducted:false};
const participants=[{...base,id:p1,package_id:pack,session_deducted:true},{...base,id:p2,package_id:otherpack,session_deducted:true},{...base,id:reviewP,client_id:b,dog_id:notdog},{...base,id:validP,dog_id:null,status:'confirmed'},{...base,id:syntheticP,session_id:synthetic,status:'confirmed'},{...base,id:id(71),space_id:foreign,client_id:other,session_id:id(70)}];
const dogs=[{id:dog,client_id:a,name:'Chien A',active:true},{id:notdog,client_id:b,name:'Chien B',active:false},{id:id(72),client_id:other,name:'CHIEN INTERDIT',active:true}];
const packages=[{id:pack,space_id:sid,client_id:a,total_sessions:5,used_sessions:3,remaining_sessions:3,active:true},{id:otherpack,space_id:sid,client_id:b,total_sessions:5,used_sessions:1,remaining_sessions:4,active:true},{id:id(73),space_id:foreign,client_id:other,total_sessions:5,used_sessions:9,remaining_sessions:0}];
const reviews=[{id:reviewP,space_id:sid,session_id:se,client_id:b,dog_id:notdog,disposition:'unit'}];
const tracks=[{id:t1,participant_id:p1,training_date:'2026-12-30',trail_number:1,gpx_dog_path:'example/dog.gpx',gpx_runner_path:'runner.gpx'},{id:t2,participant_id:p1,training_date:'2026-12-30',trail_number:1,gpx_dog_path:'example/dog.gpx',gpx_runner_path:'example/dog.gpx'},{id:id(74),participant_id:syntheticP,training_date:'2026-12-30',trail_number:1,gpx_runner_path:'runner.gpx'},{id:id(75),participant_id:id(71),training_date:'2026-12-30',trail_number:1,gpx_dog_path:'example/dog.gpx'}];
const data={clients,sessions,participants,dogs,packages,gifts:[],tracks,reviews};
let allowed=true,live=true,calls=[],readMode='normal';
const ctx=vm.createContext({s,club,data,now,live:()=>live,console,v743ValidId:x=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x||''),v743Id:x=>{if(!/^[0-9a-f-]{36}$/.test(x||''))throw Error('id');return x},v81CanManage:x=>allowed&&x.role==='admin',v87CanUse:x=>x.slug==='bdsp'&&allowed&&x.role==='admin',
 api:async(query,method)=>{calls.push({query,method});const [table,raw]=query.split('?'),q=new URLSearchParams(raw);if(method!=='GET')throw Error('Écriture interdite');if(readMode==='cancel'){live=false;return []}if(readMode==='error')throw Error('unavailable');if(readMode==='paged'){const offset=Number(q.get('offset'));return offset===0?Array.from({length:100},(_,i)=>({id:id(100+i),space_id:sid})): [{id:id(200),space_id:sid},{id:id(201),space_id:foreign}]}return ({clients,sessions,session_participants:participants,dogs,packages,gift_vouchers:[],attendance_reviews_v810:reviews,training_records:tracks})[table]||[];}
});
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','audit-v840.js'),'utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
(async()=>{
 const result=run('v840Analyse(s,data,now)'),codes=result.issues.map(x=>x.code);
 for(const code of ['package_balance','package_mismatch','duplicate_booking','capacity','presence_pending','trail_duplicate','gpx_duplicate','gpx_same_path'])assert.ok(codes.includes(code),code);
 assert.ok(!codes.includes('presence_unclassified'));assert.ok(!codes.includes('inactive_dog'));assert.ok(!codes.includes('track_presence'));
 assert.equal(result.counts.clients,2);assert.equal(result.counts.participants,5);assert.equal(result.counts.tracks,3);assert.equal(result.counts.packages,2);
 assert.ok(!JSON.stringify(result).includes('INTERDIT'));assert.ok(!JSON.stringify(result).includes('example/dog.gpx'));
 const clean=run('v840Analyse(s,{...data,clients:[],sessions:[],participants:[],dogs:[],packages:[],gifts:[],tracks:[],reviews:[]},now)');assert.equal(clean.issues.length,0);
 const extra=run('v840Analyse(s,{...data,participants:[...data.participants,{...data.participants[0],id:"00000000-0000-4000-8000-000000000099",session_id:data.sessions[1].id}]},now)');assert.ok(extra.issues.some(x=>x.code==='historical_charge'));
 calls=[];const loaded=await run('v840Load(s,live)');assert.equal(loaded.counts.clients,2);assert.ok(calls.every(x=>x.method==='GET'));assert.ok(calls.filter(x=>x.query.startsWith('training_records?')).every(x=>!x.query.includes(id(71))));assert.ok(calls.filter(x=>x.query.startsWith('dogs?')).every(x=>!x.query.includes(other)));
 calls=[];const otherStructure=await run('v840Load(club,live)');assert.equal(otherStructure.counts.clients,1);assert.equal(otherStructure.money,false);assert.ok(!calls.some(x=>/^(packages|gift_vouchers|attendance_reviews_v810)\?/.test(x.query)));
 calls=[];allowed=false;await assert.rejects(run('v840Load(s,live)'),/Contexte/);assert.equal(calls.length,0);allowed=true;
 readMode='paged';calls=[];const paged=await run('v840ReadScoped(s,"clients","id,space_id",live)');assert.equal(paged.length,101);assert.equal(calls.length,2);
 calls=[];readMode='cancel';live=true;await assert.rejects(run('v840ReadScoped(s,"clients","id,space_id",live)'),/Contexte/);assert.equal(calls.length,1);live=true;
 readMode='error';await assert.rejects(run('v840Load(s,live)'),/unavailable/);
 console.log('PASS : contrôles de cohérence, données séparées, exclusions historiques et présences classées, GPX sans exposition des chemins, pagination, arrêt au changement de contexte, lecture seule.');
})().catch(e=>{console.error(e);process.exitCode=1;});
