'use strict';
// One-time in-memory handoff; originals remain in the scoped cloud inbox.
let v833Handoff=null;
function v833OwnDog(s,group){
 if(!v815TrailCanUse(s)||!group?.name)return '';
 return ['Thalia','Charlotte'].find(d=>[v821Norm,v821ExportNorm].some(norm=>[norm('Stéphane et '+d),norm('Stéphane '+d)].includes(group.name)))||'';
}
function v833Selection(s,selected){
 const ctx=v819Context(s),rows={};
 for(const [kind,row] of Object.entries(selected||{})){
  if(!['dog','runner'].includes(kind)||!v819Valid(ctx,row))throw Error('Sélection GPX hors périmètre.');rows[kind]={...row};
 }
 if(!Object.keys(rows).length||rows.dog&&rows.runner&&(rows.dog.id===rows.runner.id||rows.dog.file_hash===rows.runner.file_hash))throw Error('Sélectionne des GPX distincts.');
 return rows;
}
function v833Start(s,selected,group=null){
 const rows=v833Selection(s,selected),ctx=v819Context(s),own=v833OwnDog(s,group),module=own?v815TrailModule:'Suivi pédagogique';ctx.check();
 v833Handoff={space:s.id,slug:s.slug,user:ctx.uid,epoch:v821Epoch,module,rows,group:group?{name:group.name,date:group.date}:null};
 if(own)return v815TrailOpen(s,true,own);current=module;return render();
}
function v833DiscardUnless(s,module){
 const h=v833Handoff;if(h&&(h.space!==s?.id||h.slug!==s?.slug||h.user!==session?.user?.id||h.epoch!==v821Epoch||h.module!==module||s?.role!=='admin'))v833Handoff=null;
}
function v833Take(s,module){v833DiscardUnless(s,module);const h=v833Handoff;v833Handoff=null;return h;}
async function v833Preload(s,h,live){
 if(!live()||!h||h.space!==s.id||h.slug!==s.slug||h.user!==session?.user?.id||h.epoch!==v821Epoch)throw Error('Sélection GPX expirée : retourne en réception.');
 const picked=v833Selection(s,h.rows),result={};
 for(const [kind,row] of Object.entries(picked)){
  if(!live())throw Error('Contexte GPX modifié.');const file=await v819File(s,row);if(!live())throw Error('Contexte GPX modifié.');const parsed=v819Parse(await file.text());if(!live())throw Error('Contexte GPX modifié.');result[kind]={row,file,parsed};
 }
 return result;
}
function v833Pairs(rows){return v821Groups(rows).filter(g=>g.dog.length===1&&g.runner.length===1&&g.dog[0].file_hash!==g.runner[0].file_hash);}
function v833Suggested(h,data,clients,dogs,ps,sessions){
 const group=h?.group;if(!group||!v821Pair(data.runner,data.dog,group.date))return '';
 const candidates=v821Match(group,clients,dogs,ps,sessions.filter(s=>s.source!=='pedagogy_v825'),data.dog.start);return candidates.length===1?candidates[0].participant:'';
}
function v833FillMeasures(data,inputs){
 const b=data.dog,a=data.runner;if(!b)return;
 const fill=(key,value)=>{const f=inputs[key];if(f&&f.value===''&&value!=null)f.value=String(value);};
 fill('distance_meters',Math.round(b.distance));if(b.duration!==null)fill('duration_seconds',Math.round(b.duration));
 if(a&&Number.isFinite(a.start)&&Number.isFinite(b.start)&&b.start>=a.start)fill('trail_age_minutes',Math.round((b.start-a.start)/60000));
}
async function v833RecordId(s,gp,draftId){
 const hash=gp.dogHash?.();return /^[a-f0-9]{64}$/.test(hash||'')?v821DeterministicId(s.id+'|dog|'+hash):draftId;
}
// Older records with the same deterministic dog path must be opened rather than duplicated.
async function v833GuardDog(s,path,id,live){
 if(!path)return;if(!live()||!path.startsWith(s.id+'/')||!path.endsWith('/dog.gpx'))throw Error('Chemin GPX hors structure.');
 const rows=await api('training_records?gpx_dog_path=eq.'+encodeURIComponent(path)+'&select=id,gpx_dog_path&limit=2');
 if(!live()||!Array.isArray(rows)||rows.some(r=>r.gpx_dog_path!==path))throw Error('Contrôle de doublon GPX non confirmé. Fichiers conservés.');
 if(rows.some(r=>r.id!==id)||rows.length>1)throw Error('Ce GPX du binôme est déjà affecté à une autre fiche. Ouvre la piste existante dans le suivi pédagogique. Fichiers conservés.');
}
function v833SamePayload(actual,expected){
 return Object.entries(expected).every(([k,v])=>{const a=actual?.[k];if(a==null||v==null)return a==null&&v==null;if(k.endsWith('_start_at'))return Number.isFinite(Date.parse(a))&&Date.parse(a)===Date.parse(v);if(typeof v==='number')return a!==''&&Number(a)===v;return a===v;});
}
// Retries after lost POST response use the same record ID; never overwrite a mismatch.
async function v833SaveScheduled(payload,live){
 // The existing database stores temperature at two decimals; compare the exact value sent.
 if(typeof payload.temperature==='number'&&Number.isFinite(payload.temperature))payload={...payload,temperature:Math.sign(payload.temperature)*Math.round((Math.abs(payload.temperature)+Number.EPSILON)*100)/100};
 const query='training_records?id=eq.'+v743Id(payload.id)+'&participant_id=eq.'+v743Id(payload.participant_id);
 const check=rows=>Array.isArray(rows)&&rows.length===1&&v833SamePayload(rows[0],payload);
 if(!live())throw Error('Contexte GPX modifié.');
 let existing=await api(query);if(!Array.isArray(existing))throw Error('Contrôle de piste non confirmé. Fichiers conservés.');if(!live())throw Error('Contexte GPX modifié.');
 if(existing.length){if(!check(existing))throw Error('Piste déjà enregistrée avec des renseignements différents. Actualise le suivi pédagogique.');return existing;}
 try{const rows=await api('training_records','POST',payload);if(!live())throw Error('Contexte GPX modifié.');if(check(rows))return rows;throw Error('Réponse d’enregistrement non confirmée.');}
 catch(e){if(!live())throw Error('Contexte GPX modifié.');const rows=await api(query);if(!Array.isArray(rows))throw Error('Contrôle de piste non confirmé. Fichiers conservés.');if(!live())throw Error('Contexte GPX modifié.');if(!rows.length)throw e;if(!check(rows))throw Error('Piste déjà enregistrée avec des renseignements différents. Actualise le suivi pédagogique.');return rows;}
}
