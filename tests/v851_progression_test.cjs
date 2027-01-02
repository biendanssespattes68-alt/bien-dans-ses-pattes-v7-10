const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const context=vm.createContext({});
const source=fs.readFileSync(path.resolve(__dirname,'../progression-v82.js'),'utf8');
vm.runInContext(source,context);const run=expr=>JSON.parse(JSON.stringify(vm.runInContext(expr,context)));
assert.equal(run("v851Month('2026-02-29')"),null);assert.equal(run("v851Month('2024-02-29')"),'2024-02');assert.equal(run("v851Month('2026-13-01')"),null);assert.equal(run("v851Month(null)"),null);
vm.runInContext(`const data=[
{id:'a',dog_id:'d1',training_date:'2026-12-30',distance_meters:1200,duration_seconds:1000,next_objectives:'A',private_notes:'secret'},
{id:'b',dog_id:'d1',training_date:'2026-12-18',distance_meters:null,duration_seconds:0,instructor_feedback:'B'},
{id:'c',dog_id:'d2',training_date:'2027-01-02',distance_meters:2300,duration_seconds:null},
{id:'d',dog_id:'d1',training_date:'2026-11-02',distance_meters:0,duration_seconds:-1},
{id:'e',dog_id:'d1',training_date:'2026-02-31',distance_meters:100,duration_seconds:50,next_objectives:'invalid'}];`,context);
const result=run('v851Monthly(data)');assert.equal(result.undated,1);assert.deepEqual(result.months.map(x=>x.month),['2027-01','2026-12','2026-11']);assert.equal(result.months[1].tracks,2);assert.equal(result.months[1].distance,1200);assert.equal(result.months[1].distanceCount,1);assert.equal(result.months[1].duration,1000);assert.equal(result.months[1].durationCount,2);assert.equal(result.months[2].distance,0);assert.equal(result.months[2].duration,null);
assert.deepEqual(run('v851Timeline(data).map(r=>r.id)'),['a','b']);
assert.equal(run('data.length'),5);
console.log('PASS monthly: invalid dates, year transitions, missing measurements, zero, chronological feedback, no mutation');
