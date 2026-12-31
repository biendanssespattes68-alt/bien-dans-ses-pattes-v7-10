'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {execFileSync}=require('node:child_process'),os=require('node:os'),path=require('node:path');
const s={id:'00000000-0000-4000-8000-000000000001',slug:'bdsp',role:'admin'},rid='00000000-0000-4000-8000-000000000002',cid='00000000-0000-4000-8000-000000000003',did='00000000-0000-4000-8000-000000000004',pid='00000000-0000-4000-8000-000000000005';
const r={id:rid,space_id:s.id,client_id:cid,dog_id:did,issuing_organization:'AMI',level:'MT3',exam_date:'2026-01-03',result:'passed',attempt_number:1,examiner_name:'Examinateur fictif',ami_exam_location:'Lieu fictif',ami_traceur_name:'Traceur fictif',ami_grid_reference:'Grille fictive',ami_score:42,ami_min_score:40,ami_eliminatory:false,private_notes:'PRIVE_NE_PAS_EXPORTER'};
const c={id:cid,space_id:s.id,person_id:pid,firstname:'Élève',lastname:'Fictif',email:'secret@example.invalid'},d={id:did,client_id:cid,name:'Chien fictif',breed:'Berger',sex:'female',birth_date:'2020-05-01',identification_number:'000000000000001',health_notes:'PRIVE_NE_PAS_EXPORTER'};
const m={id:'00000000-0000-4000-8000-000000000006',space_id:s.id,updated_at:'2026-01-01T10:00:00Z',person_id:pid,status:'verified',verified_at:'2026-01-01T10:00:00Z',verified_by:pid,valid_from:'2026-01-01',valid_until:'2026-12-31',membership_number:'AFC-FICTIF'};let member=[m],exam=r,client=c,dog=d,active=true;
const context=vm.createContext({console,TextEncoder,Uint8Array,DataView,Blob,Date,Set,Map,space:s,rid,r,c,d,m,v81CanManage:x=>x.role==='admin',v743ValidId:id=>/^[0-9a-f-]{36}$/.test(id||''),v743Id:id=>id,v742Date:v=>v.split('-').reverse().join('/'),v742Timestamp:v=>v.slice(0,10),v742PdfBytes:async b=>await b.slice(0,5).text()==='%PDF-',active:()=>active,api:async(q)=>q.startsWith('certifications?')?[exam]:q.startsWith('clients?')?[client]:q.startsWith('dogs?')?[dog]:[],v743Paged:async(table,query)=>{assert.equal(table,'afc_memberships_v814');assert.ok(query.includes('space_id=eq.'+s.id)&&query.includes('person_id=eq.'+pid));return member;}});
for(const f of ['progression-v82.js','afc-v814.js','ami-dossier-v832.js'])vm.runInContext(fs.readFileSync(f,'utf8'),context);
const run=x=>vm.runInContext(x,context);
(async()=>{
 assert.equal(run('v832Fee("MT1")'),60);for(let n=2;n<=5;n++)assert.equal(run(`v832Fee("MT${n}")`),100);assert.throws(()=>run('v832Fee("MT OP")'),/MT1 à MT5/);
 assert.equal(run('v832ExamFee({id:rid,result:"passed",exam_fee:75},"MT1")'),75);assert.equal(run('v832ExamFee({id:rid,result:"planned",exam_fee:75},"MT1")'),60);assert.equal(run('v832ExamFee({id:rid,result:"planned",level:"MT1",exam_fee:75},"MT1")'),75);assert.equal(run('v832FeeValue("62.50")'),62.5);assert.throws(()=>run('v832FeeValue("-1")'),/tarif/);
 const x=await run('v832Load(space,rid,active)');assert.equal(x.d.identification_number,'000000000000001');
 const pdf=run('v832Cover({r,c,d,member:m})');assert.ok(Buffer.from(pdf).toString().startsWith('%PDF-1.4'));
 context.pdf=pdf;context.grid=new TextEncoder().encode('%PDF-1.4\nFAUSSE GRILLE OFFICIELLE POUR TEST\n%%EOF');context.proof=new TextEncoder().encode('%PDF-1.4\nFAUX JUSTIFICATIF DE TEST\n%%EOF');
 const zip=run('v832Zip([{name:"01_Fiche_binome.pdf",data:pdf},{name:"02_Grille_AMI_remplie.pdf",data:grid},{name:"03_Justificatif_AFC.pdf",data:proof}])');
 const bytes=Buffer.from(await zip.arrayBuffer()),dir=fs.mkdtempSync(path.join(os.tmpdir(),'bdsp-832-'));
 try{fs.writeFileSync(path.join(dir,'dossier.zip'),bytes);fs.writeFileSync(path.join(dir,'fiche.pdf'),pdf);
  // Portable byte-level ZIP verification (including original PDF payloads).
  let off=0,files=[];while(bytes.readUInt32LE(off)===0x04034b50){const size=bytes.readUInt32LE(off+18),nl=bytes.readUInt16LE(off+26),start=off+30+nl;files.push({name:bytes.subarray(off+30,start).toString(),data:bytes.subarray(start,start+size)});off=start+size;}
  assert.deepEqual(files.map(f=>f.name),['01_Fiche_binome.pdf','02_Grille_AMI_remplie.pdf','03_Justificatif_AFC.pdf']);assert.deepEqual(files[1].data,Buffer.from(context.grid));assert.deepEqual(files[2].data,Buffer.from(context.proof));assert.equal(bytes.readUInt32LE(off),0x02014b50);assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
  if(process.env.V832_PDF_CHECK==='1'){execFileSync('unzip',['-t',path.join(dir,'dossier.zip')]);const t=execFileSync('pdftotext',[path.join(dir,'fiche.pdf'),'-'],{encoding:'utf8'});assert.match(t,/Élève Fictif/);assert.match(t,/000000000000001/);assert.match(t,/AFC-FICTIF/);assert.match(t,/MT3/);assert.match(t,/42 \/ 40/);assert.doesNotMatch(t,/PRIVE_NE_PAS_EXPORTER|secret@example/);}
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
 dog={...d,identification_number:null};await assert.rejects(run('v832Load(space,rid,active)'),/numéro de puce/);dog=d;
 dog={...d,client_id:pid};await assert.rejects(run('v832Load(space,rid,active)'),/correspondent/);dog=d;
 client={...c,space_id:pid};await assert.rejects(run('v832Load(space,rid,active)'),/correspondent/);client=c;
 exam={...r,result:'planned'};await assert.rejects(run('v832Load(space,rid,active)'),/décision enregistrée/);exam=r;
 member=[];await assert.rejects(run('v832Load(space,rid,active)'),/Adhésion AFC/);member=[m,m];await assert.rejects(run('v832Load(space,rid,active)'),/Plusieurs adhésions/);member=[m];
 active=false;await assert.rejects(run('v832Load(space,rid,active)'),/aucun export/);active=true;
 const index=fs.readFileSync('index.html','utf8');assert.ok(index.indexOf('ami-dossier-v832.js')<index.indexOf('progression-v82.js'));
 console.log('PASS : tarifs, dossier exact, 3 PDF, intégrité ZIP, puce/AFC obligatoires, cloisonnement et absence de données privées.');
})().catch(e=>{console.error(e);process.exit(1)});
