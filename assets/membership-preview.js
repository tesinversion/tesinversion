/* Membership status display; no authorization is ever granted in the browser. */
(()=>{'use strict';
const status=document.getElementById('membership-status'),success=document.getElementById('success');
if(!status||!success||location.protocol!=='https:'||location.hostname!=='deploy-preview-7--fabulous-tulumba-30323b.netlify.app')return;
let epoch=0;
const plan=document.getElementById('membership-plan'),label=document.getElementById('membership-label'),description=document.getElementById('membership-description');
function renderPlan(state){const active=state==='active';if(plan)plan.textContent=active?'Membresía verificada':'Cuenta gratuita';if(label)label.textContent=active?'Premium · Membresía verificada':state==='inactive'?'Premium · Sin membresía vigente':state==='sync_pending'?'Premium · Verificación pendiente':'Premium · Próximamente';if(description)description.textContent=active?'Tu correo coincide con una membresía vigente de Substack. Las prestaciones se habilitarán según su disponibilidad.':'Estamos preparando nuevas herramientas de análisis y valoración. Se incluirán en la futura suscripción de pago de Substack, sin un segundo cobro.';}
async function refresh(){const current=++epoch;if(success.hidden){renderPlan('disabled');status.textContent='Membresía premium no disponible todavía.';return;}
status.textContent='Comprobando membresía…';
try{const client=await window.AIAccountSession.getClient();const {data,error}=await client.auth.getSession();if(error||!data.session?.access_token)throw Error('session');
const r=await fetch('/api/membership-status',{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});const d=await r.json();if(current!==epoch||success.hidden)return;if(!r.ok)throw Error('status');
renderPlan(d.status);status.textContent=({disabled:'Premium aún no está disponible. Puedes utilizar las calculadoras abiertas.',active:'Membresía de Substack verificada.',inactive:'No consta una membresía de pago vigente para este correo.',sync_pending:'La lista de membresías está pendiente de actualización.'})[d.status]||'No se pudo comprobar la membresía.';
}catch{if(current===epoch&&!success.hidden){renderPlan('disabled');status.textContent='No se pudo comprobar la membresía. Las calculadoras básicas siguen abiertas.';}}}
new MutationObserver(refresh).observe(success,{attributes:true,attributeFilter:['hidden']});if(!success.hidden)refresh();
})();
