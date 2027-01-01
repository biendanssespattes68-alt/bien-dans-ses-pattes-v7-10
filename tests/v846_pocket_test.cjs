'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto,createHash}=require('node:crypto'),{File}=require('node:buffer');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),space={id:id(1),slug:'bdsp'},other={id:id(2),slug:'ucrpd'},key='course_traceur_'+id(3).replaceAll('-',''),doc={title:'Théorie du traceur',doc_key:key},pdf=Buffer.from('%PDF-1.4\n%%EOF'),row={id:id(4),space_id:space.id,doc_key:key,published:true,published_at:'2027-01-01T10:00:00Z',file_name:'théorie.pdf',size_bytes:pdf.length,sha256:createHash('sha256').update(pdf).digest('hex'),chunk_count:1};
let calls=0,corrupt=false,selected='bdsp',onRequest=null;
const ctx=vm.createContext({Date,Map,Set,URL,Blob,File,TextEncoder,TextDecoder,Uint8Array,DataView,crypto:webcrypto,btoa,atob,session:{user:{id:id(99)}},v821Epoch:1,v81CanManage:s=>s.slug==='bdsp',v743ValidId:s=>/^[\da-f-]{36}$/.test(s),v743Id:s=>s,$:()=>({value:selected}),api:async()=>{calls++;if(onRequest)onRequest();return [{ordinal:0,data:(corrupt?Buffer.from('%PDF-0.0\n%%EOF'):pdf).toString('base64')}];},space,other,key,doc,pdf,row});
for(const f of ['references-v812.js','ami-dossier-v832.js','pocket-v846.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx,{filename:f});
const run=code=>vm.runInContext(code,ctx);
(async()=>{
 assert.ok(run('v846Scope(space)'));await run('v846Prepare(space,doc,row,()=>true)');assert.equal(run('v846Files.size'),1);
 assert.deepEqual(Buffer.from(await run('v846Files.get(key).file.arrayBuffer()')),pdf);assert.equal(calls,1);
 await run('v846Prepare(space,doc,row,()=>true)');assert.equal(calls,1);
 assert.ok(run('v846Cached(space,row,()=>true)===v846Files.get(key).file'));
 assert.equal(run('v846Cached(space,row,()=>false)'),null);
 assert.equal(run("v846Cached(space,{...row,sha256:'f'.repeat(64)},()=>true)"),null);
 assert.equal(run('v846Cached(other,row,()=>true)'),null);
 assert.ok(run("v846Matches('theorie TRACEUR',doc.title)"));assert.ok(!run("v846Matches('instructeur',doc.title)"));
 assert.equal(run("v846Filename('../théorie/traceur.pdf',0)"),'01_theorie_traceur.pdf');
 const zip=Buffer.from(await run("v846Zip([{name:'01_theorie.pdf',data:new Uint8Array(pdf)},{name:'02_guide.pdf',data:new Uint8Array(pdf)}]).arrayBuffer()"));
 assert.equal(zip.readUInt32LE(0),0x04034b50);assert.equal(zip.readUInt16LE(zip.length-12),2);
 let offset=0;for(let i=0;i<2;i++){assert.equal(zip.readUInt32LE(offset),0x04034b50);const size=zip.readUInt32LE(offset+18),len=zip.readUInt16LE(offset+26),start=offset+30+len;assert.equal(size,pdf.length);assert.equal(zip.readUInt32LE(offset+14),run('v832Crc(new Uint8Array(pdf))'));assert.ok(zip.subarray(start,start+size).equals(pdf));offset=start+size;}
 assert.throws(()=>run("v846Zip([{name:'../secret.pdf',data:new Uint8Array(pdf)}])"),/invalide/i);
 assert.ok(!run('v846Fit({...row,size_bytes:33*1024*1024})'));
 corrupt=true;await assert.rejects(run("v846Prepare(space,doc,{...row,id:'00000000-0000-4000-8000-000000000005'},()=>true)"),/Empreinte/);
 assert.equal(run('v846Files.size'),1);corrupt=false;
 selected='ucrpd';run('v846Scope(other)');assert.equal(run('v846Files.size'),0);await assert.rejects(run('v846Prepare(space,doc,row,()=>true)'),/Compte/);
 selected='bdsp';run('v846Scope(space)');onRequest=()=>{run('v821Epoch++');run('v846Scope(space)')};await assert.rejects(run('v846Prepare(space,doc,row,()=>true)'),/compte|Compte/i);assert.equal(run('v846Files.size'),0);onRequest=null;
 await run('v846Prepare(space,doc,row,()=>true)');run('session=null;v846Scope(space)');assert.equal(run('v846Files.size'),0);
 console.log('PASS : PDF exact, empreinte, préchargement unique, recherche, ZIP/CRC, limite, changement de structure/compte et téléchargement interrompu.');
})().catch(e=>{console.error(e);process.exitCode=1;});
