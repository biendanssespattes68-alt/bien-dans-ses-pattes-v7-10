'use strict';
// Member view uses the narrow, space-specific RPC. No editing, export, surname,
// dossier identifiers or direct calls to the owner-only chart tables.
const v818CanRead=s=>s?.role==='client'&&['bdsp','ucrpd'].includes(s.slug);
const v818PhotoOk=photo=>typeof photo==='string'&&photo.length>=24&&photo.length<=700000&&photo.length%4===0&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo);
const v818RowOk=(s,r)=>r&&r.space_id===s.id&&typeof r.first_name==='string'&&r.first_name.trim().length>0&&r.first_name.length<=100&&Object.hasOwn(v817SectionLabels[s.slug],r.section)&&v817TextList(r.roles)&&r.roles.length>0&&v817TextList(r.qualifications)&&Number.isInteger(r.display_order);
async function v818MemberChart(c,s,g){
 if(!v818CanRead(s))throw Error('Accès non autorisé.');
 const user=session?.user?.id,live=()=>v743Live(s,g,user)&&current==='Organigramme'&&c.isConnected;
 const status=el('p','Chargement de l’organigramme…',c);status.setAttribute('role','status');
 try{
  const rows=await api('rpc/get_member_chart_v818','POST',{p_space_id:s.id});
  if(!live())return;
  if(!Array.isArray(rows)||rows.some(r=>!v818RowOk(s,r)))throw Error('Organigramme incohérent.');
  status.textContent=rows.length+' personne'+(rows.length===1?'':'s')+' · Consultation uniquement';
  const board=el('section',null,c);board.className='v817-board';
  const header=el('div',null,board);header.className='v817-banner';el('h2',names[s.slug]||s.name,header);
  for(const [section,label] of Object.entries(v817SectionLabels[s.slug])){
   const people=rows.filter(r=>r.section===section);if(!people.length)continue;
   const group=el('section',null,board);group.className='v817-group';el('h3',label,group);
   const grid=el('div',null,group);grid.className='v817-grid';
   for(const p of people){
    const card=el('article',null,grid);card.className='v817-person'+(section==='lead'?' v817-lead':'');
    const avatar=el('div',p.first_name.charAt(0).toUpperCase(),card);avatar.className='v817-avatar';
    if(v818PhotoOk(p.photo_base64)){avatar.replaceChildren();const img=el('img',null,avatar);img.src='data:image/jpeg;base64,'+p.photo_base64;img.alt='Portrait de '+p.first_name;img.decoding='async';}
    el('h3',p.first_name,card);
    for(const role of p.roles)el('p',role,card).className='v817-role';
    if(p.qualifications.length){const q=el('div',null,card);q.className='v817-quals';for(const qualification of p.qualifications)el('strong',qualification,q);}
   }
  }
  if(!rows.length)el('p','Aucune personne visible.',board);
  button(c,'Actualiser les données',render);notice('Organigramme chargé.');
 }catch(e){if(live()){status.textContent='Organigramme indisponible : '+e.message;button(c,'Réessayer',render);notice('Consultation non disponible.');}}
}
