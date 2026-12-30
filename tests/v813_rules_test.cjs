'use strict';
// Mocked UI, browser share and clipboard. No email, network, or real account.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Node{
 constructor(tag,text){this.tagName=tag;this.text=text??'';this.children=[];this.handlers={};this.hidden=false;}
 append(n){this.children.push(n);}
 setAttribute(k,v){this[k]=v;}
 addEventListener(k,v){this.handlers[k]=v;}
 focus(){this.focused=true;} select(){this.selected=true;}
}
const owner={slug:'bdsp',role:'admin',owner:true},student={slug:'bdsp',role:'client',owner:false},other={slug:'ucrpd',role:'admin',owner:true};
let current=true;const el=(tag,t,p)=>{const n=new Node(tag,t);p?.append(n);return n;};
const button=(p,t,f)=>{const n=el('button',t,p);n.handler=f;return n;};
const live=()=>current;
const clipboard=[],payloads=[];
const device={clipboard:{writeText:async url=>clipboard.push(url)}};
const ctx=vm.createContext({el,button,owner,student,other,live,device,navigator:device,v812CanUse:s=>s.slug==='bdsp'&&s.role==='admin'&&s.owner,encodeURIComponent,console});
vm.runInContext(fs.readFileSync('rules-v813.js','utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
function descendants(n){return [n,...n.children.flatMap(descendants)];}
(async()=>{
 assert.deepEqual([...run('Object.keys(v813Rules)')],['MT1','MT2','MT3','MT4','MT5','MTOP']);
 for(const k of ['MT1','MT2','MT3','MT4','MT5','MTOP']){
  const r=run('v813Rule('+JSON.stringify(k)+')');
  assert.equal(r.url,'https://alliance-mantrailing.org/brevet-'+k.toLowerCase()+'/');
  const mail=new URL(run('v813RuleEmail('+JSON.stringify(k)+')'));
  assert.equal(mail.protocol,'mailto:');assert.equal(mail.pathname,'');assert.ok(mail.searchParams.get('body').includes(r.url));
  assert.ok(mail.searchParams.get('subject').includes(r.name));
 }
 assert.equal(run('v813Rule("MTOp").name'),'MTOp');assert.equal(run('v813Rule("https://invalid.example")'),null);
 assert.equal(run('v813RuleEmail("MT6")'),null);
 const parent=el('section');ctx.parent=parent;run('v813RulesPanel(parent,owner,live)');
 const nodes=descendants(parent),links=nodes.filter(n=>n.tagName==='a');
 assert.equal(links.length,12);assert.ok(links.filter(n=>n.target==='_blank').every(n=>n.rel==='noopener noreferrer'));
 assert.ok(links.some(n=>n.href==='https://alliance-mantrailing.org/brevet-mtop/'));
 assert.equal(nodes.filter(n=>n.tagName==='button').length,6);
 await nodes.find(n=>n.tagName==='button').handler();assert.deepEqual(clipboard,['https://alliance-mantrailing.org/brevet-mt1/']);
 ctx.device={share:async p=>payloads.push(p),canShare:()=>true};
 assert.equal(await run('v813ShareRule("MT5",device,live)'),'shared');assert.equal(payloads[0].url,'https://alliance-mantrailing.org/brevet-mt5/');
 ctx.device={share:async()=>{const e=Error('annulé');e.name='AbortError';throw e},clipboard:{writeText:()=>{throw Error('must not copy')}}};
 assert.equal(await run('v813ShareRule("MT5",device,live)'),'cancelled');
 ctx.device={clipboard:{writeText:async()=>{throw Error('non autorisé')}}};
 assert.equal(await run('v813ShareRule("MT2",device,live)'),'manual');
 const denied=el('section');ctx.denied=denied;run('v813RulesPanel(denied,student,live)');run('v813RulesPanel(denied,other,live)');assert.equal(denied.children.length,0);
 current=false;assert.equal(await run('v813ShareRule("MT1",device,live)'),'unavailable');let cancelled=false;links[0].handlers.click({preventDefault:()=>cancelled=true});assert.equal(cancelled,true);
 const html=fs.readFileSync('index.html','utf8');assert.ok(html.indexOf('rules-v813.js')<html.indexOf('app.js?v='));
 const exam=fs.readFileSync('progression-v82.js','utf8');assert.ok(exam.includes('v813RuleActions(ref,s,level.value,live,true)'));
 console.log('PASS : six sources officielles, courriel sans destinataire, consultation, partage/copie, annulation et refus hors espace.');
})().catch(e=>{console.error(e);process.exitCode=1;});
