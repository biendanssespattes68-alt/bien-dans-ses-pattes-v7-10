'use strict';
// Conservative matching: exact normalized names and date, both tracks,
// unique present binôme and verified session. Unknown formats stay in inbox.
const v821Norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const v821ExportNorm=x=>v821Norm(String(x||'').replace(/[^\x00-\x7f]/g,'_'));
const v821Date=ms=>Number.isFinite(ms)?new Date(ms).toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}):null;
function v821Name(name){
 const m=/^(.+?)[ _-]+(?:(\d{2})[ _-](\d{2})[ _-](\d{4})|(\d{4})[ _-](\d{2})[ _-](\d{2}))[ _-]+\d{2}[ _:-]\d{2}(?:[ _:-]\d{2})?[ _-]+(dog|runner)(?: \(\d+\))?\.gpx$/i.exec(name);
 if(!m)return null;
 const date=m[4]?m[4]+'-'+m[3]+'-'+m[2]:m[5]+'-'+m[6]+'-'+m[7];
 if(!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return null;
 return {name:v821Norm(m[1]),date,kind:m[8].toLowerCase()};
}
function v821Groups(rows){
 const groups=new Map();
 for(const row of rows){const n=v821Name(row.file_name);if(!n)continue;const key=n.name+'|'+n.date;if(!groups.has(key))groups.set(key,{...n,dog:[],runner:[]});groups.get(key)[n.kind].push(row);}
 return [...groups.values()];
}
function v821Pair(a,b,date){
 if(!a||!b||a.duration===null||b.duration===null||a.duration<=0||b.duration<=0||v821Date(a.start)!==date||v821Date(b.start)!==date||v821Date(b.end)!==date||a.end>b.start||b.start-a.start>6*3600000)return false;
 const close=(x,y)=>x&&y&&Math.hypot((x.lat-y.lat)*111200,(x.lon-y.lon)*111200*Math.cos(x.lat*Math.PI/180))<=100;
 return close(a.points[0],b.points[0])&&close(a.points.at(-1),b.points.at(-1));
}
function v821Match(group,clientRows,dogs,ps,sessions,dogStart){
 // More than one client/dog with the same exact names is always ambiguous,
 // even if only one is present today. Never resolve by partial name.
 const pairs=[];
 for(const d of dogs){const c=clientRows.find(x=>x.id===d.client_id);if(!c||!c.firstname||!d.name)continue;
  const variants=new Set([v821Norm,v821ExportNorm].flatMap(norm=>{const f=norm(c.firstname),n=norm(d.name);return f&&n?[f+' et '+n,f+' '+n]:[];}));
  if(variants.has(group.name))pairs.push({c,d});
 }
 // Archived duplicate dogs of the same conducteur are not candidates when
 // exactly one active profile matches. Never resolve a collision across clients.
 const active=pairs.filter(({c,d})=>c.active!==false&&d.active!==false);
 if(active.length!==1||pairs.some(({c})=>c.id!==active[0].c.id))return [];
 const {c,d}=active[0];
 return ps.filter(p=>p.status==='present'&&p.client_id===c.id&&p.dog_id===d.id).flatMap(p=>{
  const se=sessions.find(x=>x.id===p.session_id);
  if(!se||v821Date(Date.parse(se.start_at))!==group.date)return [];
  const start=Date.parse(se.start_at),end=Date.parse(se.end_at);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||dogStart<start||dogStart>end)return [];
  return [{participant:p.id,label:[c.firstname,c.lastname,d.name,se.title,se.location].filter(Boolean).join(' · ')}];
 });
}
function v821Uuid(hash){return hash.slice(0,8)+'-'+hash.slice(8,12)+'-4'+hash.slice(13,16)+'-8'+hash.slice(17,20)+'-'+hash.slice(20,32);}
async function v821DeterministicId(value){return v821Uuid(await v819Hash(new TextEncoder().encode(value)));}
async function v821Prepare(ctx,group){
 if(group.dog.length!==1||group.runner.length!==1)return null;
 // Owner's personal trails stay in their designated workflow.
 if(v815TrailCanUse(ctx.s)&&['Stéphane et Thalia','Stéphane Thalia','Stéphane et Charlotte','Stéphane Charlotte'].some(n=>[v821Norm(n),v821ExportNorm(n)].includes(group.name)))return null;
 const df=await v819File(ctx.s,group.dog[0]),rf=await v819File(ctx.s,group.runner[0]);ctx.check();
 const dog=v819Parse(await df.text()),runner=v819Parse(await rf.text());
 if(!v821Pair(runner,dog,group.date))return null;
 const scope='space_id=eq.'+ctx.s.id;
 const [clients,ps,sessions]=await Promise.all([
  v743Paged('clients',scope+'&select=id,firstname,lastname,active'),
  v743Paged('session_participants',scope+'&status=eq.present&select=id,client_id,dog_id,session_id,status'),
  v743Paged('sessions',scope+'&select=id,title,start_at,end_at,location')
 ]);
 ctx.check();
 const dogs=await v743Batch('dogs','client_id',clients.map(c=>c.id),'id,client_id,name,active');ctx.check();
 const candidates=v821Match(group,clients,dogs,ps,sessions,dog.start);
 if(candidates.length!==1)return null;
 return {group,df,rf,dog,runner,...candidates[0]};
}
async function v821Upload(ctx,path,file,hash){
 ctx.check();
 // A deterministic path is safe after a retry only if existing bytes match.
 try{await gpxStorage(path,'POST',file);}catch(e){/* Existing deterministic object must match exactly. */}
 ctx.check();const blob=await gpxStorage(path,'GET');ctx.check();if(await v819Hash(new Uint8Array(await blob.arrayBuffer()))!==hash)throw Error('Intégrité de l’archive GPX non confirmée. Fichiers conservés.');
 ctx.check();
}
async function v821Assign(ctx,p){
 const {group,dog,runner,df,rf,participant}=p;
 const dr=group.dog[0],rr=group.runner[0];
 // One ID per dog track and structure, independent of inbox row or device.
 const id=await v821DeterministicId(ctx.s.id+'|dog|'+dr.file_hash);
 const dp=ctx.s.id+'/'+v821Uuid(dr.file_hash)+'/dog.gpx',rp=ctx.s.id+'/'+v821Uuid(rr.file_hash)+'/runner.gpx';
 const query='training_records?id=eq.'+id+'&select=id,participant_id,training_date,gpx_dog_path,gpx_runner_path';
 const exact=r=>r?.id===id&&r.participant_id===participant&&r.training_date===group.date&&r.gpx_dog_path===dp&&r.gpx_runner_path===rp;
 let rows=await api(query);ctx.check();
 if(rows.length&&!exact(rows[0]))throw Error('Piste déjà identifiée autrement. Vérification manuelle requise.');
 if(!rows.length){
  // Do not guess numbering or overwrite existing/manual records.
  const day=await api('training_records?participant_id=eq.'+participant+'&training_date=eq.'+group.date+'&select=id&limit=1');ctx.check();
  if(day.length)return false;
  await v821Upload(ctx,dp,df,dr.file_hash);await v821Upload(ctx,rp,rf,rr.file_hash);
  ctx.check();
  const payload={id,participant_id:participant,instructor_id:ctx.uid,training_date:group.date,trail_number:1,distance_meters:Math.round(dog.distance),duration_seconds:Math.round(dog.duration),trail_age_minutes:Math.round((dog.start-runner.start)/60000),gpx_dog_path:dp,gpx_runner_path:rp,gpx_trail_age_s:Math.round((dog.start-runner.start)/1000)};
  if(typeof v825MergedMeta==='function')Object.assign(payload,v825MergedMeta({dog,runner}));
  for(const [kind,a] of [['dog',dog],['runner',runner]])Object.assign(payload,{['gpx_'+kind+'_distance_m']:a.distance,['gpx_'+kind+'_duration_s']:Math.round(a.duration),['gpx_'+kind+'_speed_kmh']:a.distance/a.duration*3.6,['gpx_'+kind+'_start_at']:new Date(a.start).toISOString()});
  try{await api('training_records','POST',payload);}catch(e){if(e.httpStatus!==409)throw e;}
  ctx.check();rows=await api(query);ctx.check();
 }
 if(rows.length!==1||!exact(rows[0]))throw Error('Fiche pédagogique non confirmée. GPX conservés.');
 // Retain original inbox files until the corresponding row is verified.
 for(const [path,row] of [[dp,dr],[rp,rr]]){const blob=await gpxStorage(path,'GET');ctx.check();if(await v819Hash(new Uint8Array(await blob.arrayBuffer()))!==row.file_hash)throw Error('Archive GPX non confirmée. Fichiers conservés.');}
 await v819Remove(ctx.s,dr);ctx.check();await v819Remove(ctx.s,rr);return true;
}
async function v821Process(s,auto){
 const ctx=v819Context(s),rows=await v819Rows(s);ctx.check();
 let done=0;const errors=[];
 for(const group of v821Groups(rows)){
  try{
   ctx.check();const p=await v821Prepare(ctx,group);if(!p)continue;
   if(!auto&&!confirm('Affecter les GPX Dog et Runner à '+p.label+' le '+group.date+' ?'))continue;
   if(await v821Assign(ctx,p))done++;
  }catch(e){errors.push(e.message);try{ctx.check();}catch{break;}}
 }
 return {done,errors};
}
function v821ProcessMessage(r){return r.done+' fiche(s) GPX affectée(s). Les fichiers non reconnus ou ambigus restent en réception.'+(r.errors.length?' '+r.errors.join(' ; '):'');}
