'use strict';
// Mocked data deliberately include unrelated clients, sessions and tracks.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const s={id:id(1),slug:'bdsp',role:'admin'},foreign={id:id(2),slug:'ucrpd',role:'admin'};
const r={id:id(5),space_id:s.id,status:'planned',title:'Séance fictive',activity:'mantrailing',start_at:'2099-01-03T08:00:00Z',end_at:'2099-01-03T12:00:00Z',capacity:4};
const p={id:id(6),space_id:s.id,session_id:r.id,client_id:id(7),dog_id:id(8),status:'confirmed',session_deducted:false,gift_voucher_id:null,package_id:null};
const c={id:p.client_id,space_id:s.id,firstname:'Alpha',lastname:'Fictive',active:true,archived_at:null};
const dog={id:p.dog_id,client_id:c.id,name:'Flair',active:true};
const pass={id:id(9),space_id:s.id,client_id:c.id,service_id:'b7f675a9-9f72-4558-8c1c-1ff3b9095aba',active:true,remaining_sessions:1,total_sessions:5,expiry_date:'2099-01-02'};
const data={r,participants:[p],clients:[c],dogs:[dog],passes:[pass],gifts:[],tracks:[]};
const participant=(n,session,over={})=>({...p,id:id(n),session_id:session,status:'present',...over});
const sp=(n,day,over={})=>({id:id(n),space_id:s.id,title:'Fictif '+n,start_at:day+'T12:00:00Z',status:'planned',activity:'mantrailing',...over});
const sessions=[sp(10,'2099-01-02'),sp(11,'2099-01-01'),sp(12,'2099-01-04'),sp(13,'2099-01-02',{space_id:foreign.id}),sp(14,'2099-01-02',{status:'cancelled'}),sp(15,'2099-01-02',{activity:'education'})];
const participants=[participant(20,id(10)),participant(21,id(11)),participant(22,id(12)),participant(23,id(13),{space_id:foreign.id}),participant(24,id(14)),participant(25,id(15)),participant(26,id(10),{dog_id:id(99)}),participant(27,id(10),{client_id:id(98)}),participant(28,r.id)];
const tracks=[{id:id(30),participant_id:id(20),trail_number:2,distance_meters:120,result:'Dernière piste',private_notes:'NE PAS IMPRIMER'},{id:id(31),participant_id:id(20),trail_number:1,next_objectives:'Objectif valide'},{id:id(32),participant_id:id(21),trail_number:1,next_objectives:'Ancien objectif'},...participants.slice(2).map((x,i)=>({id:id(50+i),participant_id:x.id,trail_number:10,next_objectives:'INTERDIT'}))];
const calls=[];
class Element{constructor(tag,txt){this.tagName=tag;this.text=txt??'';this.children=[];this.dataset={};}append(...ns){this.children.push(...ns)}setAttribute(k,v){this[k]=v}get textContent(){return this.text+' '+this.children.map(n=>n.textContent).join(' ')}set textContent(v){this.text=String(v);this.children=[];}}
const el=(tag,txt,parent)=>{const a=new Element(tag,txt);parent?.append(a);return a;};
const button=(par,label,f)=>{const b=el('button',label,par);b.onclick=f;return b;};
const root=el('main'),w={opener:{},document:{body:el('body'),head:el('head'),createElement(tag){return el(tag)}},print(){this.printed=true}};
const ctx=vm.createContext({el,button,s,foreign,r,p,c,dog,pass,data,root,Date,Map,Set,console,v81CanManage:x=>x.role==='admin',v743Id:x=>x,v743Label:x=>x,v742Timestamp:()=> 'date fictive',window:{open:()=>w},
 v743Paged:async(t,q)=>{calls.push({t,q});return participants;},
 v743Batch:async(t,k,ids,select,scope)=>{calls.push({t,k,ids:[...ids],select,scope});return t==='sessions'?sessions:tracks;}
});
for(const f of ['preparation-v85.js','terrain-v84.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
(async()=>{
 assert.equal(run('v85State(data,p)'),'billing'); // expiry before future session
 pass.expiry_date='2099-01-04';assert.equal(run('v85State(data,p)'),'ready');
 p.dog_id=null;assert.equal(run('v85State(data,p)'),'dog');p.dog_id=dog.id;
 assert.equal(run('v85Summary(data).check'),0);assert.equal(run('v85Summary(data).pending'),1);assert.equal(run('v85Summary(data).ready'),1);
 const prev=await run('v85Previous(s,r,p)');assert.equal(prev.last.id,id(30));assert.equal(prev.goal.next_objectives,'Objectif valide');
 assert.match(calls[0].q,/space_id=eq\./);assert.ok(calls[0].q.includes('client_id=eq.'+c.id)&&calls[0].q.includes('dog_id=eq.'+dog.id)&&calls[0].q.includes('status=eq.present'));
 assert.deepEqual(calls[2].ids.sort(),[id(20),id(21)].sort());assert.ok(!calls[2].select.includes('private_notes'));
 await assert.rejects(run('v85Previous(foreign,r,p)'),/non autorisé/);
 const cards=run('(() => {const a=el("article",null,root);const f=v85Filter(root,v85Summary(data),()=>true);f.register(a,p);return a;})()');
 const filters=root.children.find(x=>x.className==='v85-filters');filters.children.find(x=>x.textContent.includes('À vérifier')).onclick();assert.equal(cards.hidden,true);filters.children.find(x=>x.textContent.includes('Tous')).onclick();assert.equal(cards.hidden,false);
 run('v85Print(data)');assert.equal(w.opener,null);assert.ok(w.document.body.textContent.includes('Alpha Fictive'));assert.ok(w.document.body.textContent.includes('Flair'));assert.ok(!w.document.body.textContent.includes('NE PAS IMPRIMER'));
 assert.ok(w.document.body.textContent.includes('Document de travail interne'));
 const dossier=fs.readFileSync('dossier-v743.js','utf8');assert.ok(dossier.includes("origin==='terrain'")&&dossier.includes('v84CanUse(s)')&&dossier.includes('← Retour à la séance')&&dossier.includes('ctx.reopen'));
 console.log('PASS: préparation par date, filtres, cloisonnement chien/client/structure, dernière piste et dernier objectif, impression interne minimale, retour au terrain.');
})().catch(e=>{console.error(e);process.exitCode=1;});
