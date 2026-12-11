'use strict';
(() => {
 const bell=$('notification-bell'), badge=$('notification-count');
 const dialog=el('dialog',null,document.body);dialog.id='notification-dialog';dialog.setAttribute('aria-labelledby','notification-heading');
 const head=el('div',null,dialog);head.className='notification-head';const heading=el('h2','Notifications',head);heading.id='notification-heading';
 const close=el('button','Fermer',head);close.type='button';close.onclick=()=>dialog.close();
 const tools=el('div',null,dialog);tools.className='notification-tools';const refresh=el('button','Actualiser',tools), all=el('button','Tout marquer comme lu',tools);refresh.type=all.type='button';
 const status=el('p','',dialog);status.setAttribute('role','status');const list=el('div',null,dialog);const more=el('button','Afficher les suivantes',dialog);more.type='button';more.hidden=true;
 let scope=null, epoch=0, loading=false, limit=50, unread=0;
 const valid=(e,s)=>e===epoch&&session?.user?.id===s.user&&$('space').value===s.slug;
 function reset(){epoch++;scope=null;loading=false;bell.hidden=true;badge.hidden=true;list.replaceChildren();status.textContent='';if(dialog.open)dialog.close();}
 function scopeChanged(s){const user=session?.user?.id;if(!user){reset();return}if(scope?.id===s.id&&scope.user===user)return;reset();scope={...s,user};bell.hidden=false;limit=50;void load();}
 function query(s){return 'app_notifications?space_id=eq.'+encodeURIComponent(s.id)+'&recipient_user_id=eq.'+encodeURIComponent(s.user);}
 function count(n){unread=n;badge.textContent=n>99?'99+':String(n);badge.hidden=n===0;bell.setAttribute('aria-label','Notifications : '+n+' non lue(s)');all.disabled=n===0;}
 async function load(){if(!scope||loading)return;const s=scope,e=epoch;loading=true;try{
  let n=0;for(let offset=0;;offset+=500){const batch=await api(query(s)+'&read_at=is.null&select=id&order=id&limit=500&offset='+offset);if(!valid(e,s))return;n+=batch.length;if(batch.length<500)break;}
  count(n);if(!dialog.open)return;
  const rows=[];for(let offset=0;offset<limit+1;offset+=50){const size=Math.min(50,limit+1-offset);const batch=await api(query(s)+'&select=id,title,message,priority,target_module,target_id,created_at,read_at&order=created_at.desc,id.desc&limit='+size+'&offset='+offset);if(!valid(e,s))return;rows.push(...batch);if(batch.length<size)break;}
  list.replaceChildren();status.textContent=n+' notification(s) non lue(s) · '+(names[s.slug]||s.name);more.hidden=rows.length<=limit;
  for(const row of rows.slice(0,limit)){const card=el('article',null,list);card.className='card notification-card'+(row.read_at?'':' notification-unread');const meta=el('div',null,card);meta.className='notification-meta';const logo=el('img',null,meta);logo.src=s.slug+'.jpg';logo.alt='';el('span',(names[s.slug]||s.name)+' · '+new Date(row.created_at).toLocaleString('fr-FR'),meta);el('h3',row.title,card);el('p',row.message,card);el('small',(row.read_at?'Lue':'Non lue')+' · '+({normal:'Normale',important:'Importante',urgent:'Urgente'}[row.priority]||'Normale'),card);
   if(!row.read_at){const b=el('button','Marquer comme lue',card);b.type='button';b.onclick=()=>mark(row,s,e);}
   if(row.target_module==='appointments'&&s.role==='client'){const b=el('button','Voir le rendez-vous',card);b.type='button';b.onclick=async()=>{if(!valid(e,s))return;dialog.close();current='Mes rendez-vous';await render();if(!valid(e,s))return;const target=[...$('content').querySelectorAll('[data-appointment-id]')].find(x=>x.dataset.appointmentId===row.target_id);if(target){target.classList.add('notification-target');target.tabIndex=-1;target.focus();target.scrollIntoView({block:'center'});}else notice('Ce rendez-vous n’est plus accessible dans cet espace.');};}
   if(row.target_module==='inscriptions'&&s.role==='admin'&&session.user.id==='fd861b25-c47e-444a-adc3-4785d6c41d0b'){const b=el('button','Voir les inscriptions en attente',card);b.type='button';b.onclick=()=>{if(!valid(e,s))return;dialog.close();current='Inscriptions en attente';render();};}
  }if(!rows.length)el('p','Aucune notification dans cette structure.',list);
 }catch(err){if(valid(e,s)){badge.hidden=true;bell.setAttribute('aria-label','Notifications : compteur indisponible');status.textContent='Impossible de charger les notifications. Réessaie.';}}finally{if(e===epoch)loading=false;}}
 async function mark(row,s,e){if(!valid(e,s)||loading)return;loading=true;try{await api('rpc/mark_app_notification_read','POST',{p_notification_id:row.id});}catch{if(valid(e,s))status.textContent='Impossible de marquer cette notification comme lue.';return;}finally{if(e===epoch)loading=false;}if(valid(e,s))await load();}
 all.onclick=async()=>{const s=scope,e=epoch;if(!s||loading||!unread)return;loading=true;try{await api('rpc/mark_all_app_notifications_read','POST',{p_space_id:s.id});}catch{if(valid(e,s))status.textContent='Impossible de marquer les notifications comme lues.';return;}finally{if(e===epoch)loading=false;}if(valid(e,s))await load();};
 bell.onclick=()=>{if(!scope)return;heading.textContent='Notifications — '+(names[scope.slug]||scope.name);if(!dialog.open)dialog.showModal();status.textContent='Chargement…';void load();};refresh.onclick=()=>void load();more.onclick=()=>{limit+=50;void load();};
 dialog.addEventListener('close',()=>{list.replaceChildren();});
 setInterval(()=>{if(!document.hidden)void load();},30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void load();});
 window.appNotifications={reset,scopeChanged};
})();
