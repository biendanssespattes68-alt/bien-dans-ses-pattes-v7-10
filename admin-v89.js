'use strict';
// V8.9: personal BDSP owner dashboard and manual attendance catch-up.
const v89NeedsReview=p=>['pending','confirmed'].includes(p.status)||(p.status==='present'&&!p.session_deducted&&!p.gift_voucher_id&&!p.review?.disposition);
function v89ReviewSessions(sessions,participants,now=Date.now()){
 return sessions.filter(r=>r.activity==='mantrailing'&&r.status==='planned'&&Date.parse(r.start_at)<=now)
  .map(r=>({r,parts:participants.filter(p=>p.space_id===r.space_id&&p.session_id===r.id&&v89NeedsReview(p))}))
  .filter(x=>x.parts.length).sort((a,b)=>Date.parse(b.r.start_at)-Date.parse(a.r.start_at));
}
function v89OpenReview(s){
 if(!v84CanUse(s))return;
 v84Selection={user:session.user.id,space:s.id,day:'',past:true,id:null};
 current=v84FieldModule;return render();
}
function v89OpenToday(s){
 if(!v84CanUse(s))return;
 v84Selection={user:session.user.id,space:s.id,day:v84Day(),past:false,id:null};current=v84FieldModule;return render();
}
function v89EligiblePresent(r,p,c,d,now=Date.now()){
 return v84Started(r,now)&&r.activity==='mantrailing'&&p.status==='present'&&!p.review?.disposition&&!p.package_id&&v84Uncharged(p)&&v84ActiveDog(p,c,d);
}
async function v89Deduct(r,p,q){
 const result=await api('rpc/regularize_bdsp_mantrailing_v89','POST',{p_participant_id:p.id,p_package_id:q.id,p_expected_status:p.status,p_expected_dog_id:p.dog_id,p_expected_start_at:r.start_at,p_expected_remaining:Number(q.remaining_sessions)});
 if(result!==true)throw Error('Décompte non confirmé.');
}
async function v89Dashboard(parent,s,g){
 if(!v84CanUse(s))return;
 const uid=session.user.id,live=()=>v743Live(s,g,uid)&&v84CanUse(s)&&current===modules[0]&&parent.isConnected;
 const panel=el('section',null,parent);panel.className='v89-admin';
 const title=el('div',null,panel);title.className='v89-welcome';
 el('span',new Date().toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'long',day:'numeric',month:'long',year:'numeric'}),title).className='v89-date';
 el('h2','Bonjour Stéphane',title);el('p','Ton espace de travail · Bien dans ses pattes',title);
 const actions=el('div',null,panel);actions.className='v89-quick';
 const quick=(label,sub,fn,main=false)=>{const b=button(actions,'',fn);if(main)b.className='v89-main-action';el('strong',label,b);el('span',sub,b);return b;};
 quick('Séances du jour','Présences, binômes et décomptes',()=>v89OpenToday(s),true);
 quick('Séances à régulariser','Reprendre un entraînement passé',()=>v89OpenReview(s));
 quick('Règlements','Saisies et corrections',()=>{current=v87FinanceModule;return render()});
 quick('Fiches élèves','Chiens, forfaits et certificats',()=>{current=modules[1];return render()});
 quick('Agenda','Réservations et horaires',()=>{current=modules[3];return render()});
 quick('Référentiels AMI','Documents officiels et formation',()=>v812Open(s));
 quick('Mes formations','Supports de formation BDSP',()=>v815Open(s));
 quick('Mes pistes personnelles','Thalia, Charlotte et mes entraînements',()=>v815TrailOpen(s));
 const cards=el('div',null,panel);cards.className='v89-workspace';
 const upcoming=el('section',null,cards);upcoming.className='card';el('h3','Aujourd’hui',upcoming);const todayBox=el('div',null,upcoming);el('p','Chargement…',todayBox);
 const todo=el('section',null,cards);todo.className='card';el('h3','Présences à vérifier',todo);const todoBox=el('div',null,todo);el('p','Chargement…',todoBox);
 try{
  const day=v84Day(),from=v84Shift(day,-29),scope='space_id=eq.'+v743Id(s.id);
  const rows=(await v743Paged('sessions',scope+'&start_at=gte.'+v84Shift(from,-1)+'T00:00:00Z&start_at=lt.'+v84Shift(day,2)+'T00:00:00Z&select='+v84SessionFields,'start_at.asc,id.asc')).filter(r=>r.space_id===s.id&&v84Day(r.start_at)>=from&&v84Day(r.start_at)<=day&&r.status==='planned');
  if(!live())return;
  let ps=(await v743Batch('session_participants','session_id',rows.map(r=>r.id),'id,space_id,session_id,client_id,dog_id,status,session_deducted,gift_voucher_id,package_id',scope)).filter(p=>p.space_id===s.id);
  if(typeof v810AttachReviews==='function')ps=await v810AttachReviews(s,ps);
  if(!live())return;
  todayBox.replaceChildren();todoBox.replaceChildren();
  const todays=rows.filter(r=>v84Day(r.start_at)===day);
  if(!todays.length)el('p','Aucune séance interne aujourd’hui.',todayBox);
  for(const r of todays){
   const b=button(todayBox,'',()=>v84OpenTerrain(s,r));b.className='v89-session-link';
   el('strong',r.title,b);el('span',v84Time(r.start_at)+' – '+v84Time(r.end_at)+' · '+ps.filter(p=>p.session_id===r.id&&v84Booked(p)).length+' inscrit(s)',b);
  }
  const backlog=v89ReviewSessions(rows,ps);
  el('strong',backlog.reduce((n,x)=>n+x.parts.length,0)+' participation(s) à vérifier',todoBox).className='v89-count';
  el('p','30 derniers jours · Les présences classées n’y figurent plus. Les règlements à l’unité restent gérés séparément.',todoBox).className='v85-muted';
  for(const x of backlog.slice(0,4)){
   const b=button(todoBox,'',()=>v84OpenTerrain(s,x.r));b.className='v89-session-link';
   el('strong',x.r.title,b);el('span',v84Date(x.r.start_at)+' · '+x.parts.length+' à vérifier',b);
  }
  button(todoBox,'Toutes les séances à régulariser',()=>v89OpenReview(s));
 }catch(e){if(live()){todayBox.replaceChildren();todoBox.replaceChildren();el('p','Agenda interne indisponible : '+e.message,todayBox);button(todoBox,'Ouvrir les séances à régulariser',()=>v89OpenReview(s));}}
}
