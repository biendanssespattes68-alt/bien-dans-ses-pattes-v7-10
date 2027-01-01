'use strict';
// Preserve normal Storage writes. If the object is actually missing, the exact
// bytes from the verified online inbox can be archived privately in Postgres.
function v828PathParts(path){
 const m=/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(personal\/)?([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12})\/(dog|runner)\.gpx$/.exec(path||'');
 return m?{space:m[1],personal:!!m[2],id:m[3],side:m[4]}:null;
}
function v828PathMatches(path,hash){
 const p=v828PathParts(path);return !!p&&/^[0-9a-f]{64}$/.test(hash||'')&&p.id===v821Uuid(hash);
}
function v828Missing(e){
 return e?.storageCode==='NoSuchKey'||e?.storageCode==='not_found'||e?.storageStatus===404||e?.httpStatus===404;
}
function v828Denied(e){return [401,403].includes(e?.httpStatus)||[401,403].includes(e?.storageStatus)||/^(unauthorized|accessdenied|forbidden|invalidjwt|invalidtoken)$/i.test(e?.storageCode||'');}
function v828Unavailable(e){return !v828Denied(e)&&(v828Missing(e)||[429,408].includes(e?.httpStatus)||[429,408].includes(e?.storageStatus)||e?.httpStatus>=500||e?.storageStatus>=500||e instanceof TypeError);}
async function v828FallbackGet(path){
 const p=v828PathParts(path);if(!p)return null;
 const uid=session?.user?.id,epoch=v821Epoch,s=spaces.find(x=>x.id===p.space&&x.role==='admin'&&x.slug===$('space').value);
 if(!uid||!s||(p.personal&&!v815TrailCanUse(s)))return null;
 const rows=await api('gpx_archive_fallback_v828?space_id=eq.'+p.space+'&object_path=eq.'+encodeURIComponent(path)+'&select=object_path,space_id,file_hash,byte_size,content_base64');
 if(session?.user?.id!==uid||v821Epoch!==epoch||$('space').value!==s.slug)throw Error('Contexte GPX modifié.');
 if(!Array.isArray(rows)||rows.length>1)throw Error('Archive GPX de secours incohérente.');
 if(!rows.length)return null;
 const r=rows[0];if(r.space_id!==p.space||r.object_path!==path||!v828PathMatches(path,r.file_hash)||!Number.isInteger(r.byte_size)||r.byte_size<1||r.byte_size>2000000)throw Error('Archive GPX de secours incohérente.');
 const bytes=v819Base64ToBytes(r.content_base64);if(bytes.length!==r.byte_size||await v819Hash(bytes)!==r.file_hash)throw Error('Intégrité de l’archive GPX de secours non confirmée.');
 if(session?.user?.id!==uid||v821Epoch!==epoch||$('space').value!==s.slug)throw Error('Contexte GPX modifié.');
 return new Blob([bytes],{type:'application/gpx+xml'});
}
async function v828Archive(ctx,path,file,hash){
 ctx.check();const p=v828PathParts(path);
 if(!p||p.space!==ctx.s.id||!v828PathMatches(path,hash)||(p.personal&&!v815TrailCanUse(ctx.s)))throw Error('Chemin d’archive GPX hors périmètre.');
 if(await v819Hash(new Uint8Array(await file.arrayBuffer()))!==hash)throw Error('Original GPX non conforme. Fichier conservé en réception.');
 ctx.check();let uploadError=null;
 try{await gpxStorage(path,'POST',file);}catch(e){uploadError=e;}
 ctx.check();
 let stored=null,readError=null;try{stored=await gpxStorage(path,'GET');}catch(e){readError=e;}
 ctx.check();
 if(stored){if(await v819Hash(new Uint8Array(await stored.arrayBuffer()))!==hash)throw Error('Intégrité de l’archive GPX non confirmée. Fichier conservé en réception.');ctx.check();return;}
 // Do not hide access/identity errors or an incompatible existing object.
 if(v828Denied(uploadError)||!v828Unavailable(readError))throw Error('Archivage GPX non confirmé : '+(uploadError?.message||readError?.message||'lecture impossible')+'. Fichier conservé en réception.');
 try{
  const ok=await api('rpc/archive_gpx_fallback_v828','POST',{p_space_id:p.space,p_object_path:path,p_file_hash:hash});ctx.check();
  if(ok!==true)throw Error('Archivage de secours non confirmé.');
  const backup=await v828FallbackGet(path);ctx.check();
  if(!backup||await v819Hash(new Uint8Array(await backup.arrayBuffer()))!==hash)throw Error('Intégrité de l’archive de secours non confirmée.');
  ctx.check();
 }catch(e){ctx.check();throw Error('Archivage GPX non confirmé : '+(uploadError?.message||readError?.message||'stockage indisponible')+' · '+e.message+'. Fichier conservé en réception.');}
}

// V8.44: distinguish a missing Storage object from an unrelated REST 404.
function v844MissingObject(e){
 if(!e||v828Denied(e))return false;
 return e.storageStatus===404||['NoSuchKey','not_found'].includes(e.storageCode)||
  (e.httpStatus===404&&Object.hasOwn(e,'storageStatus')&&!Number.isFinite(e.storageStatus)&&!e.storageCode);
}
function v844StoredIssue(e){
 if(v844MissingObject(e))return 'original absent du stockage. Réimporte le GPX original dans le champ correspondant, puis enregistre la fiche.';
 if(v828Denied(e))return 'accès refusé. Vérifie la connexion et les droits de la structure.';
 return 'lecture non confirmée. Réessaie sans modifier la fiche. '+(e?.message||'');
}
// Repair only the deterministic path already confirmed by the matching record.
// Never overwrite a conflicting object, repair a denied read, or remove the inbox original here.
async function v844EnsureArchive(ctx,path,file,hash){
 ctx.check();const p=v828PathParts(path);
 if(!p||p.space!==ctx.s.id||!v828PathMatches(path,hash)||(p.personal&&!v815TrailCanUse(ctx.s)))throw Error('Chemin d’archive GPX hors périmètre.');
 let blob;
 try{blob=await gpxStorage(path,'GET');}
 catch(e){
  ctx.check();
  if(!v844MissingObject(e))throw e;
  await v828Archive(ctx,path,file,hash);ctx.check();
  blob=await gpxStorage(path,'GET');
 }
 ctx.check();
 const actual=await v819Hash(new Uint8Array(await blob.arrayBuffer()));ctx.check();
 if(actual!==hash)throw Error('Archive GPX non confirmée. Fichiers conservés.');
}
