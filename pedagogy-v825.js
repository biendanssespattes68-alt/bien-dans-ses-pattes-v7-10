'use strict';
// GPX metadata is optional. Do not infer weather, names or location from timestamps or coordinates.
function v825GpxMetadata(doc){
 const keys={location:'location',localisation:'location',traceurname:'traceur_name',weather:'weather',meteo:'weather',temperaturec:'temperature',temperature:'temperature',winddirection:'wind_direction',windspeedkmh:'wind_speed',windspeed:'wind_speed'};
 const collected={};
 for(const n of doc.getElementsByTagNameNS('*','*')){
  const tag=n.localName.toLowerCase().replace(/[-_]/g,'');
  const key=keys[tag];if(!key||n.children.length)continue;
  let p=n.parentElement,allowed=false,point=false;
  while(p){if(['trkpt','rtept','wpt'].includes(p.localName))point=true;if(['metadata','extensions'].includes(p.localName))allowed=true;p=p.parentElement;}
  if(!allowed||point)continue;
  let val=n.textContent.trim();if(!val||val.length>240)continue;
  const unit=(n.getAttribute('unit')||n.getAttribute('units')||'').toLowerCase().replace(/\s/g,'');
  if(key==='temperature'){
   if(tag!=='temperaturec'&&!['c','°c','celsius'].includes(unit))continue;
   if(!/^-?\d+(?:[.,]\d+)?$/.test(val))continue;
   val=Number(val.replace(',','.'));if(!Number.isFinite(val)||val< -90||val>65)continue;
  }
  if(key==='wind_speed'){
   if(tag!=='windspeedkmh'&&!['km/h','kmh','kph'].includes(unit))continue;
   if(!/^\d+(?:[.,]\d+)?$/.test(val))continue;
   const speed=Number(val.replace(',','.'));if(!Number.isFinite(speed)||speed>400)continue;
   val=speed+' km/h';
  }
  (collected[key]??=new Set()).add(val);
 }
 return Object.fromEntries(Object.entries(collected).filter(([,v])=>v.size===1).map(([k,v])=>[k,[...v][0]]));
}
function v825MergedMeta(data){
 const merged={};
 for(const key of ['location','traceur_name','weather','temperature','wind_direction','wind_speed']){
  const values=[...new Set(Object.values(data).map(d=>d?.metadata?.[key]).filter(x=>x!=null))];
  if(values.length===1)merged[key]=values[0];
 }
 return merged;
}
function v825ApplyMeta(data,inputs,previous){
 const next=v825MergedMeta(data);
 for(const key of ['location','traceur_name','weather','temperature','wind_direction','wind_speed']){
  const f=inputs[key];if(!f)continue;
  if(f.value!==''&&f.value!==previous[key])continue;
  f.value=next[key]??'';previous[key]=f.value;
 }
 return next;
}
function v825Form(parent,defs,row){
 const legacy=new Set(['environment','surface','exercise_type','difficulty','dog_behavior','handler_behavior','scent_article','distractions','gps_track_url']);
 const weather=new Set(['weather','temperature','wind_direction','wind_speed']);
 const fields=defs.map(d=>d[0]==='blind_type'&&row.blind_type&&!d[3].some(x=>x[0]===row.blind_type)?[...d.slice(0,3),[...d[3],[row.blind_type,row.blind_type+' (historique)']]]:d);
 const main=formFields(parent,fields.filter(d=>!legacy.has(d[0])&&!weather.has(d[0])),row);
 const w=el('details',null,parent);w.className='card';el('summary','Météo, température et vent (facultatifs)',w);
 el('p','Remplis automatiquement uniquement si le GPX contient ces données ; sinon saisie facultative.',w);
 const met=formFields(w,fields.filter(d=>weather.has(d[0])),row);
 let hist=null;if(row.id&&fields.some(d=>legacy.has(d[0])&&row[d[0]]!=null&&row[d[0]]!=='')){
  const box=el('details',null,parent);box.className='card';el('summary','Champs historiques',box);
  hist=formFields(box,fields.filter(d=>legacy.has(d[0])),row);
 }
 const get=()=>({...main(),...met(),...(hist?hist():{})});get.inputs={...main.inputs,...met.inputs,...hist?.inputs};return get;
}

const v825Phone=value=>{let p=String(value||'').replace(/\D/g,'');if(p.startsWith('0033'))p='0'+p.slice(4);else if(p.startsWith('33')&&p.length===11)p='0'+p.slice(2);return p;};
const v825Email=value=>String(value||'').trim().toLowerCase();
function v825ContactMatches(clients,contact){
 return clients.filter(c=>(v825Email(c.email)&&v825Email(c.email)===v825Email(contact.email))||(v825Phone(c.phone)&&v825Phone(c.phone)===v825Phone(contact.num)));
}
function v825ReservioReview(row,space,event,contact,clients,live,onCreated){
 if(!v81CanManage(space)||space.slug!=='bdsp'||event.status!=='confirmed'||!event.description?.includes('https://app.reservio.com/')||v825ContactMatches(clients,contact).length)return;
 const toggle=button(row,'Créer la fiche élève',()=>{
  if(!live()||row.querySelector('.v825-reservio-review'))return;
  const form=el('div',null,row);form.className='card v825-reservio-review';
  el('p','Identité réservée : '+contact.name+'. Vérifie le prénom et le nom (sans le nom du chien).',form);
  const first=field(form,'Prénom'),last=field(form,'Nom');
  el('p',contact.email+' · '+contact.num,form);
  button(form,'Confirmer la création du dossier',async()=>{
   if(!live()||!first.value.trim()||!last.value.trim())throw Error('Indique le prénom et le nom');
   const result=await api('rpc/create_reservio_client_v825','POST',{p_space_id:space.id,p_firstname:first.value,p_lastname:last.value,p_email:contact.email,p_phone:contact.num});
   if(!live())return;
   if(!Array.isArray(result)||result.length!==1||result[0].space_id!==space.id||!result[0].active)throw Error('Création non confirmée. Actualise les dossiers.');
   onCreated(result[0]);notice('Fiche élève créée. Ajouter le chien dans Élèves et chiens. Aucune invitation envoyée.');
  });
  button(form,'Annuler',()=>form.remove());first.focus();
 });
}
