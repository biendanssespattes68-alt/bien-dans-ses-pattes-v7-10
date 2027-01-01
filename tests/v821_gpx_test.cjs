'use strict';
// Mock-only tests: no network or production data.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),space={id:id(1),slug:'bdsp',role:'admin'},uid=id(2),participant=id(3),client=id(4),dogId=id(5),sessionId=id(6);
const date='2026-12-30',start=Date.parse(date+'T10:00:00Z'),points=[{lat:47,lon:7},{lat:47.001,lon:7.001}];
const dog={points,start:start+180000,end:start+300000,duration:120,distance:135},runner={...dog,start,end:start+120000};
const clients=[{id:client,firstname:'Élodie',lastname:'Fictive'}],dogs=[{id:dogId,client_id:client,name:'Luna'}],ps=[{id:participant,client_id:client,dog_id:dogId,session_id:sessionId,status:'present'}],sessions=[{id:sessionId,start_at:date+'T09:00:00Z',end_at:date+'T12:00:00Z',title:'Séance fictive'}];
const hash=x=>crypto.createHash('sha256').update(x).digest('hex'),df=new Blob(['dog fixture']),rf=new Blob(['runner fixture']);
const dr={file_name:'Elodie_et_Luna_30_12_2026_11_03_dog.gpx',file_hash:hash('dog fixture'),id:id(7)},rr={file_name:'Élodie_et_Luna_30_12_2026_11_00_runner.gpx',file_hash:hash('runner fixture'),id:id(8)};
let saved=[],uploads=new Map(),removed=[],fail=false,wrong=false,live=true,forceDuplicate=false,dayExisting=false,readFault=null,recordWrites=0,archiveWrites=0;
const ctx=vm.createContext({console,Date,Map,TextEncoder,Uint8Array,space,uid,participant,clients,dogs,ps,sessions,dog,runner,dr,rr,df,rf,
 v819Hash:async x=>hash(x),v815TrailCanUse:()=>true,v819File:async(s,r)=>r.id===dr.id?df:rf,v819Parse:x=>x==='dog fixture'?dog:runner,
 v743Paged:async(t)=>({clients,session_participants:ps,sessions}[t]),v743Batch:async()=>dogs,
 v819Remove:async(s,r)=>removed.push(r.id),v819Context:s=>({s,uid,check(){if(!live)throw Error('Contexte modifié');}}),v819Rows:async()=>[dr,rr],
 gpxStorage:async(path,method,file)=>{if(method==='GET'){if(readFault)throw readFault;if(!uploads.has(path))throw Object.assign(Error('Object not found'),{httpStatus:400,storageStatus:404,storageCode:'NoSuchKey'});return uploads.get(path);}
 archiveWrites++;if(uploads.has(path))throw Error('Conflict');uploads.set(path,file);},
 api:async(q,m,p)=>{if(!m){if(q.includes('participant_id=eq.'))return dayExisting?[{id:id(99)}]:saved;if(wrong)return [{id:id(99)}];return saved;}assert.equal(m,'POST');assert.match(q,/^training_records$/);recordWrites++;if(fail)throw Error('Échec enregistrement');saved=[p];if(forceDuplicate)throw Object.assign(Error('Conflit'),{httpStatus:409});return saved;},
 confirm:()=>true});
vm.runInContext(fs.readFileSync('gpx-archive-v828.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('gpx-auto-v821.js','utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
(async()=>{
 assert.equal(run('v821Name(dr.file_name).name'),'elodie et luna');assert.equal(run('v821Name(rr.file_name).date'),date);
 assert.equal(run('v821Name("Luna.gpx")'),null);assert.equal(run('v821Name("Elodie_Luna_31_02_2026_10_20_dog.gpx")'),null);
 assert.equal(run('v821Groups([dr,rr]).length'),1);assert.equal(run('v821Groups([dr,rr,dr])[0].dog.length'),2);
 assert.equal(run('v821Pair(runner,dog,"2026-12-30")'),true);assert.equal(run('v821Pair({...runner,end:dog.start+1},dog,"2026-12-30")'),false);
 assert.equal(run('v821Match(v821Groups([dr,rr])[0],clients,dogs,ps,sessions,dog.start).length'),1);
 assert.equal(run('v821Match(v821Groups([dr,rr])[0],clients,[...dogs,{...dogs[0],id:"other"}],ps,sessions,dog.start).length'),0);
 assert.equal(run('v821Match(v821Groups([dr,rr])[0],clients,dogs,[...ps,{...ps[0],id:"other"}],sessions,dog.start).length'),2);
 const p=await run('v821Prepare(v819Context(space),v821Groups([dr,rr])[0])');assert.equal(p.participant,participant);ctx.prepared=p;
 assert.equal(await run('v821Prepare(v819Context(space),v821Groups([dr])[0])'),null);
 assert.equal(await run('v821Prepare(v819Context(space),{...v821Groups([dr,rr])[0],name:"stephane et thalia"})'),null);
 dayExisting=true;assert.equal(await run('v821Assign(v819Context(space),prepared)'),false);assert.equal(uploads.size,0);dayExisting=false;
 fail=true;await assert.rejects(run('v821Assign(v819Context(space),prepared)'),/Échec/);assert.equal(removed.length,0);assert.equal(saved.length,0);assert.equal(uploads.size,2);
 fail=false;forceDuplicate=true;assert.equal(await run('v821Assign(v819Context(space),prepared)'),true);assert.equal(saved.length,1);assert.equal(uploads.size,2);
 assert.equal(saved[0].participant_id,participant);assert.equal(saved[0].duration_seconds,120);assert.equal(saved[0].trail_age_minutes,3);assert.equal(removed.length,2);
 assert.equal(await run('v821Assign(v819Context(space),prepared)'),true);assert.equal(saved.length,1);assert.equal(uploads.size,2);
 // Existing record with a lost physical object: repair the exact original, never the record.
 const originalRecord=JSON.stringify(saved[0]),recordCount=recordWrites,oldWrites=archiveWrites,oldRemoved=removed.length;
 const rp=saved[0].gpx_runner_path,dp=saved[0].gpx_dog_path;uploads.delete(rp);
 assert.equal(await run('v821Assign(v819Context(space),prepared)'),true);
 assert.equal(await uploads.get(rp).text(),'runner fixture');assert.equal(archiveWrites,oldWrites+1);assert.equal(recordWrites,recordCount);assert.equal(JSON.stringify(saved[0]),originalRecord);assert.equal(removed.length,oldRemoved+2);
 const retained=removed.length,repairedWrites=archiveWrites;
 readFault=Object.assign(Error('Accès refusé'),{httpStatus:400,storageStatus:403,storageCode:'AccessDenied'});
 await assert.rejects(run('v821Assign(v819Context(space),prepared)'),/Accès refusé/);assert.equal(archiveWrites,repairedWrites);assert.equal(removed.length,retained);
 readFault=Object.assign(Error('REST absent'),{httpStatus:404});
 await assert.rejects(run('v821Assign(v819Context(space),prepared)'),/REST absent/);assert.equal(archiveWrites,repairedWrites);assert.equal(removed.length,retained);readFault=null;
 const originalDog=uploads.get(dp);uploads.set(dp,new Blob(['incompatible']));
 await assert.rejects(run('v821Assign(v819Context(space),prepared)'),/Archive GPX non confirmée/);assert.equal(archiveWrites,repairedWrites);assert.equal(removed.length,retained);assert.equal(await uploads.get(dp).text(),'incompatible');uploads.set(dp,originalDog);
 wrong=true;await assert.rejects(run('v821Assign(v819Context(space),prepared)'),/identifiée autrement/);wrong=false;
 live=false;await assert.rejects(run('v821Assign(v819Context(space),prepared)'),/Contexte/);
 console.log('PASS : exact names, dates, pairing, ambiguity, personal exclusion, scoped session, no overwrite, deterministic retry, exact missing-object restoration, refusal of access errors and conflicts, failed save retains files.');
})().catch(e=>{console.error(e);process.exitCode=1;});
