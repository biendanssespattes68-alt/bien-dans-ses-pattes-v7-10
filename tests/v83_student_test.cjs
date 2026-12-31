'use strict';
// Functional DOM/API simulation with deliberately mixed structures and fictitious data.
// All network and file actions are mocked; no real records or credentials are used.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const [user,client,foreignClient,spaceId,foreignSpace,dog,dog2,foreignDog,personId,cert,otherCert,packageId,sessionId]=Array.from({length:13},(_,i)=>id(i+1));
class Element {
 constructor(tag,txt){this.tagName=tag;this.text=txt==null?'':String(txt);this.children=[];this.parent=null;this.className='';this.dataset={};this.attributes={};this.value='';this.events={};this.open=false;this.classList={add:(...args)=>{this.className=[...new Set([...this.className.split(/\s+/).filter(Boolean),...args])].join(' ')}};}
 get isConnected(){return this.root||!!this.parent?.isConnected}
 get textContent(){return this.text+this.children.map(n=>n.textContent).join(' ')}
 set textContent(value){this.replaceChildren();this.text=String(value)}
 append(...children){for(const node of children){node.parent=this;this.children.push(node)}}
 replaceChildren(...children){for(const c of this.children)c.parent=null;this.children=[];this.text='';this.append(...children)}
 setAttribute(name,val){this.attributes[name]=String(val)}
 addEventListener(name,fn){this.events[name]=fn}
}
const el=(tag,txt,parent)=>{const e=new Element(tag,txt);if(parent)parent.append(e);return e;};
const button=(parent,label,fn)=>{const e=el('button',label,parent);e.onclick=fn;return e};
const select=(parent,label,items)=>{const l=el('label',label,parent),e=el('select',null,l);e.value=items[0]?.[0]??'';for(const [v,t] of items){const o=el('option',t,e);o.value=v}return e;};
const field=(parent,label,val)=>{const e=el('input',null,el('label',label,parent));e.value=val||'';return e;};
const node=(root,predicate)=>{if(predicate(root))return root;for(const c of root.children){const found=node(c,predicate);if(found)return found}};
const all=(root,predicate)=>[...(predicate(root)?[root]:[]),...root.children.flatMap(n=>all(n,predicate))];
const root=el('main');root.root=true;
const space={id:spaceId,name:'Bien dans ses pattes',slug:'bdsp',role:'client'},other={id:foreignSpace,name:'UCRPD Grand Est',slug:'ucrpd',role:'client'};
let selected='bdsp',calls=[],reads=[],downloads=[],editors=[],navigations=[],failPackage=false,delayTraining=null;
const profiles=[{client_id:client,structure:space.name,firstname:'Alice',lastname:'Fictive',email:'alice@example.invalid',phone:'00000000'},{client_id:foreignClient,structure:other.name,firstname:'Autre profil',email:'autre@example.invalid'}];
const now=Date.now(),dateAhead=delta=>new Date(now+delta*3600000).toISOString();
const appt=(title,start,end,status='confirmed',session_status='planned',structure=space.name)=>({participant_id:id(90),session_id:sessionId,title,structure,start_at:dateAhead(start),end_at:dateAhead(end),booking_status:status,session_status,dog_name:'Flair',location:status==='confirmed'?'Lieu fictif':null,meeting_instructions:status==='confirmed'?'Consigne simulée':null});
const rows={
 get_my_dogs:[{client_id:client,dog_id:dog,name:'Flair',breed:'Beauceron',mantrailing_level:'MT1'},{client_id:client,dog_id:dog2,name:'Plume',breed:'Croisé'},{client_id:foreignClient,dog_id:foreignDog,name:'CHIEN INTERDIT'}],
 get_my_appointments:[appt('Séance future',24,28),appt('Réservation en attente',48,52,'pending'),appt('Séance passée',-10,-9),appt('Annulée à masquer',25,27,'confirmed','cancelled'),appt('AUTRE AGENDA',26,28,'confirmed','planned',other.name),appt('Présence annulée',30,34,'cancelled')],
 get_my_packages:[{client_id:client,package_id:packageId,service_name:'Pass Fictif',purchase_date:'2026-01-01',expiry_date:'2099-01-01',total_sessions:5,used_sessions:3,remaining_sessions:2,active:true},{client_id:foreignClient,package_id:id(50),service_name:'FORFAIT INTERDIT',active:true}],
 get_my_certifications_v742:[{space_id:spaceId,client_id:client,certification_id:cert,dog_id:dog,certification_name:'Certificat fictif',result:'passed',has_pdf:true,exam_date:'2026-05-01',issuing_organization:'EMP'},{space_id:spaceId,client_id:client,certification_id:id(51),dog_id:dog2,certification_name:'Certificat sans fichier',result:'passed',has_pdf:false},{space_id:spaceId,client_id:client,certification_id:id(52),dog_id:dog,certification_name:'Examen prévu',result:'planned',has_pdf:true},{space_id:foreignSpace,client_id:foreignClient,certification_id:otherCert,certification_name:'CERTIFICAT INTERDIT',result:'passed',has_pdf:true}],
 get_my_training_v82:[{id:id(60),space_id:spaceId,client_id:client,dog_id:dog,dog_name:'Flair',session_id:sessionId,training_date:'2026-04-01',trail_number:1,distance_meters:200,duration_seconds:60,instructor_feedback:'Bravo fictif',next_objectives:'Objectif fictif'},{id:id(61),space_id:foreignSpace,client_id:foreignClient,training_date:'2026-05-01',next_objectives:'OBJECTIF INTERDIT'}],
 get_package_history_v742:[{action:'deduction',recorded_at:'2026-12-29T14:05:00Z',before_remaining:3,after_remaining:2,session_title:'Décompte fictif'}]
};
const stageEntry={id:id(101),stage_id:id(102),space_id:spaceId,client_id:client,status:'present'};
const stageDoc={id:id(103),participant_id:stageEntry.id,stage_id:stageEntry.stage_id,space_id:spaceId,stage_title:'Stage signé fictif',stage_start:dateAhead(-96),stage_end:dateAhead(-60),participant_name:'Alice Fictive',dog_name:'Flair',signed_at:dateAhead(-20),document_kind:'certificat'};
const ctx=vm.createContext({el,button,field,select,v743ValidId:x=>/^[-a-f0-9]{36}$/.test(x||''),v743Id:x=>x,v743Batch:async(table,key,ids,select,scope)=>{
 assert.equal(scope,'space_id=eq.'+spaceId);assert.ok(ids.includes(table==='stage_participants_v829'?client:stageEntry.id));
 return table==='stage_participants_v829'?[stageEntry,{...stageEntry,id:id(104),client_id:foreignClient}]:[stageDoc,{...stageDoc,id:id(105),participant_id:id(104),stage_title:'STAGE INTERDIT'}];
 },window:{scrollTo(){}},session:{user:{id:user}},generation:1,Date,Set,Map,console,URL:{createObjectURL:()=> 'blob:fictif',revokeObjectURL(){}},$:()=>({value:selected}),current:'Mon profil',render:()=>navigations.push(ctx.current),v743Line:(p,label,value)=>{if(value!=null&&value!=='')el('p',label+': '+value,p)},root,space,other,profiles,api:async(path,method,payload)=>{
 const name=path.replace('rpc/','');calls.push({name,method,payload});
 if(name==='get_my_packages'&&failPackage)throw Error('Mock failure');
 if(name==='get_my_training_v82'&&delayTraining)await delayTraining;
 if(name==='get_profile_photo_targets_v8')return [{kind:'person',target_id:personId,display_name:'Alice',photo_path:'persons/'+personId+'/photo.jpg'},{kind:'dog',target_id:dog,display_name:'Flair',photo_path:'dogs/'+dog+'/photo.jpg'},{kind:'dog',target_id:foreignDog,display_name:'Interdit',photo_path:'dogs/'+foreignDog+'/photo.jpg'}];
 return rows[name]||[];
},fakePhoto:async(target,path)=>{reads.push({target:target.target_id,path});return{type:'image/jpeg'}},fakeDownload:async(s,row,openPdf)=>{downloads.push({space:s.id,id:row.certification_id,openPdf})},fakeEditor:(parent,s,clientId,g)=>{editors.push({space:s.id,clientId,g})}});
for(const file of ['student-v742.js','signature-v8.js','progression-v82.js','student-v83.js','trails-v824.js','stages-v829.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
vm.runInContext('v8PhotoRequest=fakePhoto;v742Download=fakeDownload;v8PhotoPanel=fakeEditor',ctx);
const renderHome=()=>vm.runInContext('v83RenderHome(root,space,profiles,generation)',ctx);
(async()=>{
 assert.equal(await renderHome(),true);
 for(const text of ['Bonjour Alice','Flair','Plume','Séance future','Réservation en attente','Pass Fictif','Certificat fictif','Certificat sans fichier','Examen prévu','Objectif fictif','Bravo fictif','Stage signé fictif','Attestation de participation'])assert.ok(root.textContent.includes(text),text);
 for(const text of ['AUTRE AGENDA','CHIEN INTERDIT','FORFAIT INTERDIT','CERTIFICAT INTERDIT','OBJECTIF INTERDIT','Séance passée','Annulée à masquer','Présence annulée','autre@example.invalid','STAGE INTERDIT'])assert.ok(!root.textContent.includes(text),text);
 assert.equal(all(root,e=>e.tagName==='button'&&e.textContent==='Télécharger le PDF').length,1);
 await node(root,e=>e.tagName==='button'&&e.textContent==='Télécharger le PDF').onclick();assert.deepEqual(downloads,[{space:spaceId,id:cert,openPdf:undefined}]);
 assert.equal(reads.length,2);assert.ok(reads.every(r=>r.target===dog||r.target===personId));
 assert.deepEqual(editors,[]);const photos=node(root,e=>e.className==='v83-edit-photos');photos.open=true;photos.events.toggle();photos.events.toggle();assert.deepEqual(editors,[{space:spaceId,clientId:client,g:1}]);
 const history=node(root,e=>e.className==='v742-history');history.open=true;await history.events.toggle();await new Promise(r=>setImmediate(r));assert.ok(root.textContent.includes('Décompte fictif'));assert.ok(root.textContent.includes('29/12/2026 15:05'));
 const certLink=node(root,e=>e.tagName==='button'&&e.textContent==='Mes certificats');await certLink.onclick();assert.deepEqual(navigations,['Mes certificats']);
 assert.ok(calls.filter(c=>['get_my_certifications_v742','get_my_training_v82'].includes(c.name)).every(c=>c.payload.p_space_id===spaceId));
 // Partial failures do not hide other modules and a retry is localized.
 root.replaceChildren();ctx.generation++;failPackage=true;assert.equal(await renderHome(),false);
 assert.ok(root.textContent.includes('Certificat fictif'));assert.ok(root.textContent.includes('Cette rubrique est temporairement indisponible.'));
 failPackage=false;await node(root,e=>e.tagName==='button'&&e.textContent==='Réessayer').onclick();assert.ok(root.textContent.includes('Pass Fictif'));
 // Independent structure: no financial query and no BDSP data.
 const count=calls.length;root.replaceChildren();selected='ucrpd';ctx.generation++;
 assert.equal(await vm.runInContext('v83RenderHome(root,other,profiles,generation)',ctx),true);
 assert.ok(!root.textContent.includes('Pass Fictif'));assert.ok(!root.textContent.includes('Certificat fictif'));assert.ok(!root.textContent.includes('Stage signé fictif'));assert.ok(!calls.slice(count).some(c=>c.name==='get_my_packages'));
 // Delayed former data must not be appended after leaving a space.
 root.replaceChildren();selected='bdsp';ctx.generation++;let release;delayTraining=new Promise(r=>release=r);const old=renderHome();
 await new Promise(r=>setImmediate(r));ctx.generation++;selected='ucrpd';root.replaceChildren();release();assert.equal(await old,false);assert.equal(root.textContent,'');
 assert.match(vm.runInContext('v83TimeRange("2026-12-29T14:00:00Z","2026-12-29T15:00:00Z")',ctx),/15:00 – 16:00/);
 const index=fs.readFileSync('index.html','utf8');assert.ok(index.indexOf('student-v83.js')<index.indexOf('app.js?v='));
 console.log('PASS: espace élève consolidé, tri des séances, photos privées et édition différée, PDF direct, historique Paris, isolation multi-structure, panne partielle, reprise et réponse obsolète.');
})().catch(err=>{console.error(err);process.exitCode=1;});
