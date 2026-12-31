'use strict';
// Print-safe report maps: request one visible IGN viewport only, no OSM tiles.
// The GPX overlay is generated locally, north up, with an accurate local scale.
const v827Mercator=p=>{
 const lat=Math.max(-85.05112878,Math.min(85.05112878,p.lat))*Math.PI/180;
 return [(p.lon+180)/360,(1-Math.asinh(Math.tan(lat))/Math.PI)/2];
};
const v827MapSize=[760,350],v827SvgNS='http://www.w3.org/2000/svg';
function v827MapGeometry(traces){
 const [width,height]=v827MapSize;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const [,t] of traces)for(const p of t.points){const [x,y]=v827Mercator(p);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
 if(!Number.isFinite(x0))throw Error('Tracés vides');
 const z=Math.max(0,Math.min(17,Math.floor(Math.log2(Math.min((width-76)/Math.max(x1-x0,1e-10),(height-76)/Math.max(y1-y0,1e-10))/256))));
 const world=256*2**z,left=(x0+x1)/2*world-width/2,top=(y0+y1)/2*world-height/2;
 const xy=p=>{const [x,y]=v827Mercator(p);return [x*world-left,y*world-top]};
 const lat=Math.atan(Math.sinh(Math.PI*(1-(y0+y1))))*180/Math.PI;
 const metresPerPixel=40075016.68557849*Math.cos(lat*Math.PI/180)/world;
 const approx=metresPerPixel*110,power=10**Math.floor(Math.log10(approx)),meters=[5,2,1].map(n=>n*power).find(n=>n<=approx)||power;
 return {width,height,z,world,left,top,xy,meters,scalePx:meters/metresPerPixel};
}
function v827WMTS(kind){return 'https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER='+(kind==='sat'?'ORTHOIMAGERY.ORTHOPHOTOS':'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2')+'&STYLE=normal&FORMAT=image/'+(kind==='sat'?'jpeg':'png')+'&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';}
function v827Tiles(g,kind){
 const tiles=[],n=2**g.z;
 for(let y=Math.floor(g.top/256);y<=Math.floor((g.top+g.height-0.01)/256);y++)for(let x=Math.floor(g.left/256);x<=Math.floor((g.left+g.width-0.01)/256);x++){
  if(y<0||y>=n)continue;tiles.push({x:x*256-g.left,y:y*256-g.top,url:v827WMTS(kind).replace('{z}',g.z).replace('{x}',(x%n+n)%n).replace('{y}',y)});
 }return tiles;
}
async function v827TileImage(url,signal){
 const r=await fetch(url,{signal,credentials:'omit'});
 if(!r.ok||!/^image\/(png|jpeg)$/i.test((r.headers.get('content-type')||'').split(';')[0]))throw Error('Fond cartographique indisponible');
 const b=await r.blob();if(!b.size||b.size>2000000)throw Error('Tuile invalide');
 const image=await createImageBitmap(b);try{if(image.width!==256||image.height!==256)throw Error('Tuile invalide');}finally{image.close();}
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(b)});
}
async function v827ReportMap(d,box,traces,kind,live=()=>true){
 const g=v827MapGeometry(traces),figure=d.createElement('figure');figure.className='v827-map';box.append(figure);
 const make=(tag,attrs,parent)=>{const n=d.createElementNS(v827SvgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent.append(n);return n};
 const svg=make('svg',{viewBox:'0 0 '+g.width+' '+g.height,role:'img','aria-label':'Tracés GPS, traceur bleu et binôme rouge'},figure);
 make('rect',{width:g.width,height:g.height,fill:'#f2f5f5'},svg);
 const backdrop=make('g',{},svg),grid=make('g',{stroke:'#d7e0e0','stroke-width':1},backdrop);
 for(let x=0;x<=g.width;x+=60)make('path',{d:'M'+x+' 0V'+g.height},grid);
 for(let y=0;y<=g.height;y+=60)make('path',{d:'M0 '+y+'H'+g.width},grid);
 const tiles=make('g',{},backdrop);
 const paths=make('g',{'stroke-linejoin':'round','stroke-linecap':'round'},svg);
 for(const [k,t] of traces){
  const color=k==='runner'?'#155dd0':'#d11f36';
  for(const seg of t.segs){const points=seg.map(p=>g.xy(p).map(n=>n.toFixed(2)).join(',')).join(' ');if(!points)continue;make('polyline',{points,stroke:'#fff','stroke-width':k==='runner'?7:4,fill:'none'},paths);make('polyline',{points,stroke:color,'stroke-width':k==='runner'?5.4:2.9,fill:'none'},paths);}
  for(const [i,p] of [t.points[0],t.points.at(-1)].entries()){const [cx,cy]=g.xy(p);make('circle',{cx,cy,r:i?4.8:5.5,stroke:'#fff','stroke-width':1.7,fill:i?color:'#fff'},paths);if(!i)make('circle',{cx,cy,r:3,fill:color},paths);}
 }
 const text=(x,y,label,opts={})=>{const n=make('text',{x,y,fill:'#17212b','font-size':12,'font-family':'Arial, sans-serif',...opts},svg);n.textContent=label;return n};
 make('rect',{x:g.width-43,y:9,width:33,height:43,rx:4,fill:'#fff',opacity:.93},svg);text(g.width-26,21,'N',{'text-anchor':'middle','font-weight':'bold'});make('path',{d:'M'+(g.width-26)+' 24l-7 15 7-4 7 4Z',fill:'#17212b'},svg);
 const bar=Math.min(g.scalePx,g.width-35);
 if(Number.isFinite(bar)&&bar>0){make('rect',{x:8,y:g.height-32,width:bar+16,height:25,rx:3,fill:'#fff',opacity:.95},svg);make('path',{d:'M15 '+(g.height-15)+'v5h'+bar+'v-5',fill:'none',stroke:'#17212b','stroke-width':2},svg);text(15,g.height-18,g.meters>=1000?(g.meters/1000)+' km':g.meters+' m',{'font-size':11});}
 const caption=d.createElement('figcaption');caption.textContent='Nord en haut · Bleu : traceur · Rouge : binôme · Schéma GPS sans fond';figure.append(caption);
 if(kind==='local')return false;
 const list=v827Tiles(g,kind),abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),6500);
 try {
  if(!list.length||list.length>15)throw Error('Emprise cartographique indisponible');
  const results=[];for(let i=0;i<list.length;i+=4){if(!live())throw Error('Contexte modifié');const batch=await Promise.all(list.slice(i,i+4).map(async tile=>({...tile,href:await v827TileImage(tile.url,abort.signal)})));results.push(...batch);}
  if(!live())throw Error('Contexte modifié');
  for(const t of results){const n=make('image',{x:t.x,y:t.y,width:256,height:256,href:t.href},tiles);n.setAttributeNS('http://www.w3.org/1999/xlink','href',t.href);}
  grid.remove();caption.textContent='Nord en haut · Bleu : traceur · Rouge : binôme · '+(kind==='sat'?'Photographies aériennes':'Plan IGN')+' · © IGN – Géoplateforme';return true;
 }catch{abort.abort();tiles.replaceChildren();caption.textContent='Nord en haut · Bleu : traceur · Rouge : binôme · Fond IGN indisponible : schéma GPS';return false;}finally{clearTimeout(timeout);}
}
// Faithful scan cleanup: subtract the local paper background without generating
// or redrawing handwriting. Preserve opacity and crop to the ink's actual bounds.
async function v827CleanSignature(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||!file.size||file.size>3000000)throw Error('Choisis un scan PNG, JPG ou WebP de moins de 3 Mo.');
 const bitmap=await createImageBitmap(file);
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width>6000||bitmap.height>6000)throw Error('Dimensions du scan non valides.');
  const factor=Math.min(1,1200/Math.max(bitmap.width,bitmap.height)),width=Math.max(1,Math.round(bitmap.width*factor)),height=Math.max(1,Math.round(bitmap.height*factor));
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.drawImage(bitmap,0,0,width,height);
  const image=ctx.getImageData(0,0,width,height),a=image.data,stride=width+1,lum=new Float32Array(stride*(height+1)),chrom=new Float32Array(lum.length);
  for(let y=0;y<height;y++){let ls=0,cs=0;for(let x=0;x<width;x++){const i=4*(y*width+x),p=(y+1)*stride+x+1;ls+=a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722;cs+=a[i]-a[i+2];lum[p]=lum[p-stride]+ls;chrom[p]=chrom[p-stride]+cs;}}
  const avg=(table,x0,y0,x1,y1)=>(table[y1*stride+x1]-table[y1*stride+x0]-table[y0*stride+x1]+table[y0*stride+x0])/((x1-x0)*(y1-y0));
  const radius=Math.max(12,Math.round(Math.max(width,height)/35)),mask=new Uint8ClampedArray(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=y*width+x,i=p*4,x0=Math.max(0,x-radius),y0=Math.max(0,y-radius),x1=Math.min(width,x+radius+1),y1=Math.min(height,y+radius+1),brightness=a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722,contrast=avg(lum,x0,y0,x1,y1)-brightness,chroma=avg(chrom,x0,y0,x1,y1)-(a[i]-a[i+2]);
   const score=contrast+Math.max(0,chroma)*.42;mask[p]=x>=4&&y>=4&&x<width-4&&y<height-4&&contrast>6?Math.max(0,Math.min(255,(score-13)*6)):0;
  }
  let x0=width,y0=height,x1=-1,y1=-1,count=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=y*width+x,i=p*4;let alpha=mask[p];if(alpha>0){let neighbours=0;for(let yy=Math.max(0,y-1);yy<=Math.min(height-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(width-1,x+1);xx++)if(mask[yy*width+xx]>65)neighbours++;if(neighbours<2)alpha=0;}
   a[i]=25;a[i+1]=39;a[i+2]=75;a[i+3]=alpha;if(alpha>65){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);count++;}}
  if(count<12||x1<=x0||y1<=y0)throw Error('Aucun tracé manuscrit clairement détecté : utilise un scan plus contrasté.');
  ctx.putImageData(image,0,0);const pad=12,crop=document.createElement('canvas');crop.width=x1-x0+1+pad*2;crop.height=y1-y0+1+pad*2;crop.getContext('2d').drawImage(canvas,x0,y0,x1-x0+1,y1-y0+1,pad,pad,x1-x0+1,y1-y0+1);
  const value=crop.toDataURL('image/png').split(',')[1];if(value.length>1000000)throw Error('Scan nettoyé trop volumineux.');return value;
 }finally{bitmap.close();}
}
const v827ImageUri=asset=>'data:image/png;base64,'+asset.png_base64;
const v827ValidAsset=(a,s)=>!!a&&a.space_id===s.id&&a.owner_user_id===session?.user?.id&&v743ValidId(a.id)&&typeof a.png_base64==='string'&&a.png_base64.length<=1000000&&/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(a.png_base64);
const v827Hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
async function v827ReportIdentity(rows,parts,period,personal){
 const ids=rows.map(r=>r.id).sort();if(!ids.length||ids.some(x=>!v743ValidId(x))||new Set(ids).size!==ids.length)throw Error('Bilan non enregistré ou incomplet.');
 return {key:await v827Hash(JSON.stringify([personal?'personal':'student',ids,period||null])),fingerprint:await v827Hash(JSON.stringify([1,parts,period||null]))};
}
function v827Owner(s){return s?.slug==='bdsp'&&s.role==='admin'&&session?.user?.id===v743Owner;}
function v827Popup(){const w=window.open('','_blank');if(!w)throw Error('Autorise les fenêtres contextuelles pour le bilan PDF.');w.document.title='Préparation du bilan';w.document.body.textContent='Enregistrement et préparation du bilan…';return w;}
async function v827ReportSignature(w,d,add,parent,s,options,uid,epoch,identity){
 const live=()=>!w.closed&&session?.user?.id===uid&&v821Epoch===epoch&&$('space').value===s.slug&&(!options.live||options.live());
 if(!v827Owner(s)||uid!==v743Owner||!live())return;
 const footer=add('footer',null,parent);footer.className='v827-signature';
 const info=add('div',null,footer),ink=add('div',null,footer);ink.className='v827-ink';
 add('strong','Stéphane Jeannerey',info);add('p','Éducateur comportementaliste canin · Instructeur certifié EMP · Instructeur certifiant AMI',info);
 const signed=add('p','Chargement de la validation…',info),img=add('img',null,ink);img.alt='Signature manuscrite de l’instructeur';img.hidden=true;
 const controls=add('div',null,footer);controls.className='v824-no-print v827-signature-controls';
 const apply=add('button','Valider et signer ce bilan',controls),remove=add('button','Retirer la signature',controls);
 const msg=add('p','Chargement sécurisé…',controls);msg.setAttribute('role','status');
 const details=add('details',null,controls);add('summary','Changer le scan de signature',details);
 const label=add('label','Choisir le scan de signature (PNG, JPG ou WebP) : ',details),input=add('input',null,label);input.type='file';input.accept='image/png,image/jpeg,image/webp';
 const preview=add('img',null,details);preview.hidden=true;preview.alt='Aperçu du scan nettoyé';preview.className='v827-scan-preview';
 const save=add('button','Enregistrer le scan dans mon espace privé',details);save.disabled=true;
 let asset=null,validation=null,pending=null,working=false;
 const scope='space_id=eq.'+encodeURIComponent(s.id),assetFields='id,space_id,owner_user_id,png_base64,created_at',validationFields='space_id,owner_user_id,report_key,fingerprint,signature_id,signed_at';
 const alive=()=>{if(!live())throw Error('Connexion ou structure modifiée : ouvre à nouveau le bilan.');};
 const clear=()=>{img.hidden=true;img.removeAttribute('src');};
 const validRow=r=>r&&r.space_id===s.id&&r.owner_user_id===uid&&r.report_key===identity.key&&v743ValidId(r.signature_id)&&/^[0-9a-f]{64}$/.test(r.fingerprint)&&Number.isFinite(Date.parse(r.signed_at));
 const state=()=>{apply.disabled=working||!asset||!identity;remove.disabled=working||!validation;save.disabled=working||!pending;input.disabled=working;};
 const show=(a,v)=>{clear();img.src=v827ImageUri(a);img.hidden=false;signed.textContent='Validé et signé le '+new Date(v.signed_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'});msg.textContent='Signature conservée en ligne pour ce bilan.';};
 async function load(){
  alive();if(!identity){signed.textContent='Bilan non enregistré';msg.textContent='Enregistre la piste avant de signer.';return;}
  const [assets,rows]=await Promise.all([api('report_signature_assets_v827?'+scope+'&select='+assetFields+'&order=created_at.desc,id.desc&limit=1'),api('report_validations_v827?'+scope+'&report_key=eq.'+identity.key+'&select='+validationFields)]);alive();
  if(!Array.isArray(assets)||assets.length>1||assets.some(a=>!v827ValidAsset(a,s))||!Array.isArray(rows)||rows.length>1||rows.some(r=>!validRow(r)))throw Error('Bibliothèque de signature incohérente.');
  asset=assets[0]||null;validation=rows[0]||null;clear();
  if(validation?.fingerprint===identity.fingerprint){let old=asset;if(old?.id!==validation.signature_id){const saved=await api('report_signature_assets_v827?'+scope+'&id=eq.'+validation.signature_id+'&select='+assetFields);alive();if(!Array.isArray(saved)||saved.length!==1||!v827ValidAsset(saved[0],s))throw Error('Scan signé indisponible.');old=saved[0];}show(old,validation);}
  else {signed.textContent=validation?'Bilan modifié depuis sa dernière signature — à valider de nouveau.':'Bilan non signé';msg.textContent=asset?'Scan privé disponible. Vérifie le bilan avant de signer.':'Sélectionne ton scan de signature.';}
 }
 async function run(fn){if(working)return;working=true;state();try{alive();await fn();}catch(e){if(!w.closed)msg.textContent=e.message;}finally{working=false;state();}}
 input.onchange=()=>run(async()=>{pending=null;preview.hidden=true;preview.removeAttribute('src');if(!input.files[0])return;pending=await v827CleanSignature(input.files[0]);alive();preview.src='data:image/png;base64,'+pending;preview.hidden=false;msg.textContent='Scan nettoyé. Vérifie l’aperçu puis enregistre-le dans ton compte.';});
 save.onclick=()=>run(async()=>{if(!pending||!w.confirm('Enregistrer ce scan privé pour tes prochains bilans ?'))return;const rows=await api('report_signature_assets_v827?select='+assetFields,'POST',{space_id:s.id,png_base64:pending});alive();if(!Array.isArray(rows)||rows.length!==1||!v827ValidAsset(rows[0],s)||rows[0].png_base64!==pending)throw Error('Enregistrement du scan non confirmé.');asset=rows[0];pending=null;details.open=false;input.value='';preview.hidden=true;preview.removeAttribute('src');msg.textContent='Scan privé enregistré. Les anciens bilans signés conservent leur scan.';});
 apply.onclick=()=>run(async()=>{if(!asset||!identity||!w.confirm('Confirmer la validation et la signature de ce bilan ?'))return;const rows=await api('rpc/save_report_validation_v827','POST',{p_space_id:s.id,p_report_key:identity.key,p_fingerprint:identity.fingerprint,p_signature_id:asset.id,p_previous_signed_at:validation?.signed_at||null});alive();if(!Array.isArray(rows)||rows.length!==1||!validRow(rows[0])||rows[0].fingerprint!==identity.fingerprint||rows[0].signature_id!==asset.id)throw Error('Signature non confirmée. Actualise le bilan.');validation=rows[0];show(asset,validation);});
 remove.onclick=()=>run(async()=>{if(!validation||!w.confirm('Retirer la signature conservée de ce bilan ?'))return;const result=await api('rpc/remove_report_validation_v827','POST',{p_space_id:s.id,p_report_key:identity.key,p_signed_at:validation.signed_at});alive();if(result!==true)throw Error('Retrait non confirmé. Actualise le bilan.');validation=null;clear();signed.textContent='Bilan non signé';msg.textContent='Signature retirée de ce bilan.';});
 working=true;state();try{await load();}catch(e){signed.textContent='Validation non vérifiée';msg.textContent=e.message;}finally{working=false;state();}
}
const v827PrintCss=`
@page{size:A4 portrait;margin:9mm}
*{box-sizing:border-box}body{font:11pt Arial,sans-serif;color:#17212b;margin:14px auto;padding:10px;max-width:210mm;background:#f7f8f8}
.v827-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:12px}
button{font:inherit;padding:9px 13px;border:1px solid #bac6ce;border-radius:5px;background:#fff;color:#17212b;cursor:pointer}button:disabled{opacity:.5;cursor:default}
.v827-sheet{background:#fff;padding:6mm;max-width:192mm;margin:0 auto}
.v827-header{display:flex;align-items:center;gap:10px;border-bottom:1px solid #84949b;padding-bottom:7px;margin-bottom:7px}.v827-header img{width:53px;height:53px;object-fit:contain;flex:none}.v827-header h1{font-size:17pt;margin:0 0 3px}.v827-brand{font-size:10pt;color:#42505b}
.v827-section{margin:0 0 9px}.v827-section h2{font-size:13pt;margin:7px 0 6px;padding-bottom:4px;border-bottom:1px solid #dae0e1}
.v827-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 14px;align-items:start}.v827-facts p{margin:0;line-height:1.24;white-space:pre-wrap;overflow-wrap:anywhere;min-width:0;font-size:10pt}.v827-facts p strong{color:#384953}
.v827-wide{grid-column:1/-1}.v827-map{margin:9px 0 6px;break-inside:avoid}.v827-map svg{display:block;width:100%;height:auto;border:1px solid #bcc8ce;overflow:hidden}.v827-map figcaption{font-size:8.5pt;margin:3px 0;color:#41525c}
.v827-signature{display:grid;grid-template-columns:minmax(0,1fr) 40mm;gap:4px 10px;align-items:center;border-top:1px solid #84949b;padding-top:8px;margin-top:8px;break-inside:avoid;font-size:10pt}.v827-signature p{margin:2px 0;line-height:1.23}.v827-ink{text-align:center}.v827-ink img{max-width:40mm;height:30mm;object-fit:contain;object-position:center}.v827-signature-controls{grid-column:1/-1;background:#f3f6f7;padding:8px;border-radius:5px}.v827-signature-controls button{margin:3px 5px 3px 0}.v827-signature-controls input{max-width:100%}.v827-scan-preview{display:block;max-width:160px;height:100px;object-fit:contain}.v827-scan-preview[hidden],.v827-ink img[hidden]{display:none}
.v827-personal{font-size:9pt;margin:4px 0}
@media screen and (max-width:540px){body{padding:5px;margin:0}.v827-sheet{padding:10px}.v827-facts{grid-template-columns:1fr}.v827-header h1{font-size:15pt}.v827-signature{grid-template-columns:1fr 30mm}.v827-ink img{max-width:30mm;height:27mm}}
.v827-printing .v827-sheet{width:192mm;max-width:none;padding:0;margin:0}
.v827-printing .v827-facts{grid-template-columns:repeat(2,minmax(0,1fr))}
.v827-printing .v827-signature{grid-template-columns:minmax(0,1fr) 40mm}
.v827-printing .v827-no-print,.v827-printing .v824-no-print{display:none!important}
@media print{body{margin:0;padding:0;background:#fff;max-width:none}.v827-sheet{width:192mm;max-width:none;padding:0;margin:0}.v827-no-print,.v824-no-print{display:none!important}.v827-facts{grid-template-columns:repeat(2,minmax(0,1fr))}.v827-signature{grid-template-columns:minmax(0,1fr) 40mm}.v827-section,.v827-map,.v827-signature{break-inside:avoid}.v827-progress .v827-section+.v827-section{break-before:page}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
`;
function v827FitPrint(w,d,sheet,single){
 const fit=()=>{d.body.classList.add('v827-printing');sheet.style.zoom='1';if(single){const height=sheet.getBoundingClientRect().height,limit=271*96/25.4;if(height>limit)sheet.style.zoom=String(Math.min(1,limit/height));}};
 const reset=()=>{sheet.style.zoom='';d.body.classList.remove('v827-printing');};
 w.addEventListener('beforeprint',fit);w.addEventListener('afterprint',reset);
 return {fit,reset};
}
