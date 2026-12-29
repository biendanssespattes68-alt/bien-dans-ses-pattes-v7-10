'use strict';
// Mocked, cross-structure data. No real file access, credentials or uploads.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const s={id:id(1),slug:'bdsp',role:'admin'},other={id:id(2),slug:'ucrpd',role:'admin'},uid=id(3);
const row=(n,over={})=>({certification_id:id(n),space_id:s.id,client_id:id(n+100),dog_id:id(n+200),holder_name:'Élève '+n,dog_name:'Chien '+n,certification_name:'Instinct test',issuing_organization:'EMP',result:'passed',client_active:true,has_pdf:true,...over});
const rows=[row(10),row(11,{has_pdf:false}),row(12),row(13,{client_active:false})];
const registry=[{id:rows[0].client_id,space_id:s.id,status:'already_linked'},{id:rows[1].client_id,space_id:s.id,status:'already_linked'},{id:rows[2].client_id,space_id:s.id,status:'confirmation_pending'},{id:rows[3].client_id,space_id:s.id,status:'inactive'}];
class Element{constructor(tag,txt){this.tagName=tag;this.text=txt??'';this.children=[];this.parent=null;this.dataset={};this.value='';}append(...ns){for(const n of ns){n.parent=this;this.children.push(n);}}replaceChildren(){for(const n of this.children)n.parent=null;this.children=[];this.text='';}get isConnected(){return this.root||!!this.parent?.isConnected}get textContent(){return this.text+' '+this.children.map(n=>n.textContent).join(' ')}set textContent(v){this.text=String(v);this.children=[];}setAttribute(k,v){this[k]=v;}}
const el=(tag,txt,parent)=>{const a=new Element(tag,txt);parent?.append(a);return a;};
const button=(par,label,f)=>{const b=el('button',label,par);b.onclick=f;return b;};
const field=(p,l,val)=>{const a=el('input',null,el('label',l,p));a.value=val;return a;};
const select=(p,l,opts)=>{const a=el('select',null,el('label',l,p));a.value=opts[0][0];return a;};
const find=(root,pred)=>pred(root)?root:root.children.map(n=>find(n,pred)).find(Boolean);
const root=el('main');root.root=true;
const calls=[],downloads=[],uploads=[],dossiers=[];let failAccounts=false,badScope=false;
const ctx=vm.createContext({el,button,field,select,s,other,root,rows,registry,Date,Map,Set,console,current:'Registre des certificats',generation:1,session:{user:{id:uid}},v743Live:(space,g,user)=>space.id===s.id&&g===ctx.generation&&user===uid,v81CanManage:x=>x.role==='admin',v81Normalize:x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),v81RegistryRows:x=>x,v743ValidId:x=>/^[\da-f-]{36}$/.test(x||''),v81AccountStates:{confirmation_pending:['Confirmation en attente']},v743Badge:(p,t)=>el('span',t,p),v743Line:(p,l,v)=>el('p',l+': '+v,p),v742Timestamp:()=> 'date fictive',v742Date:x=>x,v742AdminCertificate:(parent,s,r,refresh)=>{uploads.push({space:s.id,id:r.certification_id,refresh});el('p','Déposer',parent)},v742Download:(s,r,open)=>downloads.push({space:s.id,id:r.certification_id,open}),v743OpenDossier:(s,id,origin)=>dossiers.push({space:s.id,id,origin}),
 api:async(path,method,payload)=>{calls.push({path,method,payload});if(path==='rpc/get_certificate_registry_v86')return badScope?[row(10,{space_id:other.id})]:rows;if(failAccounts)throw Error('Indisponible');return registry;}
});
vm.runInContext(fs.readFileSync('certificates-v86.js','utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
const btn=t=>find(root,n=>n.tagName==='button'&&n.textContent.includes(t));
(async()=>{
 assert.equal(run('v86CanUse({role:"client"})'),false);assert.throws(()=>run('v86Rows(rows,other)'),/incohérente/);
 assert.throws(()=>run('v86Rows([rows[0],rows[0]],s)'),/incohérente/);
 assert.deepEqual(JSON.parse(JSON.stringify(run('v86Tally(rows,new Map(registry.map(x=>[x.id,x])))'))),{all:4,pdf:3,missing:1,ready:1,access:1});
 assert.equal(run('v86Filter(rows,new Map(registry.map(x=>[x.id,x])),"missing","eleve 11").length'),1);
 await run('v86Registry(root,s,generation)');assert.ok(root.textContent.includes('PDF à déposer'));assert.ok(root.textContent.includes('Confirmation en attente'));assert.ok(root.textContent.includes('Dossier inactif'));assert.equal(uploads.length,1);
 await btn('Ouvrir / imprimer le PDF').onclick();assert.deepEqual(downloads,[{space:s.id,id:rows[0].certification_id,open:true}]);await btn('Fiche élève complète').onclick();assert.equal(dossiers[0].origin,'certificates');
 assert.ok(calls.every(c=>c.method==='POST'&&c.payload.p_space_id===s.id&&c.path.startsWith('rpc/get_')));
 failAccounts=true;await btn('Actualiser le registre').onclick();assert.ok(root.textContent.includes('état des comptes indisponible'));assert.ok(root.textContent.includes('PDF déposé'));
 badScope=true;await btn('Actualiser le registre').onclick();assert.ok(root.textContent.includes('Registre indisponible'));assert.ok(!root.textContent.includes('Élève 10'));
 const index=fs.readFileSync('index.html','utf8');assert.ok(index.indexOf('certificates-v86.js')<index.indexOf('app.js?v='));
 const sql=fs.readFileSync('database/v86_certificate_registry.sql','utf8');assert.match(sql,/SECURITY INVOKER/);assert.match(sql,/auth\.uid\(\) IS DISTINCT FROM/);assert.match(sql,/REVOKE ALL .*PUBLIC,anon,authenticated/);
 console.log('PASS: registre PDF, refus hors structure, filtres et état de compte, téléchargement authentifié, dossier contextuel, erreurs partielles et droits SQL.');
})().catch(e=>{console.error(e);process.exitCode=1;});
