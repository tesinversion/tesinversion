/* F06.3 — control de acceso visual para herramientas gratuitas. Solo preview.
 No es una barrera de seguridad para HTML ni para productos premium. */
(()=>{
'use strict';
if(location.hostname!=='deploy-preview-7--fabulous-tulumba-30323b.netlify.app'||location.protocol!=='https:')return;
const slugs=['roic','ebitda','posicion-financiera','beneficio-neto','cagr','working-capital'];
const slug=location.pathname.split('/').filter(Boolean)[1];
if(!slugs.includes(slug))return;
const content=document.getElementById('contenido-principal'),gate=document.getElementById('ai-calc-gate');
if(!content||!gate)return;
const message=gate.querySelector('[data-gate-message]'),link=gate.querySelector('a'),retry=gate.querySelector('button');
let epoch=0,client=null,subscribed=false;
function show(state){
 const open=state==='allowed';
 document.documentElement.classList.toggle('ai-calc-gate-open',open);
 content.inert=!open;gate.hidden=open;
 message.textContent=state==='loading'?'Comprobando tu sesión…':state==='error'?'No pudimos comprobar tu sesión. Inténtalo de nuevo.':'Inicia sesión para utilizar esta calculadora.';
 link.hidden=state!=='signedout';retry.hidden=state!=='error';
 if(open)window.dispatchEvent(new Event('resize'));
}
async function check(){
 const current=++epoch;
 show('loading');
 try{
  if(!window.AIAccountSession)throw new Error('unavailable');
  if(!localStorage.getItem('ai-session-preview-v1')){if(current===epoch)show('signedout');return;}
  client=await window.AIAccountSession.getClient();
  if(!subscribed){subscribed=true;client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){epoch++;show('signedout');}else if(event==='TOKEN_REFRESHED')setTimeout(check,0);});}
  const session=await client.auth.getSession();
  if(session.error)throw session.error;
  if(!session.data.session){if(current===epoch)show('signedout');return;}
  const user=await client.auth.getUser();
  if(user.error)throw user.error;
  if(current!==epoch)return;
  show(user.data.user?.email_confirmed_at&&!user.data.user.is_anonymous?'allowed':'signedout');
 }catch{if(current===epoch)show('error');}
}
link.href='/cuenta/?herramienta='+encodeURIComponent(slug);
retry.addEventListener('click',check);
window.addEventListener('pageshow',event=>{if(event.persisted)check();});
window.addEventListener('storage',event=>{if(event.key==='ai-session-preview-v1'||event.key===null)check();});
check();
})();
