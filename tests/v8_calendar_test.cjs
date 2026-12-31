const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
const now=Date.now(),date=(offset)=>new Date(now+offset*86400000).toISOString();
const client={id:'client',firstname:'Océane',lastname:'Pringly',email:'o@example.invalid',phone:'0600000000',dogs:[{id:'dog',name:'Saïka',active:true}]};
const event=(id,summary,description)=>({id,summary,description,start:{dateTime:date(8)},end:{dateTime:date(8.1)},status:'confirmed',updated:date(-1)});
const collect=event('a','Mantrailing vallée (1/4)','Océane Pringly et Saika, o@example.invalid, +33 600000000\nhttps://app.reservio.com/');
const individual=event('b','Océane et Saika (1/1)','séance individuelle\nOcéane Pringly, o@example.invalid, +33 600000000\nhttps://app.reservio.com/');
const foreign=event('c','Océane et Saika TCEC (1/1)',individual.description);
const multi=event('d','Mantrailing vallée (2/4)','2x Océane Pringly, o@example.invalid, +33 600000000\nhttps://app.reservio.com/');
const rpc=[];
async function mockFetch(uri,opts={}){
 const u=new URL(String(uri)),p=u.pathname;
 if(p.includes('/token'))return Response.json({access_token:'test'});
 if(p.includes('/calendar/v3/')){assert.equal(u.searchParams.get('singleEvents'),'true');assert.ok(Date.parse(u.searchParams.get('timeMax'))>now+29*86400000);return Response.json(u.searchParams.get('pageToken')?{items:[individual,foreign,multi]}:{items:[collect],nextPageToken:'next'});}
 if(p.endsWith('google_oauth_get_token'))return Response.json('fake');
 if(p.endsWith('get_bdsp_calendar_sessions'))return Response.json([]);
 if(p.endsWith('/spaces'))return Response.json([{id:'space'}]);
 if(p.endsWith('/clients'))return Response.json([client],{headers:{'content-range':'0-0/1'}});
 if(p.includes('/rpc/')){rpc.push([p.split('/').pop(),JSON.parse(opts.body)]);return Response.json('id');}
 throw Error('Unexpected mocked route '+p);
}
let handler;
const env={GOOGLE_CLIENT_ID:'fake',GOOGLE_CLIENT_SECRET:'fake',GOOGLE_SYNC_TOKEN:'sync',SUPABASE_URL:'https://test.invalid',SUPABASE_SERVICE_ROLE_KEY:'fake'};
const src=stripTypeScriptTypes(fs.readFileSync('edge/google-calendar-sync/index.ts','utf8'),{mode:'strip'});
vm.runInNewContext(src,{Deno:{serve:h=>handler=h,env:{get:k=>env[k]}},fetch:mockFetch,Date,URL,URLSearchParams,Response,Request,console,Set,Array,Number,String,JSON});
(async()=>{let response=await handler(new Request('https://test.invalid',{method:'POST',headers:{'x-sync-token':'sync'},body:JSON.stringify({mode:'sync-sessions'})}));assert.equal(response.status,200,await response.clone().text());assert.equal(rpc.length,3);assert.equal(rpc[0][0],'sync_bdsp_calendar_quantities_v829');assert.equal(rpc[0][1].p_quantities[0],1);assert.equal(rpc[2][1].p_quantities[0],2);assert.equal(rpc[2][1].p_client_ids.length,1);assert.equal(rpc[1][0],'sync_bdsp_individual_calendar_session_v8');assert.equal(rpc[1][1].p_dog_id,'dog');assert.ok(!rpc.some(([_,x])=>x.p_external_id==='c'));console.log('OK: pagination, 30 days, verified dog suffix, individual, exclusion TCEC');})().catch(e=>{console.error(e);process.exitCode=1;});
