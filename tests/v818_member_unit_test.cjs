'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Node {
 constructor(tag,txt){this.tagName=tag;this.text=txt||'';this.children=[];this.isConnected=true;this.value='';this.dataset={};}
 append(x){this.children.push(x);return x;}
 replaceChildren(...x){for(const c of this.children)c.isConnected=false;this.children=x;}
 setAttribute(){}
 get textContent(){return this.text+this.children.map(c=>c.textContent).join('');}
 set textContent(x){this.text=String(x);this.children=[];}
}
const el=(tag,txt,p)=>{const n=new Node(tag,txt);if(p)p.append(n);return n;};
const button=(p,t,fn)=>{const n=el('button',t,p);n.onclick=fn;return n;};
const find=(n,f)=>[...(f(n)?[n]:[]),...n.children.flatMap(x=>find(x,f))];
const ids={bdsp:'00000000-0000-4000-8000-000000000001',ucrpd:'00000000-0000-4000-8000-000000000002',tcec:'00000000-0000-4000-8000-000000000003'};
const sp=['bdsp','ucrpd','tcec'].map(slug=>({id:ids[slug],slug,name:slug,role:'client'}));
const chart=sp.map((s,i)=>({space_id:s.id,first_name:['Camille','Alex','Interdit'][i],section:'student',roles:['Élève'],qualifications:[],display_order:0,photo_base64:i===0?'/9j/AAAAAAAAAAAAAAAAAAAA':null}));
const nodes=Object.fromEntries(['space','nav','content','logo','name','subtitle','logout'].map(x=>[x,new Node('div')]));nodes.space.value='bdsp';
let dual=true,notices=[],calls=[],defer=null,foreign=false;
const ctx=vm.createContext({el,button,$:id=>nodes[id],document:{body:{dataset:{}}},names:{bdsp:'BDSP',ucrpd:'UCRPD',tcec:'TCEC'},terminology:()=>({singular:'Élève'}),session:{user:{id:'fixture'}},generation:1,current:'Organigramme',spaces:[],modules:['Tableau de bord','Clients et chiens'],notice:x=>notices.push(x),render:async()=>{},api:async(path,method,payload)=>{
 calls.push({path,method,payload});
 if(path==='rpc/activate_my_approved_dual_v818')return dual?1:0;
 if(path.startsWith('space_memberships?'))return (dual?sp.slice(0,2):sp.slice(0,1)).map(s=>({space_id:s.id,role:'client'}));
 if(path.startsWith('spaces?'))return dual?sp.slice(0,2):sp.slice(0,1);
 if(path==='rpc/get_member_chart_v818'){if(defer)await defer;return [chart[foreign?2:sp.findIndex(s=>s.id===payload.p_space_id)]];}
 throw Error('unexpected '+path);
},sp,nodes,console});
vm.runInContext(fs.readFileSync('organization-v817.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('organization-v818.js','utf8'),ctx);
vm.runInContext("const v743Live=(s,g,user)=>generation===g&&session?.user?.id===user&&$('space').value===s.slug;",ctx);
const app=fs.readFileSync('app.js','utf8');
vm.runInContext(app.slice(app.indexOf('async function enter()'),app.indexOf('function loginTheme()')),ctx);
vm.runInContext(app.slice(app.indexOf('async function renderPersonal('),app.indexOf('function displayStatus(')),ctx);
(async()=>{
 await vm.runInContext('enter()',ctx);assert.deepEqual(calls.map(x=>x.path),['rpc/activate_my_approved_dual_v818','space_memberships?select=space_id,role&active=eq.true','spaces?select=id,slug,name']);assert.equal(nodes.space.children.length,2);
 const show=async(i)=>{nodes.space.value=sp[i].slug;ctx.current='Organigramme';ctx.generation++;return vm.runInContext('renderPersonal(sp['+i+'],generation)',ctx);};
 await show(0);assert.ok(nodes.content.textContent.includes('Camille'));assert.ok(!nodes.content.textContent.includes('Alex'));assert.equal(find(nodes.content,n=>n.tagName==='img').length,1);assert.deepEqual(find(nodes.content,n=>n.tagName==='button').map(n=>n.textContent),['Actualiser les données']);assert.ok(nodes.nav.textContent.includes('Organigramme'));
 await show(1);assert.ok(nodes.content.textContent.includes('Alex'));assert.ok(!nodes.content.textContent.includes('Camille'));assert.ok(!nodes.nav.textContent.includes('Mes forfaits'));assert.equal(find(nodes.content,n=>n.tagName==='img').length,0);
 foreign=true;await show(1);assert.ok(nodes.content.textContent.includes('incohérent'));assert.ok(!nodes.content.textContent.includes('Interdit'));foreign=false;
 let release;defer=new Promise(r=>release=r);const old=show(0);await new Promise(r=>setImmediate(r));nodes.space.value='ucrpd';ctx.generation++;nodes.content.replaceChildren();release();await old;assert.equal(nodes.content.textContent,'');defer=null;
 dual=false;nodes.space.value='bdsp';await vm.runInContext('enter()',ctx);assert.equal(nodes.space.children.length,1);
 assert.equal(vm.runInContext('v818CanRead(sp[2])',ctx),false);
 console.log('PASS : état de connexion, autorisations, navigation, lecture seule, rejet des données étrangères, réponses tardives.');
})().catch(err=>{console.error(err);process.exitCode=1;});
