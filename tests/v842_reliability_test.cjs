'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const calls=[],nav={onLine:true};let response={ok:true,status:200,text:async()=> '[]'},fail=false,bodyFail=false;
const c=vm.createContext({navigator:nav,document:{getElementById:()=>null},window:{addEventListener(){}},setTimeout,clearTimeout,AbortController,fetch:async(url,opts)=>{calls.push({url,method:opts.method});if(fail)throw Error('interrupted');return {...response,text:async()=>{if(bodyFail)throw Error('body lost');return '[]';}};}});
vm.runInContext(fs.readFileSync('reliability-v842.js','utf8'),c);const run=x=>vm.runInContext(x,c);
async function runTests(){
 nav.onLine=false;await assert.rejects(run("v842Fetch('fixture',{method:'POST'})"),e=>e.v842Kind==='offline');assert.equal(calls.length,0);assert.equal(run('v842Network'),'offline');
 nav.onLine=true;await run("v842Fetch('fixture',{method:'GET'})");assert.equal(run('v842Network'),'restored');
 fail=true;await assert.rejects(run("v842Fetch('fixture',{method:'GET'})"),e=>e.v842Kind==='read');await assert.rejects(run("v842Fetch('fixture',{method:'POST'})"),e=>e.v842Kind==='uncertain');assert.equal(calls.length,3);
 fail=false;bodyFail=true;await assert.rejects(run("v842Fetch('fixture',{method:'PATCH'})"),e=>e.v842Kind==='uncertain');bodyFail=false;
 response={ok:false,status:503};await assert.rejects(run("v842Fetch('fixture',{method:'POST'})"),e=>e.v842Kind==='uncertain'&&e.httpStatus===503);assert.equal(calls.length,5);
 response={ok:false,status:400};assert.equal((await run("v842Fetch('fixture',{method:'POST'})")).response.status,400);
 response={ok:true,status:200};await run("v842Fetch('fixture',{method:'GET'})");assert.equal(run('v842Network'),'restored');
 const mk=v=>({value:v,events:{},addEventListener(k,f){this.events[k]=f;}});
 c.first=mk(''),c.second=mk(''),c.third=mk(''),c.fourth=mk('');
 run("const drafts=v842DraftBook();drafts.bind('session|one',{note:first})");c.first.value='Brouillon fictif';c.first.events.input();
 assert.equal(run("drafts.bind('session|two',{note:second})"),false);assert.equal(c.second.value,'');
 assert.equal(run("drafts.bind('session|one',{note:third})"),true);assert.equal(c.third.value,'Brouillon fictif');
 run("drafts.clear('session|one')");assert.equal(run("drafts.bind('session|one',{note:fourth})"),false);assert.equal(c.fourth.value,'');
 assert.equal(run("v842DraftBook().bind('session|one',{note:second})"),false);
 console.log('PASS : blocage hors ligne, erreurs lecture/écriture, absence de renvoi, état réseau et brouillons isolés en mémoire.');
}
runTests().catch(e=>{console.error(e);process.exitCode=1;});
