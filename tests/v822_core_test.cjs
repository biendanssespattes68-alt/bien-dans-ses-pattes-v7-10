'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),space={id:id(1),slug:'bdsp',role:'admin'},requestRow={id:id(2),statut:'pending',structure:'BDSP',email:'alice@fixture.invalid',consentement_rgpd:true},client=id(3),match={client_id:id(4),person_id:id(5),active:true};
let calls=[],valid=true,owner=true,scope=space.id,preparedEmail=requestRow.email,status='invitation_required',previewStatus=null,fail=false,needsReview=false,approvedStructure='BDSP';
const ctx=vm.createContext({console,space,r:requestRow,match,client,live:()=>valid,v743ValidId:s=>/^[0-9a-f-]{36}$/.test(s||''),v81CanManage:()=>owner,
 api:async(path,method,payload)=>{calls.push({path,method,payload});if(path==='rpc/integrate_inscription')return needsReview?{status:'needs_review'}:{status:'approved',client_id:client,structure:approvedStructure};if(path==='rpc/prepare_client_account')return {client_id:client,space_id:scope,email:preparedEmail,status};throw Error(path);},
 request:async(path,method,payload)=>{calls.push({path,method,payload});if(payload.mode==='preview')return {success:true,status:previewStatus||status,retry_after_seconds:0};if(fail)throw Error('Échec invitation');return {success:true,status:'invitation_sent'};}});
for(const f of ['navigation-v822.js','inscriptions-v822.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const run=x=>vm.runInContext(x,ctx);
(async()=>{
 assert.equal(run('v822RequestValid(r,space)'),true);assert.equal(run('v822RequestValid({...r,structure:"UCRPD"},space)'),false);
 assert.equal(run('v822CanChoose(match)'),true);assert.equal(run('v822CanChoose({...match,active:false})'),false);assert.throws(()=>run('v822Matches([match,match])'),/incohérentes/);
 const groups=JSON.parse(JSON.stringify(run('v822Grouped(["Tableau de bord","Réception GPX","Mon module","Comptes élèves"])')));assert.deepEqual(groups,[['Quotidien',['Tableau de bord','Réception GPX']],['Élèves et accès',['Comptes élèves']],['Autres modules',['Mon module']]]);
 assert.equal(run('v838NavMatches("Registre des certificats","Registre des certificats","DIPLOME")'),true);
 assert.equal(run('v838NavMatches("Référentiels AMI","Référentiels AMI","referentiels ami")'),true);
 assert.equal(run('v838NavMatches("Clients et chiens","Adhérents et chiens","adherents chien")'),true);
 assert.equal(run('v838NavMatches("Agenda","Agenda","certificat")'),false);
 assert.equal(run('v838NavMatches("Agenda","Agenda","   ")'),true);
 let res=await run('v822Integrate(space,r,null,false,live)');assert.equal(res.approved,true);assert.equal(calls.length,1);assert.equal(calls[0].payload.p_request_id,requestRow.id);
 calls=[];res=await run('v822Integrate(space,r,match.client_id,true,live)');assert.equal(res.approved,true);assert.equal(calls.length,4);assert.equal(calls[0].payload.p_existing_client_id,match.client_id);assert.equal(calls[3].payload.mode,'activate');
 calls=[];needsReview=true;res=await run('v822Integrate(space,r,null,true,live)');assert.equal(res.needsReview,true);assert.equal(calls.length,1);needsReview=false;
 calls=[];fail=true;res=await run('v822Integrate(space,r,null,true,live)');assert.equal(res.approved,true);assert.match(res.account,/à vérifier/);assert.equal(calls.filter(c=>c.path==='rpc/integrate_inscription').length,1);fail=false;
 calls=[];preparedEmail='different@fixture.invalid';res=await run('v822Integrate(space,r,null,true,live)');assert.match(res.account,/à vérifier/);assert.equal(calls.length,2);preparedEmail=requestRow.email;
 calls=[];scope=id(8);res=await run('v822Integrate(space,r,null,true,live)');assert.equal(calls.length,2);scope=space.id;
 calls=[];status='confirmation_pending';res=await run('v822Integrate(space,r,null,true,live)');assert.match(res.account,/Aucun renvoi/);assert.equal(calls.length,3);status='invitation_required';
 calls=[];previewStatus='existing_account';res=await run('v822Integrate(space,r,null,true,live)');assert.match(res.account,/à vérifier/);assert.equal(calls.length,3);previewStatus=null;
 calls=[];valid=false;await assert.rejects(run('v822Integrate(space,r,null,false,live)'),/non autorisé/);valid=true;owner=false;await assert.rejects(run('v822Integrate(space,r,null,false,live)'),/non autorisé/);owner=true;
 await assert.rejects(run('v822Integrate(space,{...r,consentement_rgpd:false},null,false,live)'),/non autorisé/);assert.equal(calls.length,0);
 approvedStructure='UCRPD';await assert.rejects(run('v822Integrate(space,r,null,true,live)'),/non confirmée/);assert.equal(calls.length,1);
 console.log('PASS : groupes de navigation sans élargissement, intégration unique, consentement et périmètre, invitation opt-in, absence de renvoi, erreurs partielles et identité modifiée.');
})().catch(e=>{console.error(e);process.exitCode=1;});
