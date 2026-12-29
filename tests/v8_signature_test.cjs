const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const id='00000000-0000-4000-8000-000000000001';
const context={v742Uuid:/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,URL,console};
vm.createContext(context);vm.runInContext(fs.readFileSync('signature-v8.js','utf8'),context);
const result=vm.runInContext("({valid:v8PhotoPath({kind:'person',target_id:'"+id+"'},'persons/"+id+"/abc.jpg'),foreign:v8PhotoPath({kind:'dog',target_id:'"+id+"'},'dogs/00000000-0000-4000-8000-000000000099/abc.jpg'),traversal:v8PhotoPath({kind:'dog',target_id:'"+id+"'},'dogs/"+id+"/../abc.jpg'),remote:v8PhotoPath({kind:'dog',target_id:'"+id+"'},'https://example.invalid/abc.jpg')})",context);
assert.equal(result.valid,true);assert.equal(result.foreign,false);assert.equal(result.traversal,false);assert.equal(result.remote,false);
console.log('OK: isolated photo paths, rejected foreign and external paths');
