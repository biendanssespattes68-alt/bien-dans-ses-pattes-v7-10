'use strict';
// Exact same code paths as the app, all requests and data are fictitious.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const sid='00000000-0000-4000-8000-000000000001',uid='00000000-0000-4000-8000-000000000002',s={id:sid,slug:'bdsp',role:'admin'};
const data=Buffer.from('<gpx>fixture</gpx>'),hash=crypto.createHash('sha256').update(data).digest('hex'),file=new Blob([data],{type:'application/gpx+xml'}),objects=new Map(),fallback=new Map();let blocked=false,denied=false,failRpc=false,writeCount=0,live=true,wrong=false;
const fail=(code,status,msg)=>new Response(JSON.stringify({code,statusCode:String(status),message:msg}),{status:status===404?400:status});
const ctx=vm.createContext({console,Blob,Response,Uint8Array,TypeError,TextEncoder,Map,URLBASE:'https://fixture.invalid',KEY:'fictitious',session:{user:{id:uid},access_token:'fictitious'},v821Epoch:1,spaces:[s],$:()=>({value:'bdsp'}),s,file,hash,uid,
 v815TrailCanUse:x=>x.slug==='bdsp'&&x.role==='admin',v819Hash:async x=>crypto.createHash('sha256').update(x).digest('hex'),v819Base64ToBytes:x=>Uint8Array.from(Buffer.from(x,'base64')),
 fetch:async(url,request)=>{const path=decodeURIComponent(url.split('/mantrailing-gpx/')[1]);if(request.method==='POST'){if(denied)return fail('Unauthorized',403,'Accès refusé');if(blocked)return fail('InternalError',500,'Échec du dépôt');if(objects.has(path))return fail('ResourceAlreadyExists',409,'Existe');objects.set(path,request.body);return new Response('{}');}return objects.has(path)?new Response(objects.get(path)):fail('NoSuchKey',404,'Object not found');},
 api:async(q,m,p)=>{if(q.startsWith('spaces?'))return [{id:sid}];if(q==='rpc/archive_gpx_fallback_v828'){if(failRpc)throw Error('Secours indisponible');writeCount++;fallback.set(p.p_object_path,{space_id:sid,object_path:p.p_object_path,file_hash:hash,byte_size:data.length,content_base64:data.toString('base64')});return true;}if(q.startsWith('gpx_archive_fallback_v828?')){const path=decodeURIComponent(q.match(/object_path=eq\.([^&]+)/)[1]),r=fallback.get(path);return r?[wrong?{...r,content_base64:'AAAA'}:r]:[];}throw Error(q);}
});
vm.runInContext(fs.readFileSync('gpx-archive-v828.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('gpx-auto-v821.js','utf8'),ctx);
const app=fs.readFileSync('app.js','utf8');vm.runInContext(app.slice(app.indexOf('async function gpxStorage('),app.indexOf('\nfunction gpxPanel(')),ctx);
const run=x=>vm.runInContext(x,ctx);
ctx.liveCheck=()=>{if(!live)throw Error('Contexte modifié');};run("var path=s.id+'/'+v821Uuid(hash)+'/dog.gpx';var personal=s.id+'/personal/'+v821Uuid(hash)+'/dog.gpx';var scope={s,check:liveCheck};");
(async()=>{
 const p=run('path'),pp=run('personal');
 assert.equal(run('v828Unavailable({httpStatus:400,storageStatus:503})'),true);
 assert.equal(run('v828Unavailable({httpStatus:400,storageStatus:403,storageCode:"AccessDenied"})'),false);
 denied=true;await assert.rejects(run('v828Archive(scope,path,file,hash)'),/Accès refusé.*conservé en réception/);assert.equal(writeCount,0);denied=false;
 await run('v828Archive(scope,path,file,hash)');assert.equal(objects.size,1);assert.equal(writeCount,0);
 await run('v828Archive(scope,path,file,hash)');assert.equal(writeCount,0);
 objects.set(p,new Blob(['wrong']));await assert.rejects(run('v828Archive(scope,path,file,hash)'),/Intégrité/);assert.equal(writeCount,0);objects.clear();
 blocked=true;
 await run('v828Archive(scope,path,file,hash)');assert.equal(writeCount,1);assert.equal(fallback.size,1);
 assert.equal(await (await run('gpxStorage(path,"GET")')).text(),data.toString());
 await run('v828Archive(scope,path,file,hash)');assert.equal(writeCount,1);
 wrong=true;await assert.rejects(run('v828FallbackGet(path)'),/Intégrité/);wrong=false;
 await run('v828Archive(scope,personal,file,hash)');assert.equal(writeCount,2);assert.equal(await (await run('gpxStorage(personal,"GET")')).text(),data.toString());
 fallback.clear();failRpc=true;await assert.rejects(run('v828Archive(scope,path,file,hash)'),/Échec du dépôt.*Secours indisponible.*conservé en réception/);assert.equal(writeCount,2);
 await assert.rejects(run('v828Archive(scope,path.replace(s.id,"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"),file,hash)'),/hors périmètre/);
 live=false;await assert.rejects(run('v828Archive(scope,path,file,hash)'),/Contexte/);live=true;
 run('spaces=[]');assert.equal(await run('v828FallbackGet(path)'),null);
 console.log('PASS : stockage normal, doublon exact, conflit de contenu refusé, 500 puis NoSuchKey, secours vérifié, reprise idempotente, piste personnelle, panne totale sans perte, contexte et périmètre.');
})().catch(e=>{console.error(e);process.exit(1)});
