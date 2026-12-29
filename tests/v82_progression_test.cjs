'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({console,session:{user:{id:'student'}},generation:3,Date,Set,Map});
vm.runInContext(fs.readFileSync('progression-v82.js','utf8'),context);
const ev=source=>vm.runInContext(source,context);
(async()=>{
 context.rows=[
 {training_date:'2026-12-01',trail_number:1,session_id:'s1',distance_meters:null,duration_seconds:0,next_objectives:'ancien'},
 {training_date:'2026-12-02',trail_number:1,session_id:'s2',distance_meters:120,duration_seconds:30,instructor_feedback:'retour'},
 {training_date:'2026-12-02',trail_number:2,session_id:'s2',distance_meters:0,duration_seconds:null,next_objectives:'nouveau'},
 {training_date:'2026-12-02',trail_number:3,session_id:'s2',distance_meters:'',duration_seconds:undefined}
 ];
 const stats=ev('v82ProgressStats(rows)');
 assert.equal(stats.tracks,4); assert.equal(stats.sessions,2); assert.equal(stats.distance,120);
 assert.equal(stats.distanceCount,2);assert.equal(stats.duration,30);assert.equal(stats.durationCount,2);
 assert.equal(stats.goal.next_objectives,'nouveau');assert.equal(stats.feedback.instructor_feedback,'retour');
 assert.equal(ev('v82ProgressStats([]).distance'),null);assert.equal(ev('v82Duration(3660)'),'1 h 1 min');
 assert.equal(ev('v82Duration(0)'),'0 s');
 assert.equal(ev('v82IsAmi({issuing_organization:"EMP"})'),false);
 assert.equal(ev('v82IsAmi({issuing_organization:"Alliance Mantrailing"})'),true);
 assert.equal(ev('Object.keys(v82AmiLevels).length'),5);
 context.base={result:'passed',dog_id:'fixture',exam_date:'2020-01-01',ami_grid_reference:'FAUSSE GRILLE TEST UNITAIRE',ami_traceur_name:'Fixture',ami_exam_location:'Fixture',ami_eliminatory:false,ami_score:42,ami_min_score:40};
 assert.equal(ev('v82AmiEvidenceError(base)'),null);
 assert.match(ev('v82AmiEvidenceError({...base,ami_grid_reference:""})'),/grille officielle/);
 assert.match(ev('v82AmiEvidenceError({...base,ami_score:39})'),/incompatible/);
 assert.match(ev('v82AmiEvidenceError({...base,ami_eliminatory:true})'),/incompatible/);
 assert.match(ev('v82AmiEvidenceError({...base,ami_score:null})'),/score/);
 assert.match(ev('v82AmiEvidenceError(base,{authorized:false})'),/Habilitation/);
 assert.match(ev('v82AmiEvidenceError(base,{member:false})'),/Inscription/);
 assert.equal(ev('v82AmiEvidenceError({...base,result:"failed",ami_score:39})'),null);
 assert.match(ev('v82AmiEvidenceError({...base,result:"failed"})'),/incohérent/);
 assert.equal(ev('v82AmiEvidenceError({result:"planned"})'),null);
 context.member={status:'registered',verified_at:'2020-01-01',verified_by:'examiner',registration_date:'2019-01-01',expiry_date:'2021-01-01'};
 assert.equal(ev('v82AmiMemberValid(member,"2020-01-01")'),true);
 assert.equal(ev('v82AmiMemberValid(member,"2022-01-01")'),false);
 assert.equal(ev('v82AmiMemberValid({...member,verified_by:null},"2020-01-01")'),false);
 // Explicit scope and identity guard; mock data only. No UI or network side effects.
 context.scope={id:'space1'};context.allowed=new Set(['own']);context.root={};let calls=0;
 context.api=async(path,method,payload)=>{calls++;assert.equal(path,'rpc/get_my_training_v82');assert.equal(method,'POST');assert.equal(payload.p_space_id,'space1');return [{space_id:'foreign',client_id:'own'}];};
 await assert.rejects(ev('v82PersonalTraining(root,scope,3,allowed)'),/non valide/);
 context.api=async()=>[{space_id:'space1',client_id:'foreign'}];
 await assert.rejects(ev('v82PersonalTraining(root,scope,3,allowed)'),/non valide/);
 context.api=async()=>{context.generation=4;return [{space_id:'foreign',client_id:'foreign'}];};
 await ev('v82PersonalTraining(root,scope,3,allowed)');
 const index=fs.readFileSync('index.html','utf8');
 assert.ok(index.indexOf('progression-v82.js')>=0&&index.indexOf('progression-v82.js')<index.indexOf('app.js?v=8200'));
 assert.equal(calls,1);
 console.log('PASS: progression chiffrée, mesures partielles, séances distinctes, contrôles AMI, cloisonnement élève et contexte obsolète.');
})().catch(err=>{console.error(err);process.exitCode=1;});
