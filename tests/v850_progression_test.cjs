const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
class Node {
 constructor(tag,text=''){this.tag=tag;this.text=text||'';this.children=[];this.dataset={};this.events={};this.parentElement=null;this.value='';this.className='';this.attributes={};}
 append(n){n.parentElement=this;this.children.push(n);}
 insertBefore(n,b){this.children.splice(this.children.indexOf(n),1);this.children.splice(this.children.indexOf(b),0,n);n.parentElement=this;}
 replaceChildren(){for(const n of this.children)n.parentElement=null;this.children=[];this.text='';}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,f){this.events[k]=f;}
 get isConnected(){return this.tag==='root'||!!this.parentElement?.isConnected;}
 set textContent(t){this.text=t;this.children=[];} get textContent(){return this.text+this.children.map(n=>n.textContent).join(' ');}
 find(f){return f(this)?this:this.children.map(n=>n.find(f)).find(Boolean);}
}
const root=new Node('root'),el=(tag,txt,parent)=>{const n=new Node(tag,txt);if(parent)parent.append(n);return n;};
const select=(parent,label,items)=>{const l=el('label',label,parent),s=el('select','',l);s.value=items[0][0];for(const [v,t] of items){const n=el('option',t,s);n.value=v;}return s;};
const context=vm.createContext({el,select,root,console});
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../evaluations-v849.js'),'utf8'),context);
const result=expr=>vm.runInContext(expr,context);
const comparison=result("v850Comparison('traceur',['A','A','NO','NA','EC','A','EC','NA','NO','A'],['A','NO','A','A','EC','NA','NA','EC','NO','A'])");
assert.equal(comparison[0].change,'Acquis aux deux dates');
assert.equal(comparison[1].critical,true);assert.equal(comparison[1].change,'Non observé à la dernière date');
assert.equal(comparison[2].change,'Observé à la dernière date, pas au point de comparaison');assert.equal(comparison[5].change,'Acquis antérieur à reconfirmer');assert.equal(comparison[6].change,'Appréciation différente');
assert.throws(()=>result("v850Comparison('traceur',['A'],['A'])"));
assert.throws(()=>result("v850Comparison('traceur',Array(10).fill('BAD'),Array(10).fill('A'))"));
result("v850Longitudinal(root,{course:'traceur'},[],()=>true)");assert.equal(root.children.length,0);
result("v850Longitudinal(root,{course:'traceur'},[{id:'1'}],()=>true)");assert.match(root.textContent,/deuxième observation/);root.replaceChildren();
result(`let enabled=true; const a={id:'1',observed_on:'2026-09-01',created_at:'2026-09-01T10:00:00Z',theory:'EC',ratings:Array(10).fill('NA')}, b={...a,id:'2',observed_on:'2026-10-01',ratings:Array(10).fill('A')},c={...a,id:'3',observed_on:'2026-11-01',theory:'A',ratings:['A','NO','A','A','A','NA','A','A','A','A']};v850Longitudinal(root,{course:'traceur'},[c,b,a],()=>enabled)`);
const selectBase=root.find(n=>n.attributes['aria-label']==='Comparer à'),filter=root.find(n=>n.attributes['aria-label']==='Afficher'),grid=root.find(n=>n.className==='v850-comparison');
assert.equal(selectBase.value,'1');assert.equal(grid.children.length,10);
assert.match(root.textContent,/0\/10 → 8\/10/);assert.match(root.textContent,/1 critère\(s\) critique\(s\)/);
selectBase.value='2';selectBase.events.change();assert.match(root.textContent,/10\/10 → 8\/10/);
filter.value='critical';filter.events.change();assert.equal(grid.children.length,3);assert.ok(grid.children.every(n=>n.dataset.critical==='true'));
filter.value='recheck';filter.events.change();assert.equal(grid.children.length,1);assert.match(grid.textContent,/Acquis antérieur à reconfirmer/);
filter.value='unobserved';filter.events.change();assert.equal(grid.children.length,1);assert.match(grid.textContent,/Non observé à la dernière date/);
result('enabled=false');filter.value='all';filter.events.change();assert.equal(grid.children.length,1);
root.replaceChildren();result('enabled=true');filter.events.change();assert.equal(root.children.length,0);
console.log('PASS longitudinal: comparison, NO semantics, baseline, filters, critical criteria, inactive context, detached view');
