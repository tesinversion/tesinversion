/* Membership status display; no authorization is ever granted in the browser. */
(()=>{'use strict';
const status=document.getElementById('membership-status'),success=document.getElementById('success');
if(!status||!success||location.protocol!=='https:'||location.hostname!=='deploy-preview-7--fabulous-tulumba-30323b.netlify.app')return;
let epoch=0;
const plan=document.getElementById('membership-plan'),label=document.getElementById('membership-label'),description=document.getElementById('membership-description');
function renderPlan(state){const active=state==='active';if(plan)plan.textContent=active?'Membresía verificada':'Cuenta gratuita';if(label)label.textContent=active?'Premium · Membresía verificada':state==='inactive'?'Premium · Sin membresía vigente':state==='sync_pending'?'Premium · Verificación pendiente':'Premium · Próximamente';if(description)description.textContent=active?'Membresía vigente de Substack. Acceso según disponibilidad.':'Las nuevas herramientas estarán incluidas en tu futura suscripción de pago de Substack.';}
async function refresh(){const current=++epoch;if(success.hidden){renderPlan('disabled');status.textContent='Premium aún no está disponible.';return;}
status.textContent='Comprobando membresía…';
try{const client=await window.AIAccountSession.getClient();const {data,error}=await client.auth.getSession();if(error||!data.session?.access_token)throw Error('session');
const r=await fetch('/api/membership-status',{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});const d=await r.json();if(current!==epoch||success.hidden)return;if(!r.ok)throw Error('status');
renderPlan(d.status);status.textContent=({disabled:'Premium aún no está disponible.',active:'Membresía de Substack verificada.',inactive:'No hay una membresía de pago vigente para este correo.',sync_pending:'Verificación de membresía pendiente.'})[d.status]||'No se pudo comprobar la membresía.';
}catch{if(current===epoch&&!success.hidden){renderPlan('disabled');status.textContent='No se pudo comprobar la membresía. Puedes utilizar las calculadoras gratuitas.';}}}
new MutationObserver(refresh).observe(success,{attributes:true,attributeFilter:['hidden']});if(!success.hidden)refresh();
})();
