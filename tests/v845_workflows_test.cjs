'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({console,Date});
for(const f of ['progression-v82.js','afc-v814.js','ami-dossier-v832.js','workflows-v845.js'])vm.runInContext(fs.readFileSync(f,'utf8'),context);
vm.runInContext(`
const c={id:'c',firstname:'Test',lastname:'Élève',active:true},d={id:'d',client_id:'c',name:'Nox',identification_number:'123',active:true};
const today=v82ParisToday(),r={id:'exam',client_id:'c',dog_id:'d',level:'MT1',exam_date:today,result:'planned',examiner_name:'Examinateur',ami_exam_location:'Terrain',ami_traceur_name:'Traceur',ami_grid_reference:'Version fournie'};
const mem=[{status:'verified',verified_at:today,verified_by:'examiner',valid_from:'2020-01-01',valid_until:'2099-12-31'}],auths=[{level:'MT1',active:true,expiry_date:'2099-12-31'}];
const state=(row=r,dog=d,m=mem,a=auths,certs=new Map())=>v845ExamState(row,c,dog,a,m,certs).key;
if(state()!=='ready'||state(r,{...d,identification_number:''})!=='prepare'||state(r,d,null)!=='prepare'||state(r,d,mem,[])!=='prepare'||state({...r,exam_date:'2099-12-31'},d,mem,[{level:'MT1',active:true,expiry_date:'2030-01-01'}])!=='prepare')throw Error('Incorrect readiness');
const passed={...r,result:'passed',ami_eliminatory:false,ami_score:42,ami_min_score:40};
if(state(passed)!=='assemble'||state({...passed,ami_recognition_status:'submitted'})!=='sent'||state({...passed,ami_recognition_status:'recognized'})!=='certificate'||state({...passed,ami_recognition_status:'recognized'},d,mem,auths,new Map([['exam',true]]))!=='complete'||state({...passed,ami_score:10})!=='review'||state({...r,result:'cancelled'})!=='cancelled')throw Error('Incorrect dossier progression');
`,context);
assert.ok(true);console.log('PASS V8.45 readiness, authorization expiry, missing evidence, official recognition and PDF state.');
