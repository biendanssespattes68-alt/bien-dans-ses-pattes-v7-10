'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let calls=0,notices=[],logout=0,stored=new Map(),nextFail=false,networkFail=false;
const scope={value:'bdsp'},uid='fake-user',now=()=>Date.now()/1000;
let lock=Promise.resolve();
const ctx=vm.createContext({console,Date,Map,JSON,Number,session:{user:{id:uid},access_token:'access',refresh_token:'refresh',expires_at:now()-1},names:{bdsp:'BDSP'},$:()=>scope,
 window:{addEventListener(){}},navigator:{locks:{request:(key,fn)=>{const q=lock.then(fn);lock=q.catch(()=>{});return q;}}},localStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
 notice:s=>notices.push(s),login(){logout++;ctx.session=null;},enter:async()=>{},request:async(path,method,body)=>{if(path==='/auth/v1/user')return {id:uid};calls++;if(networkFail)throw Error('network');if(nextFail)throw Object.assign(Error('invalid'),{httpStatus:400});assert.equal(body.refresh_token,'refresh');return {user:{id:uid},access_token:'rotated',refresh_token:'rotated-refresh',expires_in:3600};}});
vm.runInContext(fs.readFileSync('session-v821.js','utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
(async()=>{
 assert.equal(run('v821Read()'),null);
 run('v821Trusted=true;v821Until=Date.now()+v821Lifetime;v821Persist()');
 assert.equal(run('v821Read().uid'),uid);assert.ok(!stored.values().next().value.includes('password'));
 await Promise.all([run('v821Ensure()'),run('v821Ensure()'),run('v821Ensure()')]);assert.equal(calls,1);assert.equal(run('v821Read().refresh_token'),'rotated-refresh');
 run('session=null;v821Trusted=false;');assert.equal(await run('v821Restore()'),true);assert.equal(run('session.user.id'),uid);assert.equal(calls,1);
 ctx.s={id:'space',slug:'bdsp',role:'admin'};await run('v821AutoSet(s,true)');assert.equal(run('v821AutoScope(s)'),true);assert.equal(run('v821AutoScope({...s,id:"wrong"})'),false);
 run('v821Forget()');assert.equal(run('v821Read()'),null);assert.equal(run('v821AutoScope(s)'),false);
 run('session={user:{id:"fake-user"},access_token:"access",refresh_token:"refresh",expires_at:Date.now()/1000-1};v821Trusted=true;v821Until=Date.now()+v821Lifetime;v821Persist()');
 networkFail=true;await assert.rejects(run('v821Ensure()'),/network/);assert.ok(run('v821Read()'));networkFail=false;
 nextFail=true;await assert.rejects(run('v821Ensure()'),/invalid/);assert.equal(run('v821Read()'),null);assert.equal(logout,1);
 console.log('PASS : opt-in, token rotation single flight, restore, scope, logout, network failure and invalid token.');
})().catch(e=>{console.error(e);process.exitCode=1;});
