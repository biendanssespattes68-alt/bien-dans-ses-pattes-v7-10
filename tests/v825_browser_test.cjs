'use strict';
// Fictitious local browser test. No calls to Supabase or external providers.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 // localhost is a secure context even without TLS.
 await page.route('http://localhost:8825/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><input id="space" value="bdsp"><main id="root"></main>'}));
 await page.goto('http://localhost:8825/');page.setDefaultTimeout(5000);page.on('pageerror',e=>console.error('page error',e.message));
 await page.evaluate(()=>{
  window.el=(tag,text,parent)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;parent?.append(n);return n;};
  window.button=(p,l,fn)=>{const n=el('button',l,p);n.onclick=async()=>{n.disabled=true;try{await fn()}finally{n.disabled=false}};return n;};
  window.field=(p,l,v,t)=>{const lab=el('label',l,p),n=el('input',null,lab);n.type=t||'text';n.value=v||'';return n;};
  window.select=(p,l,opts)=>{const n=el('select',null,el('label',l,p));for(const [v,t] of opts){el('option',t,n).value=v;}return n;};
  window.$=id=>document.getElementById(id);window.session={user:{id:'other-admin'}};window.v743Owner='owner';window.generation=1;
  window.metadata=[];window.objects=new Map();window.attempts=[];window.fail=true;
  window.api=async(p,m,body)=>{if(m==='POST'){metadata.push(body);return [body]}return metadata.filter(x=>p.includes('id=eq.'+x.id));};
  window.v819Hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join(',');
  window.v81CanManage=()=>true;
 });
 await page.addScriptTag({path:path.join(root,'gallery.js')});
 await page.addScriptTag({path:path.join(root,'pedagogy-v825.js')});
 await page.evaluate(()=>{
  galleryStorage=async(path,method,file,live)=>{if(!live())throw Error('Contexte');if(method==='GET'){if(!objects.has(path))throw Error('Missing');return objects.get(path)}attempts.push(file.name);if(file.name==='photo-42.jpg'&&fail){fail=false;throw Error('Interruption fictive')}objects.set(path,file);};
  galleryBatchForm($('root'),{id:'space-id',slug:'bdsp'},1,{id:'album',space_id:'space-id',visibility:'private'},true,[{id:'pupil',firstname:'Pupil',lastname:'Fictif'}],()=>{});
 });
 const input=page.locator('input[type=file]');assert.equal(await input.getAttribute('multiple')!==null,true);
 await page.getByLabel('Destinataire').selectOption('pupil');
 await input.setInputFiles(Array.from({length:100},(_,i)=>({name:'photo-'+i+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from('fixture-'+i)})));
 await page.getByRole('button',{name:'Déposer les fichiers'}).click();
 await page.getByText(/99 \/ 100 fichier/).waitFor();
 assert.equal(await page.evaluate(()=>metadata.length),100);
 assert.equal(await page.evaluate(()=>objects.size),99);
 assert.equal(await page.evaluate(()=>metadata.every(m=>m.client_id==='pupil'&&m.share_with_client===true&&!('publication_authorized' in m))),true);
 await page.getByRole('button',{name:'Réessayer les échecs'}).click();
 await page.getByText(/100 \/ 100 fichier/).waitFor();
 assert.equal(await page.evaluate(()=>metadata.length),100);
 assert.equal(await page.evaluate(()=>objects.size),100);
 assert.equal(await page.evaluate(()=>attempts.length),101);
 // The proprietor's automatic approval must follow actual bytes, including retries.
 await page.evaluate(()=>{
  $('root').replaceChildren();window.session.user.id='owner';metadata.length=0;objects.clear();attempts.length=0;
  window.approvals=[];window.rejectStorage=true;window.lostApproval=true;
  const album={id:'album',title:'Collectif fictif',space_id:'space-id',visibility:'members',active:true,allow_member_uploads:true};
  window.v826FixtureAlbum=album;
  galleryStorage=async(path,method='GET',file,live=()=>true)=>{
   if(!live())throw Error('Contexte');if(method==='GET'){if(!objects.has(path))throw Error('Missing');return objects.get(path)}
   attempts.push(file.name);if(file.name==='second.jpg'&&rejectStorage){rejectStorage=false;throw Error('Interruption fictive')}
   if(objects.has(path))throw Error('Already stored');objects.set(path,file);
  };
  window.api=async(p,m,body)=>{
   if(p==='rpc/approve_own_gallery_upload_v826'){const media=metadata.find(x=>x.id===body.p_media_id);if(!media||!objects.has(media.file_path))throw Error('Bytes missing');approvals.push(media.id);media.moderation_status='approved';media.publication_authorized=true;if(lostApproval){lostApproval=false;throw Error('Response lost')}return true;}
   if(p==='rpc/withdraw_gallery_media'){const media=metadata.find(x=>x.id===body.p_media_id);media.withdrawn_at='2026-12-30T12:00:00Z';return true;}
   if(p.startsWith('media_albums?'))return [album];
   if(p.startsWith('media_reports?'))return [{id:'report',media_id:metadata[0]?.id,reason:'Signalement conservé',status:'pending'}];
   if(p.startsWith('clients?'))return [];
   if(m==='POST'&&p==='media_files'){metadata.push({...body,moderation_status:'pending'});return [body];}
   if(p.startsWith('media_files?'))return metadata;
   throw Error('Unexpected '+p);
  };
  window.notice=()=>{};window.render=async()=>{$('root').replaceChildren();return gallery($('root'),{id:'space-id',slug:'bdsp',role:'admin'},1);};
  galleryBatchForm($('root'),{id:'space-id',slug:'bdsp'},1,album,true,[],render);
 });
 await page.locator('input[type=file]').setInputFiles(['first.jpg','second.jpg'].map(name=>({name,mimeType:'image/jpeg',buffer:Buffer.from(name)})));
 await page.getByRole('button',{name:'Déposer les fichiers'}).click();
 await page.getByText(/0 \/ 2 fichier/).waitFor();
 assert.equal(await page.evaluate(()=>[metadata.length,objects.size,approvals.length,metadata.filter(x=>x.moderation_status==='approved').length]).then(a=>a.join(',')),'2,1,1,1');
 await page.getByRole('button',{name:'Réessayer les échecs'}).click();
 await page.getByText(/2 \/ 2 fichier/).waitFor();
 assert.equal(await page.evaluate(()=>metadata.every(x=>x.moderation_status==='approved'&&x.publication_authorized&&!('communication_authorized' in x))),true);
 assert.equal(await page.evaluate(()=>[metadata.length,objects.size,approvals.length].join(',')),'2,2,3');
 await page.getByRole('button',{name:'Voir les fichiers importés'}).click();
 await page.getByText('first.jpg',{exact:true}).waitFor();
 assert.equal(await page.locator('.gallery-item').count(),2);
 page.once('dialog',d=>d.accept('Motif fictif'));
 await page.locator('.gallery-item').filter({hasText:'first.jpg'}).getByRole('button',{name:'Retirer',exact:true}).click();
 await page.waitForFunction(()=>document.querySelectorAll('.gallery-item').length===1);
 assert.equal(await page.getByText('first.jpg',{exact:true}).count(),0);
 await page.getByText(/Signalement conservé/).waitFor();
 await page.evaluate(render=>window.render(),null);
 assert.equal(await page.locator('.gallery-item').count(),1);
 assert.equal(await page.getByText('second.jpg',{exact:true}).count(),1);

 const result=await page.evaluate(()=>{
   const parse=x=>v825GpxMetadata(new DOMParser().parseFromString(x,'application/xml'));
   const none=parse('<gpx><trk><trkseg><trkpt lat="47" lon="7"><time>2026-12-30T10:00:00Z</time></trkpt></trkseg></trk></gpx>');
   const valid=parse('<gpx><metadata><extensions><location>Florival</location><weather>Pluie</weather><temperature unit="C">5</temperature><wind_speed unit="km/h">12</wind_speed><traceur_name>Fictif</traceur_name></extensions></metadata></gpx>');
   const invalid=parse('<gpx><metadata><extensions><temperature>99</temperature><wind_speed unit="m/s">12</wind_speed><weather>Pluie</weather><weather>Soleil</weather></extensions></metadata></gpx>');
   const contact=v825ContactMatches([{email:'e@f.test',phone:'+33612345678',active:false}],{email:'x@f.test',num:'06 12 34 56 78'});
   return {none,valid,invalid,matches:contact.length};
 });
 assert.deepEqual(result.none,{});assert.deepEqual(result.valid,{location:'Florival',weather:'Pluie',temperature:5,wind_speed:'12 km/h',traceur_name:'Fictif'});assert.deepEqual(result.invalid,{});assert.equal(result.matches,1);
 // Exercise the real pedagogical form with no reservation/participation.
 const app=require('node:fs').readFileSync(path.join(root,'app.js'),'utf8');
 await page.evaluate(()=>{
  $('root').replaceChildren();window.today=()=> '2026-12-30';window.v82ParisToday=today;window.v815TrailCanUse=()=>false;
  window.person=x=>x?[x.firstname,x.lastname].join(' '):'';
  window.v82ProgressPanel=()=>{};window.render=async()=>{};window.notice=()=>{};window.v821Epoch=1;window.v827Owner=()=>true;window.reportCalls=[];window.v827Popup=()=>({closed:false,close(){this.closed=true}});window.printPedagogy=async(s,rows,ps,clients,dogs,sessions,period,options)=>{if(!options.live()||!options.popup)throw Error('Missing report context');reportCalls.push({rows,ps});};
  window.formFields=(p,defs,row)=>{const inputs={};for(const [k,l,t,choices] of defs){inputs[k]=choices?select(p,l,choices):field(p,l,row[k],t);if(choices&&row[k]!=null)inputs[k].value=row[k];}const get=()=>Object.fromEntries(defs.map(([k,l,t])=>[k,t==='number'?(inputs[k].value===''?null:Number(inputs[k].value)):inputs[k].value||null]));get.inputs=inputs;return get};
  window.gpxPanel=()=>({save:async()=>({}),clearInbox:async()=>[]});
  window.writes=[];window.api=async(p,m,body)=>{
   if(m==='POST'){writes.push({p,body});return [{...body.p_record,id:body.p_record.id,participant_id:'internal'}];}
   if(p.startsWith('clients?'))return [{id:'client',active:true,firstname:'Élève',lastname:'Fictif'}];
   if(p.startsWith('dogs?'))return [{id:'dog',client_id:'client',active:true,name:'Fido'}];
   return [];
  };
  window.field=(p,l,v,t)=>{const lab=el('label',l,p),n=el('input',null,lab);n.type=t||'text';n.value=v??'';return n;};
 });
 await page.addScriptTag({content:app.slice(app.indexOf('function normSearch('),app.indexOf('function parseGPX('))});
 await page.addScriptTag({content:app.slice(app.indexOf('const trainingFields='),app.indexOf('async function exams('))});
 await page.evaluate(()=>pedagogy($('root'),{id:'space-id',slug:'bdsp',role:'admin'},1));
 await page.getByRole('button',{name:'Nouvelle piste',exact:true}).click();
 await page.locator('select').filter({has:page.locator('option[value="independent:dog"]')}).selectOption('independent:dog');
 await page.getByLabel('Localisation',{exact:true}).fill('Lieu fictif');
 await page.getByLabel('Nom du traceur',{exact:true}).fill('Traceur fictif');
 await page.locator('select').filter({has:page.locator('option[value="Double"]')}).selectOption('Double');
 await page.getByRole('button',{name:'Enregistrer et signer le bilan',exact:true}).click();
 await page.waitForFunction(()=>writes.length===1&&reportCalls.length===1);
 assert.equal(await page.evaluate(()=>reportCalls[0].rows[0].id===writes[0].body.p_record.id&&reportCalls[0].ps[0].dog_id==='dog'),true);
 const w=await page.evaluate(()=>writes[0]);assert.equal(w.p,'rpc/save_independent_trail_v825');assert.equal(w.body.p_dog_id,'dog');assert.equal(w.body.p_client_id,'client');assert.equal(w.body.p_record.location,'Lieu fictif');assert.equal(w.body.p_record.traceur_name,'Traceur fictif');assert.equal(w.body.p_record.blind_type,'Double');

 console.log('V825: 100 selected photos, one interrupted/retried, no duplicate metadata, private recipient, owner auto-approval with storage/response retries, withdrawal and reports, optional GPX metadata and normalized contact matching OK');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
