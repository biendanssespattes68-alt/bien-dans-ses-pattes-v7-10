const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const space={id:uuid(1),slug:'bdsp',role:'admin'},owner=uuid(99);
class Element {
 constructor(tag,txt){this.tagName=tag;this.textContent=txt??'';this.children=[];this.parent=null;this.hidden=false;this.disabled=false;this.dataset={};this.attributes={};this.value='';}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 replaceChildren(...nodes){for(const child of this.children)child.parent=null;this.children=[];this.append(...nodes);}
 get isConnected(){return this.root===true||!!this.parent?.isConnected;}
 setAttribute(key,v){this.attributes[key]=v;}
}
const root=new Element('main');root.root=true;const c=new Element('section');root.append(c);const selectSpace={value:'bdsp'};
const rows=[
 {id:uuid(2),space_id:space.id,firstname:'Élise',lastname:'Fictive',email:'a@example.invalid',status:'already_linked'},
 {id:uuid(3),space_id:space.id,firstname:'Benoît',lastname:'Fictif',email:'b@example.invalid',status:'invitation_required'},
 {id:uuid(4),space_id:space.id,firstname:'Céline',lastname:'Fictive',status:'registration_required'},
 {id:uuid(5),space_id:space.id,firstname:'Denis',lastname:'Fictif',status:'inactive'}
];
const desc=(el,p)=>[...el.children.flatMap(n=>[...(p(n)?[n]:[]),...desc(n,p)])];
const find=(el,label)=>desc(el,n=>n.tagName==='button'&&n.textContent===label)[0];
const calls=[];let confirmed=false,preview='invitation_required',notice='';
const context={URL,Date,console,location:{href:'https://example.invalid/index.html'},navigator:{clipboard:{writeText:async()=>{}}},v743Owner:owner,session:{user:{id:owner}},generation:1,current:'Comptes élèves',busy:false,modules:['Tableau de bord','Clients et chiens'],v742Uuid:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,c,space,rows,clearTimeout,setTimeout,confirm:()=>confirmed,$:id=>id==='space'?selectSpace:null,notice:s=>notice=s,
 el:(tag,txt,parent)=>{const n=new Element(tag,txt);if(parent)parent.append(n);return n;},
 api:async(path,method,body)=>{calls.push({path,method,body});if(path==='rpc/get_client_account_registry_v81'){assert.equal(body.p_space_id,space.id);return rows;}if(path==='rpc/prepare_client_account')return {};throw Error(path);},
 request:async(path,method,body)=>{calls.push({path,method,body});if(body.mode==='preview')return {status:preview,invited_at:preview==='confirmation_pending'?'2026-12-29T11:00:00Z':null,retry_after_seconds:0};if(body.mode==='activate'){preview='confirmation_pending';rows[1].status=preview;return {status:'invitation_sent',message:'Invitation envoyée'};}throw Error(body.mode);},
 v742Timestamp:x=>x,v743Line:(p,label,val)=>{const n=new Element('p',label+': '+val);p.append(n);},
 render:async()=>{},searchSelect:()=>{},moduleLabel:x=>x
};
context.button=(parent,label,fn)=>{const n=context.el('button',label,parent);n.onclick=async()=>{if(context.busy)return;context.busy=true;n.disabled=true;try{await fn()}finally{context.busy=false;n.disabled=false;}};return n;};
context.field=(parent,label)=>context.el('input',label,parent);
context.select=(parent,label,items)=>{let n=context.el('select',label,parent);n.value=items[0][0];return n;};
vm.createContext(context);
const source=fs.readFileSync('app.js','utf8');
vm.runInContext(source.slice(source.indexOf('function accountControls('),source.indexOf('// V7.41 — registre')),context);
vm.runInContext(fs.readFileSync('accounts-v81.js','utf8'),context);
(async()=>{
 assert.equal(vm.runInContext('v81CanManage(space)',context),true);
 assert.equal(vm.runInContext('v81CanManage({...space,role:"client"})',context),false);
 context.session.user.id=uuid(98);assert.equal(vm.runInContext('v81CanManage(space)',context),false);context.session.user.id=owner;
 assert.equal(vm.runInContext('v81AccountTally(rows).all',context),3);
 assert.equal(vm.runInContext('v81FilterAccounts(rows,"all","elise").length',context),1);
 assert.equal(vm.runInContext('v81FilterAccounts(rows,"inactive","").length',context),1);
 assert.throws(()=>vm.runInContext('v81RegistryRows([{...rows[0],space_id:"foreign"}],space.id)',context),/incohérente/);
 assert.throws(()=>vm.runInContext('v81RegistryRows([rows[0],rows[0]],space.id)',context),/incohérente/);
 await vm.runInContext('v81AccountRegistry(c,space,1)',context);
 assert.equal(calls.length,1);assert.equal(desc(c,e=>e.tagName==='article').length,3);
 assert.equal(desc(c,e=>e.tagName==='button'&&e.textContent==='Gérer le compte').length,1);
 await find(c,'Gérer le compte').onclick();assert.equal(calls.length,1);
 await find(c,'Vérifier le compte').onclick();assert.equal(calls.filter(x=>x.body?.mode==='preview').length,1);assert.equal(calls.filter(x=>x.body?.mode==='activate').length,0);
 await find(c,'Envoyer une invitation').onclick();assert.equal(calls.filter(x=>x.body?.mode==='activate').length,0);
 confirmed=true;await find(c,'Envoyer une invitation').onclick();assert.equal(calls.filter(x=>x.body?.mode==='activate').length,1);
 assert.equal(calls.filter(x=>x.path==='rpc/get_client_account_registry_v81').length,2);
 assert.ok(desc(c,e=>e.textContent==='Confirmation en attente').length);
 const input=desc(c,e=>e.tagName==='input')[0];input.value='elise';input.oninput();assert.equal(desc(c,e=>e.tagName==='article').length,1);
 assert.equal(desc(c,e=>e.tagName==='h3')[0].textContent,'Élise Fictive');
 context.generation++;const before=calls.length;input.oninput();assert.equal(calls.length,before);
 assert.ok(fs.readFileSync('index.html','utf8').includes('accounts-v81.js?v=8100'));
 console.log('PASS: registry owner gate, scope, status groups, accents, filtering, preview only, cancelled confirmation, confirmed mock action, refresh, stale context.');
})().catch(e=>{console.error(e);process.exitCode=1;});
