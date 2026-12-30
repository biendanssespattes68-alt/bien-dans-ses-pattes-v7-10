'use strict';
// Mocked UI/API; no production writes, private data, or credentials.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const space={id:id(1),slug:'bdsp',role:'admin'},other={id:id(2),slug:'ucrpd',role:'admin'},uid=id(3);
const cid=id(4),did=id(5),sid=id(6),pid=id(7),passid=id(8),otherDog=id(9),otherClient=id(10);
const now=Date.now(),day=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
const start=new Date(day+'T11:00:00Z').toISOString();
const r={id:sid,space_id:space.id,title:'Séance fictive',activity:'mantrailing',status:'planned',start_at:start,end_at:new Date(Date.parse(start)+7200000).toISOString(),capacity:4};
const p={id:pid,space_id:space.id,session_id:sid,client_id:cid,dog_id:null,package_id:null,gift_voucher_id:null,status:'confirmed',session_deducted:false,calendar_managed:true};
const cl={id:cid,space_id:space.id,firstname:'Élève',lastname:'Fictif',active:true,archived_at:null};
const dog={id:did,client_id:cid,name:'Flair',active:true};
const pass={id:passid,space_id:space.id,client_id:cid,service_id:'b7f675a9-9f72-4558-8c1c-1ff3b9095aba',purchase_date:'2026-01-01',total_sessions:5,remaining_sessions:3,expiry_date:'2099-01-01',active:true};
const tables={sessions:[r],session_participants:[p],clients:[cl],dogs:[dog,{id:otherDog,client_id:otherClient,name:'CHIEN INTERDIT',active:true}],packages:[pass],gift_vouchers:[],training_records:[]};
class Element{constructor(tag,txt){this.tagName=tag;this.text=txt??'';this.children=[];this.dataset={};this.value='';this.parent=null;this.className='';}append(...ns){for(const n of ns){n.parent=this;this.children.push(n);}}replaceChildren(){for(const n of this.children)n.parent=null;this.children=[];this.text='';}get isConnected(){return this.root||!!this.parent?.isConnected;}get textContent(){return this.text+' '+this.children.map(n=>n.textContent).join(' ');}setAttribute(){}}
const el=(tag,txt,parent)=>{const n=new Element(tag,txt);parent?.append(n);return n};
const button=(par,label,f)=>{const b=el('button',label,par);b.onclick=f;return b};
const field=(par,label,val)=>{const n=el('input',null,el('label',label,par));n.value=val??'';return n};
const select=(par,label,items)=>{const n=el('select',null,el('label',label,par));for(const [v,t] of items){const o=el('option',t,n);o.value=v;}return n};
const find=(root,pred)=>pred(root)?root:root.children.map(n=>find(n,pred)).find(Boolean);
const root=el('main');root.root=true;
const writes=[],notices=[];
const clone=x=>JSON.parse(JSON.stringify(x));
const ctx=vm.createContext({el,button,field,select,root,space,other,r,p,cl,dog,pass,day,uid,Date,console,session:{user:{id:uid}},current:'Mode terrain',generation:1,busy:false,modules:['','','','','Suivi pédagogique'],render:()=>{},v81CanManage:s=>s.role==='admin',v743Live:(s,g,u)=>s.id===space.id&&g===ctx.generation&&u===uid,v743Id:x=>x,v743Label:x=>x,v743Badge:(a,b)=>el('span',b,a),
 formFields:(parent,defs,vals)=>{const inputs={};for(const [k,l] of defs)inputs[k]=field(parent,l,vals[k]);const get=()=>Object.fromEntries(defs.map(([k,l,t])=>[k,inputs[k].value===''?null:t==='number'?Number(inputs[k].value):inputs[k].value]));return get;},notice:x=>notices.push(x),confirm:()=>true,
 v743Paged:async(t,q)=>clone(tables[t].filter(x=>x.space_id===space.id&&(!q.includes('id=eq.'+sid)||x.id===sid||x.session_id===sid))),
 v743Batch:async(t,k,ids,fields,scope)=>clone(tables[t].filter(x=>ids.includes(x[k])&&(!scope||x.space_id===space.id))),
 api:async(path,method,payload)=>{writes.push({path,method,payload:clone(payload)});if(method==='PATCH'){assert.ok(path.includes('space_id=eq.'+space.id)&&path.includes('session_id=eq.'+sid)&&path.includes('id=eq.'+pid));Object.assign(p,payload);return [clone(p)];}if(path==='rpc/regularize_bdsp_mantrailing_v89'){assert.equal(payload.p_participant_id,pid);assert.equal(payload.p_package_id,passid);assert.equal(payload.p_expected_status,p.status);assert.equal(payload.p_expected_remaining,pass.remaining_sessions);p.status='present';p.session_deducted=true;p.package_id=passid;pass.remaining_sessions--;return true;}if(path==='rpc/validate_bdsp_attendance'){assert.equal(payload.p_participant_id,pid);if(payload.p_mode==='package'){assert.equal(payload.p_reference_id,passid);p.status='present';p.session_deducted=true;p.package_id=passid;pass.remaining_sessions--;}return true;}if(path==='training_records'){assert.equal(payload.participant_id,pid);assert.equal(payload.instructor_id,uid);const t={id:id(50),...payload};tables.training_records.push(t);return [clone(t)];}throw Error('Unexpected API');}
});
for(const file of ['preparation-v85.js','terrain-v84.js','finance-v87.js','admin-v89.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
const btn=t=>find(root,n=>n.tagName==='button'&&n.textContent.includes(t));
const load=async()=>{root.replaceChildren();await run('v84Terrain(root,space,generation)');};
(async()=>{
 assert.equal(run('v84CanUse(other)'),false);
 assert.equal(run('v84CanAssociate(r,p,cl)'),true);
 assert.equal(run('v84Started({...r,start_at:"2099-01-01T10:00:00Z"})'),false);
 assert.equal(run('v84ValidPass({...pass,remaining_sessions:0},cl)'),false);
 assert.equal(run('v84ValidPass({...pass,expiry_date:"2000-01-01"},cl)'),false);
 assert.equal(run('v84Day("2026-12-29T23:30:00Z")'),'2026-12-30');
 // Future session today: identity can be associated but no attendance can be charged.
 r.start_at=new Date(now+3600000).toISOString();r.end_at=new Date(now+7200000).toISOString();
 // Test date if close to midnight, open via explicit session date.
 run('v84Selection={user:uid,space:space.id,day:v84Day(r.start_at),id:r.id}');
 await load();assert.equal(writes.length,0);assert.ok(root.textContent.includes('Chien non associé'));assert.ok(!root.textContent.includes('CHIEN INTERDIT'));
 assert.equal(btn('Présent · Pass'),undefined);
 assert.ok(root.textContent.includes('Chien à associer / vérifier'));
 const choice=find(root,n=>n.tagName==='select');assert.equal(choice.value,did);assert.ok(root.textContent.includes('seul chien actif'));
 await btn('Confirmer le binôme').onclick();assert.equal(writes.length,1);assert.deepEqual(writes[0].payload,{dog_id:did});assert.ok(writes[0].path.includes('dog_id=is.null'));assert.equal(pass.remaining_sessions,3);assert.ok(root.textContent.includes('Élève Fictif & Flair'));assert.ok(root.textContent.includes('Prêt à valider'));
 // Same session is now started; the RPC, not a balance PATCH, does the charging.
 r.start_at=new Date(now-300000).toISOString();r.end_at=new Date(now+3600000).toISOString();
 run('v84Selection={user:uid,space:space.id,day:v84Day(r.start_at),id:r.id}');
 await load();const debit=btn('Présent · Pass Pisteur');assert.ok(debit);await debit.onclick();assert.equal(writes.length,2);assert.equal(writes[1].path,'rpc/regularize_bdsp_mantrailing_v89');assert.equal(pass.remaining_sessions,2);assert.equal(btn('Présent · Pass'),undefined);
 assert.ok(root.textContent.includes('Forfait décompté'));assert.ok(root.textContent.includes('2 / 5'));
 // A stale repeat of the old button must never issue a second RPC.
 await debit.onclick();assert.equal(writes.length,2);
 const form=find(root,n=>n.tagName==='details');assert.ok(form);const distance=find(form,n=>n.tagName==='label'&&n.textContent.includes('Distance (m)'));distance.children[0].value='150';
 await btn('Enregistrer la piste').onclick();assert.equal(writes.length,3);assert.equal(writes[2].path,'training_records');assert.equal(writes[2].payload.distance_meters,150);assert.equal(pass.remaining_sessions,2);assert.equal(writes[2].payload.training_date,run('v84Day(r.start_at)'));assert.ok(root.textContent.includes('Piste 1'));
 assert.throws(()=>run('v84TrailData({trail_number:1,distance_meters:3},r,p,uid,[{participant_id:p.id,trail_number:1}])'),/existe déjà/);
 assert.throws(()=>run('v84TrailData({trail_number:2,distance_meters:-2},r,p,uid,[])'),/Vérifie/);
 // A late entry on a session that took place before the package expired.
 const oldDay=run('v84Shift(v84Day(),-10)');
 r.start_at=new Date(oldDay+'T10:00:00Z').toISOString();r.end_at=new Date(Date.parse(r.start_at)+3600000).toISOString();
 pass.purchase_date=run('v84Shift(v84Day(),-30)');pass.expiry_date=run('v84Shift(v84Day(),-5)');
 p.status='present';p.package_id=null;p.session_deducted=false;
 assert.equal(run('v84ValidPass(pass,cl)'),false);
 assert.equal(run('v84ValidPass(pass,cl,v84Day(r.start_at))'),true);
 assert.equal(run('v84ValidPass({...pass,purchase_date:v84Day()},cl,v84Day(r.start_at))'),false);
 assert.equal(run('v89EligiblePresent(r,p,cl,dog)'),true);
 run('v84Selection={user:uid,space:space.id,day:v84Day(r.start_at),id:r.id}');
 await load();const catchup=btn('Régulariser · Pass Pisteur');assert.ok(catchup);
 await catchup.onclick();assert.equal(writes.length,4);assert.equal(writes[3].path,'rpc/regularize_bdsp_mantrailing_v89');assert.equal(writes[3].payload.p_expected_status,'present');assert.equal(pass.remaining_sessions,1);
 await catchup.onclick();assert.equal(writes.length,4);
 assert.equal(run('v89EligiblePresent(r,p,cl,dog)'),false);
 assert.equal(run('v89ReviewSessions([r],[p]).length'),0);
 assert.equal(run('v89ReviewSessions([r],[{...p,session_deducted:false,package_id:null}]).length'),1);
 assert.equal(run('v89ReviewSessions([r],[{...p,session_deducted:false,package_id:null,gift_voucher_id:"gift"}]).length'),0);
 assert.match(fs.readFileSync('index.html','utf8'),/terrain-v84\.js\?v=\d+[\s\S]*app\.js\?v=\d+/);
 console.log('PASS: mode terrain, date Paris, séparation structure/chien, association explicite, blocage avant séance, RPC unique, piste sans décompte et rejet doublon.');
})().catch(e=>{console.error(e);process.exitCode=1;});
