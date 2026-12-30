'use strict';
// Mocked file transfer, no real data, real SHA-256 integrity check.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto'),{File}=require('node:buffer');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const s={id:id(1),slug:'bdsp',role:'admin'},other={id:id(2),slug:'ucrpd',role:'admin'};
const data=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(270000,65),Buffer.from('\n%%EOF')]);
const parts=[data.subarray(0,262144),data.subarray(262144)];
const row={id:id(3),space_id:s.id,doc_key:'formation',file_name:'Document fictif.pdf',size_bytes:data.length,sha256:require('node:crypto').createHash('sha256').update(data).digest('hex'),chunk_count:2,published:true,published_at:'2026-12-30T00:00:00Z'};
let corrupt=false,live=true,wrongScope=false,uploads=[],requests=[];
const ctx=vm.createContext({s,other,row,File,crypto:webcrypto,TextDecoder,Uint8Array,URL,btoa,atob,Date,console,session:{user:{id:id(5)}},v81CanManage:x=>x.role==='admin',v743ValidId:x=>/^[\da-f-]{36}$/.test(x||''),v743Id:x=>x,v742PdfBytes:async f=>await f.slice(0,5).text()==='%PDF-',live:()=>live,progress:()=>{},file:new File([data],'Test fictif.pdf',{type:'application/pdf'}),
 api:async(path,method='GET',body,prefer)=>{requests.push({path,method,body,prefer});if(path.startsWith('ami_reference_chunks_v812?'))return parts.map((p,i)=>({ordinal:i,data:(corrupt&&i===1?Buffer.alloc(p.length,66):p).toString('base64')}));if(path.startsWith('ami_reference_versions_v812?')&&method==='POST')return [{...body,id:id(4),space_id:wrongScope?other.id:body.space_id,published:false,published_at:null}];if(path==='ami_reference_chunks_v812'&&method==='POST'){uploads.push(...body);return null;}if(method==='PATCH')return [{...row,id:id(4),doc_key:'formation',file_name:'Test fictif.pdf'}];throw Error('unexpected '+path);}
});
vm.runInContext(fs.readFileSync('references-v812.js','utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
(async()=>{
 assert.equal(run('v812CanUse(s)'),true);assert.equal(run('v812CanUse(other)'),false);assert.equal(run('v812CanUse({...s,role:"client"})'),false);
 assert.equal(run('v812Source("https://www.canva.com/d/test")'),'https://www.canva.com/d/test');assert.equal(run('v812Source("https://www.canva.com.evil.example/d/test")'),null);assert.equal(run('v812Source("javascript:alert(1)")'),null);
 assert.equal(run('v812ValidRow(row,s,"formation")'),true);assert.equal(run('v812ValidRow(row,other,"formation")'),false);
 const f=await run('v812File(s,row,live,progress)');assert.equal(f.name,row.file_name);assert.deepEqual(Buffer.from(await f.arrayBuffer()),data);
 corrupt=true;await assert.rejects(run('v812File(s,row,live,progress)'),/Empreinte/);corrupt=false;
 live=false;await assert.rejects(run('v812File(s,row,live,progress)'),/Espace/);live=true;
 const uploaded=await run('v812Upload(s,"formation",file,live,progress)');assert.equal(uploaded.published,true);assert.equal(uploads.length,2);assert.deepEqual(Buffer.concat(uploads.map(x=>Buffer.from(x.data,'base64'))),data);
 assert.ok(requests.find(x=>x.method==='PATCH'&&x.path.includes('published=eq.false')));wrongScope=true;await assert.rejects(run('v812Upload(s,"formation",file,live,progress)'),/non initialisé/);
 const sql=fs.readFileSync('database/v812_ami_references.sql','utf8');assert.equal((sql.match(/ENABLE ROW LEVEL SECURITY/g)||[]).length,3);assert.match(sql,/sha256\(b\)/);assert.match(sql,/FROM PUBLIC,anon,authenticated/);
 const html=fs.readFileSync('index.html','utf8');assert.ok(html.indexOf('references-v812.js')<html.indexOf('app.js?v='));assert.match(fs.readFileSync('app.js','utf8'),/m!==v812Module\|\|v812CanUse\(s\)/);
 console.log('PASS : PDF original, empreinte SHA-256, téléchargement, dépôt en blocs, refus de corruption et contextes hors périmètre, sources Canva strictes, accès propriétaire.');
})().catch(e=>{console.error(e);process.exitCode=1;});
