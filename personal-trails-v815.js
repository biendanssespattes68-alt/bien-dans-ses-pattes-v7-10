'use strict';
// Personal BDSP tracks: no enrolment, participant, billing or client mutations.
const v815TrailModule='Mes pistes personnelles';
const v815TrailCanUse=s=>s?.slug==='bdsp'&&v81CanManage(s);
const v815DefaultDogs=['Thalia','Charlotte'];
let v815TrailStart=null;
function v815TrailPath(s,path,kind){
 return path==null||(typeof path==='string'&&path.startsWith(s.id+'/personal/')&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(path.split('/')[2])&&path===s.id+'/personal/'+path.split('/')[2]+'/'+kind+'.gpx');
}
function v815TrailValid(s,r){
 return !!r&&r.space_id===s.id&&r.owner_user_id===session?.user?.id&&v743ValidId(r.id)&&typeof r.dog_name==='string'&&r.dog_name.trim().length>0&&r.dog_name.length<=80&&/^\d{4}-\d{2}-\d{2}$/.test(r.training_date)&&Number.isInteger(r.trail_number)&&r.trail_number>0&&Number.isFinite(Date.parse(r.updated_at))&&v815TrailPath(s,r.gpx_runner_path,'runner')&&v815TrailPath(s,r.gpx_dog_path,'dog');
}
function v815TrailData(d,dog,loc){
 dog=String(dog||'').trim();loc=String(loc||'').trim();
 if(!dog||dog.length>80||/[\x00-\x1f\x7f]/.test(dog)||loc.length>240)throw Error('Choisis ton chien et vérifie le lieu.');
 if(!d.training_date||!/^\d{4}-\d{2}-\d{2}$/.test(d.training_date)||!Number.isInteger(d.trail_number)||d.trail_number<1||['distance_meters','duration_seconds','trail_age_minutes'].some(k=>d[k]!=null&&(!Number.isInteger(d[k])||d[k]<0)))throw Error('Vérifie la date, le numéro et les mesures de la piste.');
 // Pick only known user-editable fields, never client/participant/owner IDs.
 return {...Object.fromEntries(trainingFields.filter(([k])=>Object.hasOwn(d,k)).map(([k])=>[k,d[k]??null])),dog_name:dog,location:loc||null};
}
async function v815TrailSave(s,row,d,gp,live){
 if(!v815TrailCanUse(s)||!live())throw Error('Contexte non autorisé.');
 if(row.id&&!v815TrailValid(s,row))throw Error('Piste hors périmètre.');
 const files=await gp.save(d.training_date);if(!live())throw Error('Contexte modifié.');
 if(!v815TrailPath(s,files.gpx_runner_path,'runner')||!v815TrailPath(s,files.gpx_dog_path,'dog'))throw Error('Chemin GPX personnel invalide.');
 const payload={...d,...files};
 const result=row.id?await api('personal_training_records_v815?id=eq.'+v743Id(row.id)+'&space_id=eq.'+v743Id(s.id)+'&updated_at=eq.'+encodeURIComponent(row.updated_at),'PATCH',payload):await api('personal_training_records_v815','POST',{...payload,space_id:s.id});
 if(!live()||!Array.isArray(result)||result.length!==1||!v815TrailValid(s,result[0])||(row.id&&result[0].id!==row.id)||Object.entries(files).filter(([k])=>k.endsWith('_path')).some(([k,v])=>result[0][k]!==v))throw Error('Enregistrement non confirmé. Les GPX reçus restent en attente.');
 const errors=await gp.clearInbox();return {...result[0],inboxCleanupErrors:errors||[]};
}
function v815TrailOpen(s,create=false,dog=''){
 if(!v815TrailCanUse(s))return;v815TrailStart=create?{space:s.id,user:session.user.id,dog}:null;current=v815TrailModule;return render();
}
function v820TrailOpenRecord(s,id){
 if(!v815TrailCanUse(s)||!v743ValidId(id))return;
 v815TrailStart={space:s.id,user:session.user.id,id};current=v815TrailModule;return render();
}
async function v815TrailLibrary(c,s,g){
 if(!v815TrailCanUse(s))throw Error('Accès non autorisé.');
 const user=session.user.id,live=()=>v743Live(s,g,user)&&v815TrailCanUse(s)&&current===v815TrailModule&&c.isConnected;
 const initial=v815TrailStart;v815TrailStart=null;const handoff=typeof v833Take==='function'?v833Take(s,v815TrailModule):null;
 const intro=el('div',null,c);intro.className='v812-intro';el('strong','Mes binômes personnels',intro);el('p','Tes entraînements avec tes chiens, indépendamment des inscriptions et des forfaits élèves.',intro);
 const rows=await v743Paged('personal_training_records_v815','space_id=eq.'+v743Id(s.id)+'&select=*','training_date.desc,trail_number.desc,id.asc');
 if(!live())return;if(!Array.isArray(rows)||rows.some(r=>!v815TrailValid(s,r)))throw Error('Historique personnel incohérent.');
 const names=[...new Set([...v815DefaultDogs,...rows.map(r=>r.dog_name)])];
 const top=el('div',null,c);top.className='v812-actions';
 const editor=el('div',null,c);
 function edit(row={},initialDog='',selection=null){
  editor.replaceChildren();const form=el('section',null,editor);form.className='card';el('h3',row.id?'Modifier ma piste':'Nouvelle piste personnelle',form);
  const own=select(form,'Mon propre binôme',[['','Choisir mon chien'],...names.map(n=>[n,'Stéphane · '+n]),['__other__','Autre chien']]);own.value=row.dog_name||initialDog||'';
  const custom=field(form,'Nom de l’autre chien');custom.maxLength=80;custom.parentElement.hidden=true;own.onchange=()=>{custom.parentElement.hidden=own.value!=='__other__';};
  const loc=field(form,'Lieu de la piste',row.location||'');loc.maxLength=240;
  const get=v825Form(form,trainingFields.filter(x=>x[0]!=='location'),{training_date:v82ParisToday(),trail_number:1,...row});get.inputs.location=loc;
  const editorLive=()=>live()&&form.isConnected;
  const gp=gpxPanel(form,get.inputs,s,row,{personal:true,live:editorLive,selection});
  async function saveTrail(openReport=false){const d=v815TrailData(get(),own.value==='__other__'?custom.value:own.value,loc.value),epoch=v821Epoch,reportLive=()=>session?.user?.id===user&&v821Epoch===epoch&&$('space').value===s.slug,popup=openReport?v827Popup():null;let committed=false;try{const saved=await v815TrailSave(s,row,d,gp,editorLive);committed=true;let reportError='';if(popup&&reportLive()){try{await printPedagogy(s,[saved],[],[],[],[],undefined,{personal:true,live:reportLive,popup});}catch(e){if(!popup.closed)popup.close();reportError=' Bilan à rouvrir : '+e.message;}}else if(popup&&!popup.closed)popup.close();if(editorLive()){await render();notice((saved.inboxCleanupErrors.length?'Piste personnelle enregistrée. Certains GPX restent en réception : '+saved.inboxCleanupErrors.join(' ; '):'Piste personnelle enregistrée. Aucun forfait ni présence modifié.')+reportError);}}catch(e){if(popup&&!popup.closed)popup.close();if(committed&&editorLive()){await render();notice('Piste enregistrée. Bilan à rouvrir : '+e.message);return;}throw e;}}button(form,'Enregistrer ma piste',()=>saveTrail());if(v827Owner(s))button(form,'Enregistrer et signer le bilan',()=>saveTrail(true));
  button(form,'Annuler',()=>editor.replaceChildren());
 }
 button(top,'Nouvelle piste personnelle',()=>edit()).className='v812-primary';
 button(top,'Piste avec Thalia',()=>edit({},'Thalia'));
 button(top,'Piste avec Charlotte',()=>edit({},'Charlotte'));
 if(initial&&initial.space===s.id&&initial.user===user){
  if(initial.id){const target=rows.find(r=>r.id===initial.id);if(target){edit(target);editor.scrollIntoView({block:'start',behavior:'smooth'});}else el('p','Cette piste personnelle n’est plus disponible. Consulte l’historique.',editor);}
  else edit({},initial.dog,handoff);
 }
 const report=el('section',null,c);report.className='card';el('h3','Historique de mes pistes',report);
 const filters=el('div',null,report);filters.className='v811-filters';
 const dog=select(filters,'Chien',[['','Tous mes chiens'],...names.map(n=>[n,n])]);
 const from=field(filters,'Du','','date'),to=field(filters,'Au','','date');
 const list=el('div',null,report);
 function selected(){
  if(from.value&&to.value&&from.value>to.value)throw Error('Période incohérente.');
  return rows.filter(r=>(!dog.value||r.dog_name===dog.value)&&(!from.value||r.training_date>=from.value)&&(!to.value||r.training_date<=to.value));
 }
 function draw(){
  list.replaceChildren();let filtered;try{filtered=selected();}catch(e){el('p',e.message,list);return;}
  el('p',filtered.length+' piste(s) · '+filtered.reduce((n,r)=>n+(Number(r.distance_meters)||0),0)+' m renseignés',list);
  if(!filtered.length)el('p','Aucune piste personnelle dans cette sélection.',list);
  for(const r of filtered){const card=el('article',null,list);card.className='card';el('strong','Stéphane · '+r.dog_name+' · '+v84Date(r.training_date+'T12:00:00Z'),card);el('p',[r.location,r.distance_meters!=null?r.distance_meters+' m':null,r.result,r.next_objectives].filter(Boolean).join(' · '),card);const a=el('div',null,card);a.className='v812-actions';button(a,'Modifier la piste',()=>{edit(r);editor.scrollIntoView({block:'start',behavior:'smooth'});});button(a,'Bilan PDF de la piste',()=>printPedagogy(s,[r],[],[],[],[],undefined,{personal:true,live}));}
 }
 dog.onchange=from.onchange=to.onchange=draw;draw();
 button(report,'Générer le bilan PDF de progression',()=>{if(!live())return;if(!dog.value)throw Error('Choisis ton chien.');const rs=selected();if(!rs.length)throw Error('Aucune piste dans cette période.');const dates=rs.map(r=>r.training_date).sort();return printPedagogy(s,rs,[],[],[],[],[from.value||dates[0],to.value||dates.at(-1)],{personal:true,live});});
}

