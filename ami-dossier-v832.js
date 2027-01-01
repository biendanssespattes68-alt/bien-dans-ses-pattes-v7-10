'use strict';
// V8.32 — assemble a private AFC transmission dossier in the browser.
// This is an administrative cover sheet, never an AMI/AFC certificate or grid.
const v832Fees=Object.freeze({MT1:60,MT2:100,MT3:100,MT4:100,MT5:100});
const v832MaxPdf=10485760;
const v832CanUse=s=>s?.slug==='bdsp'&&v81CanManage(s);
function v832Fee(level){if(!Object.hasOwn(v832Fees,level))throw Error('Niveau AMI MT1 à MT5 requis.');return v832Fees[level];}
function v832ExamFee(row,level){return row?.id&&(['passed','failed','cancelled'].includes(row.result)||row.level===level&&row.exam_fee!=null)?row.exam_fee:v832Fee(level);}
function v832FeeValue(value){const str=String(value??'').trim();if(!/^\d+(?:\.\d{1,2})?$/.test(str)||Number(str)>999999.99)throw Error('Indique un tarif d’examen valide en euros.');return Number(str);}
function v832Membership(rows,date){
 const valid=rows.filter(r=>v814ValidAt([r],date));
 if(valid.length!==1)throw Error(valid.length?'Plusieurs adhésions AFC valables : vérifier la période et le numéro dans le dossier.':'Adhésion AFC à vérifier pour la date de l’examen.');return valid[0];
}
function v832Check(live){if(!live())throw Error('Compte, structure ou dossier modifié : aucun export effectué.');}
async function v832Load(s,examId,live){
 v832Check(live);if(!v832CanUse(s))throw Error('Accès au dossier AFC non autorisé.');
 const id=v743Id(s.id),rid=v743Id(examId);
 const exams=await api('certifications?space_id=eq.'+id+'&id=eq.'+rid+'&select=id,space_id,client_id,dog_id,issuing_organization,level,exam_date,result,attempt_number,examiner_name,ami_exam_location,ami_traceur_name,ami_grid_reference,ami_score,ami_min_score,ami_eliminatory');
 v832Check(live);const r=exams?.[0];
 if(!Array.isArray(exams)||exams.length!==1||r.id!==rid||r.space_id!==id||!v82IsAmi(r)||!Object.hasOwn(v832Fees,r.level)||!['passed','failed'].includes(r.result)||!v743ValidId(r.client_id)||!v743ValidId(r.dog_id))throw Error('Un dossier AMI MT1 à MT5 avec décision enregistrée est nécessaire.');
 const [cs,ds]=await Promise.all([
  api('clients?space_id=eq.'+id+'&id=eq.'+v743Id(r.client_id)+'&select=id,space_id,firstname,lastname,person_id'),
  api('dogs?client_id=eq.'+v743Id(r.client_id)+'&id=eq.'+v743Id(r.dog_id)+'&select=id,client_id,name,breed,sex,birth_date,identification_number')
 ]);v832Check(live);
 const c=cs?.[0],d=ds?.[0];
 if(!Array.isArray(cs)||cs.length!==1||c.id!==r.client_id||c.space_id!==id||!v743ValidId(c.person_id)||!Array.isArray(ds)||ds.length!==1||d.id!==r.dog_id||d.client_id!==c.id)throw Error('Le conducteur et le chien ne correspondent pas au dossier.');
 if(!String(c.firstname||'').trim()||!String(c.lastname||'').trim()||!String(d.name||'').trim())throw Error('Compléter les noms du conducteur et du chien dans leur fiche.');
 if(!String(r.examiner_name||'').trim())throw Error('Renseigner le nom de l’examinateur sur le dossier enregistré.');
 if(!String(d.identification_number||'').trim())throw Error('Renseigner le numéro de puce / identification dans la fiche du chien avant transmission.');
 const member=v832Membership(await v814Load(s,c.person_id),r.exam_date);v832Check(live);
 const evidenceError=v82AmiEvidenceError(r);if(evidenceError)throw Error(evidenceError);
 return {r,c,d,member};
}
function v832Rows(x){
 const {r,c,d,member:m}=x;
 return [
 ['section','Conducteur et chien'],['Conducteur',[c.firstname,c.lastname].join(' ')],['Chien',d.name],['Race / type',d.breed],['Sexe',d.sex==='male'?'Mâle':d.sex==='female'?'Femelle':d.sex],['Naissance du chien',d.birth_date?v742Date(d.birth_date):null],['Puce / identification',d.identification_number],
 ['section','Adhésion AFC'],['Numéro adhérent AFC',m.membership_number||'Voir le justificatif joint'],['Période vérifiée',v742Date(m.valid_from)+' au '+v742Date(m.valid_until)],['Vérification',m.verified_at?v742Timestamp(m.verified_at):null],
 ['section','Examen mantrailing AMI'],['Niveau',r.level],['Date',v742Date(r.exam_date)],['Lieu',r.ami_exam_location],['Traceur',r.ami_traceur_name],['Examinateur',r.examiner_name],['Tentative',r.attempt_number],['Grille officielle',r.ami_grid_reference],['Résultat enregistré',r.result==='passed'?'Réussi':'Non validé'],['Score / seuil',r.ami_score==null?'Non renseigné':r.ami_score+' / '+(r.ami_min_score??'Non renseigné')],['Critère éliminatoire',r.ami_eliminatory===true?'Oui':r.ami_eliminatory===false?'Non':'Non renseigné'],
 ['section','Pièces jointes'],['Documents','Grille officielle AMI remplie et justificatif AFC joints séparément.']
 ].filter(([k,v])=>k==='section'||v!==null&&v!==undefined&&v!=='');
}
// Small, dependency-free PDF writer, using the standard Helvetica WinAnsi fonts.
// Text is escaped as hex; no user-controlled PDF operators, HTML or external URL.
function v832WinAnsi(value){
 const special={'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
 return Array.from(String(value).normalize('NFC'),ch=>{const n=ch.codePointAt(0);return n>=32&&n<=126||n>=160&&n<=255?n:special[ch]??(()=>{throw Error('Caractère non pris en charge dans la fiche PDF : '+ch);})();});
}
const v832Hex=value=>v832WinAnsi(value).map(n=>n.toString(16).padStart(2,'0')).join('');
function v832Wrap(value,max=69){
 const lines=[];for(const paragraph of String(value).replace(/[\r\n\t ]+/g,' ').trim().split('\n')){
  let line='';for(const word of paragraph.split(/ +/)){
   const chars=Array.from(word);if(chars.length>max){if(line){lines.push(line);line='';}while(chars.length>max)lines.push(chars.splice(0,max).join(''));line=chars.join('');}
   else if(!line)line=word;else if(Array.from(line).length+1+chars.length<=max)line+=' '+word;else{lines.push(line);line=word;}
  }if(line)lines.push(line);
 }return lines.length?lines:[''];
}
function v832Cover(x){
 const pages=[];let cmds=[],y=0;
 function put(str,xp,yp,size=11,bold=false){cmds.push(`BT /${bold?'F2':'F1'} ${size} Tf 1 0 0 1 ${xp} ${yp} Tm <${v832Hex(str)}> Tj ET`);}
 function start(){cmds=['0.11 0.19 0.23 rg'];put('BIEN DANS SES PATTES',42,795,12,true);put('Fiche de transmission AFC  |  '+x.r.level,42,765,20,true);put('Document administratif — ne vaut pas certificat officiel.',42,744,10);cmds.push('0.76 0.82 0.83 RG 42 731 m 553 731 l S');y=710;}
 function finish(){put('BDSP · Stéphane Jeannerey · Fiche binôme',42,38,9);put('Page '+(pages.length+1),505,38,9);pages.push(cmds.join('\n')+'\n');}
 function room(n){if(y-n<65){finish();start();}}
 start();for(const [k,v] of v832Rows(x)){
  if(k==='section'){room(42);y-=12;put(v,42,y,13,true);y-=23;continue;}
  const lines=v832Wrap(v,36);room(17);put(k+' :',42,y,10,true);for(let i=0;i<lines.length;i++){if(y<65){finish();start();put(k+' (suite) :',42,y,10,true);}put(lines[i],185,y,10);y-=15;}
 }
 finish();const font1='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',font2=font1.replace('/Helvetica ','/Helvetica-Bold ');
 const objects=['<< /Type /Catalog /Pages 2 0 R >>',`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>5+2*i+' 0 R').join(' ')}] >>`,font1,font2];
 for(let i=0;i<pages.length;i++){const stream=pages[i];objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6+2*i} 0 R >>`,`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);}
 let doc='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(doc.length);doc+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';}
 const xref=doc.length;doc+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return new TextEncoder().encode(doc);
}
const v832CrcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function v832Crc(bytes){let c=0xffffffff;for(const b of bytes)c=v832CrcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function v832Zip(entries){
 // ZIP store method preserves the exact original bytes; ASCII fixed names, no paths.
 if(entries.length!==3||entries.some(e=>!/^[0-9A-Za-z_-]+\.pdf$/.test(e.name)||!(e.data instanceof Uint8Array)||!e.data.length||e.data.length>v832MaxPdf))throw Error('Dossier ZIP invalide.');
 const parts=[],central=[];let pos=0,centralSize=0;const te=new TextEncoder();
 for(const e of entries){const name=te.encode(e.name),crc=v832Crc(e.data),size=e.data.length;
  const head=new Uint8Array(30),h=new DataView(head.buffer);h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,33,true);h.setUint32(14,crc,true);h.setUint32(18,size,true);h.setUint32(22,size,true);h.setUint16(26,name.length,true);parts.push(head,name,e.data);
  const ch=new Uint8Array(46),d=new DataView(ch.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,size,true);d.setUint32(24,size,true);d.setUint16(28,name.length,true);d.setUint32(42,pos,true);central.push(ch,name);centralSize+=ch.length+name.length;pos+=head.length+name.length+size;
 }
 const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,entries.length,true);d.setUint16(10,entries.length,true);d.setUint32(12,centralSize,true);d.setUint32(16,pos,true);
 return new Blob([...parts,...central,end],{type:'application/zip'});
}
async function v832Original(file,label){
 if(!file||file.size<5||file.size>v832MaxPdf||!await v742PdfBytes(file))throw Error(label+' : choisir un PDF valide (10 Mo maximum).');return new Uint8Array(await file.arrayBuffer());
}
function v832Download(blob,name){const url=URL.createObjectURL(blob),a=el('a',null,document.body);a.href=url;a.download=name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);}
function v832Dossier(parent,s,row,live){
 if(!v832CanUse(s)||!['passed','failed'].includes(row.result)||!Object.hasOwn(v832Fees,row.level))return;
 const box=el('details',null,parent);box.className='v742-history';el('summary','Dossier de transmission AFC — 3 PDF',box);
 el('p','La fiche du binôme est générée avec les informations enregistrées. Joins les deux PDF originaux de ce même examen. Le ZIP reste sur ton appareil : aucun envoi ni changement de statut automatique.',box);
 const grid=field(box,'Grille officielle AMI remplie (PDF)','','file');grid.accept='application/pdf,.pdf';
 const proof=field(box,'Carte ou justificatif d’adhésion AFC (PDF)','','file');proof.accept='application/pdf,.pdf';
 const parts=el('p','0/2 PDF originaux sélectionnés sur cet appareil.',box);parts.setAttribute('role','status');
 grid.onchange=proof.onchange=()=>{parts.textContent=Number(!!grid.files?.length)+Number(!!proof.files?.length)+'/2 PDF originaux sélectionnés sur cet appareil · contrôle au téléchargement.';};
 const active=()=>live()&&box.isConnected&&v832CanUse(s);
 async function load(){return v832Load(s,row.id,active);}
 button(box,'Télécharger la fiche binôme (PDF)',async()=>{const x=await load();v832Check(active);v832Download(new Blob([v832Cover(x)],{type:'application/pdf'}),'Fiche-binome-'+x.r.level+'-'+x.r.exam_date+'.pdf');});
 button(box,'Télécharger le dossier complet (ZIP)',async()=>{
  v832Check(active);const [gridData,proofData]=await Promise.all([v832Original(grid.files?.[0],'Grille officielle'),v832Original(proof.files?.[0],'Justificatif AFC')]);v832Check(active);
  if(gridData.length===proofData.length&&gridData.every((b,i)=>b===proofData[i]))throw Error('Les deux pièces jointes doivent être des documents distincts.');
  const x=await load();v832Check(active);if(!confirm('Confirmer que la grille officielle remplie et le justificatif AFC appartiennent bien à '+x.c.firstname+' '+x.c.lastname+' / '+x.d.name+' pour cet examen '+x.r.level+' ?'))return;
  const archive=v832Zip([{name:'01_Fiche_binome.pdf',data:v832Cover(x)},{name:'02_Grille_AMI_remplie.pdf',data:gridData},{name:'03_Justificatif_AFC.pdf',data:proofData}]);v832Check(active);
  v832Download(archive,'Dossier-AFC-'+x.r.level+'-'+x.r.exam_date+'.zip');notice('Dossier complet téléchargé : 3 PDF. Vérifie le ZIP avant de le transmettre à l’AFC.');
 });
 el('small','Les pièces sélectionnées ici ne sont pas téléversées et doivent être choisies de nouveau après fermeture ou actualisation de la page. Le certificat officiel reçu ensuite est déposé dans « Certificat PDF privé ».',box).className='v742-caption';
}
