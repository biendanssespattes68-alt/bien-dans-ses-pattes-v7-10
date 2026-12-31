const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{stripTypeScriptTypes}=require('node:module');
const owner='fd861b25-c47e-444a-adc3-4785d6c41d0b',id='00000000-0000-4000-8000-000000000001',prod='https://biendanssespattes68-alt.github.io';
let handler,user=owner,status='invitation_required',email='eleve@domaine-fictif.fr',calls=[];
const context={Request,Response,Date,JSON,console,Deno:{env:{get:k=>k},serve:fn=>handler=fn},createClient:(url,key,opts)=>key==='SUPABASE_SERVICE_ROLE_KEY'?{rpc:async()=>({data:{allowed:true}}),auth:{admin:{inviteUserByEmail:async(mail,o)=>{calls.push({mail,redirect:o.redirectTo});return {data:{user:{id}}};}}}}:{auth:{getUser:async()=>({data:{user:{id:user}}})},rpc:async(name)=>name==='prepare_client_account'?{data:{status,email,space_id:id,user_id:status==='existing_account'?id:null,email_confirmed:status==='existing_account',account_linked:false}}:name==='record_access_intent_v829'?{data:true}:{data:{success:true,space_id:id}}}};
const src=stripTypeScriptTypes(fs.readFileSync('edge/activation-compte-eleve/index.ts','utf8'),{mode:'transform'}).replace(/^import .*$/m,'');
vm.createContext(context);vm.runInContext(src,context);
const req=(mode,origin=prod)=>new Request(prod,{method:'POST',headers:{Origin:origin,Authorization:'Bearer fake','Content-Type':'application/json'},body:JSON.stringify({client_id:id,mode})});
(async()=>{
 assert.equal((await handler(req('preview'))).status,200);assert.equal(calls.length,0);
 user=id;assert.equal((await handler(req('activate'))).status,403);assert.equal(calls.length,0);user=owner;
 assert.equal((await handler(req('activate','http://127.0.0.1:8085'))).status,403);assert.equal(calls.length,0);
 email='test@example.com';assert.equal((await handler(req('activate'))).status,409);assert.equal(calls.length,0);
 email='eleve@domaine-fictif.fr';const res=await handler(req('activate'));assert.equal(res.status,200);assert.equal((await res.json()).invitation_sent,true);assert.equal(calls.length,1);assert.ok(calls[0].redirect.startsWith(prod));
 status='existing_account';const linked=await handler(req('activate'));assert.equal((await linked.json()).account_linked,true);assert.equal(calls.length,1);
 console.log('PASS: accès propriétaire, origine production, refus adresses de démonstration, aperçu sans envoi et activation simulée.');
})().catch(e=>{console.error(e);process.exitCode=1;});
