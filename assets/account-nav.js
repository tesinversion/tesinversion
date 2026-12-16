/* H01 — shared responsive navigation. Independent of authentication. */
(()=>{
'use strict';
const header=document.querySelector('.ai-site-header .ai-site-inner');
const nav=header?.querySelector('.ai-site-nav');
if(!nav||header.querySelector('.ai-menu-toggle'))return;
const mobile=window.matchMedia('(max-width: 1050px)');
nav.id=nav.id||'ai-main-navigation';
const button=document.createElement('button');
button.type='button';button.className='ai-menu-toggle';
button.setAttribute('aria-controls',nav.id);
button.setAttribute('aria-expanded','false');
button.setAttribute('aria-label','Abrir menú de navegación');
button.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path class="ai-menu-lines" d="M4 7h16M4 12h16M4 17h16"/><path class="ai-menu-cross" d="m6 6 12 12M18 6 6 18"/></svg>';
header.insertBefore(button,nav);
header.classList.add('ai-menu-ready');
function setOpen(open,focus=false){
 const state=mobile.matches&&open;
 if(!state&&mobile.matches&&(focus||nav.contains(document.activeElement)))button.focus();
 header.classList.toggle('ai-menu-open',state);
 button.setAttribute('aria-expanded',String(state));
 button.setAttribute('aria-label',state?'Cerrar menú de navegación':'Abrir menú de navegación');
}
button.addEventListener('click',()=>setOpen(button.getAttribute('aria-expanded')!=='true'));
document.addEventListener('click',e=>{if(mobile.matches&&!header.contains(e.target)&&header.classList.contains('ai-menu-open'))setOpen(false)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&mobile.matches&&header.classList.contains('ai-menu-open')&&!nav.querySelector('.ai-account-toggle[aria-expanded="true"]')){e.preventDefault();setOpen(false,true)}
});
nav.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false)});
mobile.addEventListener('change',()=>setOpen(false));
window.addEventListener('pageshow',()=>setOpen(false));
function activeSection(){
 if(location.pathname!=='/')return;
 const home=nav.querySelector('a[href="/"]'),articles=nav.querySelector('a[href="/#articulos"]');
 if(!home||!articles)return;
 const active=location.hash==='#articulos';
 home.removeAttribute('aria-current');articles.removeAttribute('aria-current');
 (active?articles:home).setAttribute('aria-current',active?'location':'page');
}
window.addEventListener('hashchange',activeSection);activeSection();
// Keep an in-progress calculation available when consulting its related definitions.
if(/^\/calculadoras\/[a-z-]+\/$/.test(location.pathname)){
 const main=document.getElementById('contenido-principal');
 for(const link of main?.querySelectorAll('a[href^="/diccionario/#term="], a.ai-related-all[href="/diccionario/"]')||[]){
  link.target='_blank';link.rel='noopener noreferrer';
  const label=link.textContent.trim().replace(/\s*↗\s*$/,'');
  link.setAttribute('aria-label',label+' (abre en una pestaña nueva)');
  link.title='Abrir en una pestaña nueva';
 }
}

})();

/* F06.3 — navegación con sesión real, exclusiva del preview. */
(()=>{
'use strict';
const host=location.hostname;
if(host!=='deploy-preview-7--fabulous-tulumba-30323b.netlify.app'||location.protocol!=='https:')return;
const key='ai-session-preview-v1';
const API='https://cdahthwehsffvvpjmery.supabase.co';
const PUBLIC_KEY='sb_publishable_1ECISQduGZiDnbQXN8w9ew_E5yvE4WV';
let pending=null,active=false,epoch=0;
function getClient(){
 if(pending)return pending;
 pending=(async()=>{
  if(typeof window.supabase?.createClient!=='function')await new Promise((resolve,reject)=>{
   const script=document.createElement('script');let done=false;
   const finish=ok=>{if(done)return;done=true;clearTimeout(timer);if(ok)resolve();else{script.remove();reject(new Error('SDK unavailable'));}};
   const timer=setTimeout(()=>finish(false),20000);
   script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';script.onload=()=>finish(typeof window.supabase?.createClient==='function');script.onerror=()=>finish(false);document.head.append(script);
  });
  const client=window.supabase.createClient(API,PUBLIC_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:key}});
  client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){epoch++;active=false;render();}else if(['SIGNED_IN','TOKEN_REFRESHED'].includes(event))setTimeout(check,0);});
  return client;
 })().catch(error=>{pending=null;throw error;});return pending;
}
window.AIAccountSession={getClient};
function hasStored(){try{return !!localStorage.getItem(key)}catch{return false}}
async function check(){const current=++epoch;let valid=false;try{if(hasStored()||pending){const client=await getClient();const {data,error}=await client.auth.getSession();if(!error&&data.session){const u=await client.auth.getUser();valid=!u.error&&!!u.data.user?.email_confirmed_at&&!u.data.user.is_anonymous;}}}catch{}if(current===epoch){active=valid;render();}}
// A failed calculator gate must never leave the preview with an empty main area.
document.addEventListener('DOMContentLoaded',()=>{
 const gate=document.getElementById('ai-calc-gate');
 if(!gate||!gate.hidden||!document.documentElement.classList.contains('ai-calc-gate-preview')||document.documentElement.classList.contains('ai-calc-gate-open'))return;
 const message=gate.querySelector('[data-gate-message]'),retry=gate.querySelector('button');
 if(!message||!retry)return;
 gate.hidden=false;message.textContent='No pudimos comprobar tu sesión. Inténtalo de nuevo.';retry.hidden=false;
 retry.addEventListener('click',()=>location.reload(),{once:true});
});
const header=document.querySelector('.ai-site-header .ai-site-inner');
if(!header)return;
const nav=document.createElement('div');nav.className='ai-account-nav';
nav.innerHTML='<button type="button" class="ai-account-toggle" aria-label="Cuenta de usuario" aria-expanded="false" aria-controls="ai-account-dropdown"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.3"/><path d="M5 20v-1.1a7 7 0 0 1 14 0V20"/></svg></button><div id="ai-account-dropdown" class="ai-account-dropdown" hidden><p class="ai-account-menu-label" hidden></p><div class="ai-account-menu-links"></div></div>';
header.classList.add('ai-account-nav-ready');header.querySelector('.ai-site-nav').append(nav);
const toggle=nav.querySelector('button'),dropdown=nav.querySelector('#ai-account-dropdown'),links=nav.querySelector('.ai-account-menu-links');
function close(focus=false){dropdown.hidden=true;toggle.setAttribute('aria-expanded','false');if(focus)toggle.focus()}
function render(){toggle.classList.toggle('ai-account-signed',active);toggle.setAttribute('aria-label',active?'Mi cuenta':'Iniciar sesión');links.replaceChildren();const add=(label,href)=>{const a=document.createElement('a');a.href=href;a.textContent=label;links.append(a)};if(active){add('Mi cuenta','/cuenta/');add('Mi información','/cuenta/#mi-informacion');add('Mis accesos','/cuenta/#mis-accesos');const b=document.createElement('button');b.type='button';b.textContent='Cerrar sesión';b.className='ai-account-menu-logout';b.addEventListener('click',async()=>{b.disabled=true;try{const client=await getClient();const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;epoch++;active=false;render();close();location.assign('/cuenta/');}catch{b.textContent='Reintentar cierre de sesión';b.disabled=false;}});links.append(b)}else{add('Iniciar sesión','/cuenta/');}add('Membresía','/membresia/');}
toggle.addEventListener('click',()=>{if(dropdown.hidden){render();check();dropdown.hidden=false;toggle.setAttribute('aria-expanded','true')}else close()});
document.addEventListener('click',e=>{if(!nav.contains(e.target))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dropdown.hidden){e.preventDefault();close(true)}});
nav.addEventListener('focusout',e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget))close()});
links.addEventListener('click',e=>{if(e.target.closest('a'))close()});
window.addEventListener('pageshow',()=>{check();close()});window.addEventListener('storage',e=>{if(e.key===key)check()});render();if(hasStored())check();
})();

/* H07 — shared privacy choice. No analytics before explicit acceptance. */
(()=>{
'use strict';
const footer=document.querySelector('.ai-site-footer nav');
if(!footer||document.getElementById('ai-cookie-banner'))return;
const KEY='ai-cookie-consent-v1',VERSION=1,MAX_AGE=180*86400000,ID='G-VCZWBBCFV7';
const production=location.protocol==='https:'&&['tesinversion.com','www.tesinversion.com'].includes(location.hostname);
let current=null,script=null,initialized=false,previousFocus=null,storageOk=true;
const disableKey='ga-disable-'+ID;
window[disableKey]=true;
function read(){try{const v=JSON.parse(localStorage.getItem(KEY)||'null');return v&&v.version===VERSION&&typeof v.analytics==='boolean'&&Number.isFinite(v.at)&&Date.now()-v.at>=0&&Date.now()-v.at<MAX_AGE?v:null}catch{storageOk=false;return null}}
function clearAnalyticsCookies(){try{for(const item of document.cookie.split(';')){const name=item.split('=')[0].trim();if(!/^(_ga(?:_.*)?|_gid|_gat(?:_.*)?)$/.test(name))continue;for(const domain of ['',location.hostname,'.tesinversion.com'])document.cookie=name+'=; Max-Age=0; Path=/; SameSite=Lax'+(domain?'; Domain='+domain:'')}}catch{}}
function apply(){
 const enabled=production&&current?.analytics===true;
 window[disableKey]=!enabled;
 if(!enabled){if(script){script.remove();script=null;}if(initialized){if(Array.isArray(window.dataLayer))window.dataLayer.length=0;initialized=false;}clearAnalyticsCookies();return;}
 if(initialized)return;
 window.dataLayer=window.dataLayer||[];
 window.gtag=function(){if(current?.analytics===true&&production&&!window[disableKey])window.dataLayer.push(arguments)};
 window.gtag('js',new Date());window.gtag('config',ID,{allow_google_signals:false,allow_ad_personalization_signals:false});
 script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+ID;document.head.append(script);initialized=true;
}
const manage=document.createElement('button');manage.type='button';manage.className='ai-cookie-manage';manage.textContent='Preferencias de cookies';footer.append(manage);
const policy=document.createElement('a');policy.className='ai-cookie-manage';policy.textContent='Privacidad';policy.href='/privacidad/';footer.append(policy);if(!production){const terms=document.createElement('a');terms.className='ai-cookie-manage';terms.textContent='Condiciones';terms.href='/condiciones/';footer.append(terms);}
const banner=document.createElement('section');banner.id='ai-cookie-banner';banner.hidden=true;banner.setAttribute('aria-labelledby','ai-cookie-heading');
banner.innerHTML='<div><h2 id="ai-cookie-heading">Tu privacidad importa</h2><p>Usamos almacenamiento necesario para el funcionamiento de la web. Con tu permiso, también usamos cookies de análisis. Puedes aceptar, rechazar las opcionales o configurar tus preferencias.</p></div><div class="ai-cookie-actions"><button type="button" data-cookie="reject">Rechazar</button><button type="button" data-cookie="accept">Aceptar</button><button type="button" data-cookie="custom" class="ai-cookie-quiet">Configurar</button></div>';
document.body.append(banner);
const dialog=document.createElement('dialog');dialog.id='ai-cookie-settings';dialog.setAttribute('aria-labelledby','ai-cookie-title');
dialog.innerHTML='<div class="ai-cookie-head"><h2 id="ai-cookie-title">Preferencias de cookies y privacidad</h2><button type="button" data-cookie="close" aria-label="Cerrar">×</button></div><p>Puedes cambiar tu elección en cualquier momento.</p><div class="ai-cookie-category"><div><strong>Necesarias</strong><small>Guardan preferencias, favoritos, selección temporal de informes cuando la solicitas y, cuando corresponde, la sesión. No se desactivan aquí.</small></div><span>Siempre activas</span></div><label class="ai-cookie-category"><div><strong>De análisis</strong><small>Google Analytics ayuda a conocer el uso de la web. Solo se activa con tu permiso en producción.</small></div><input type="checkbox" id="ai-cookie-analytics" aria-label="Permitir cookies de análisis"></label><p>'+(!production?'En esta versión de prueba no se envían datos a Google Analytics. ':'')+'Tu elección se conserva en este navegador durante un máximo de 180 días.</p><p>Las suscripciones se realizan en Substack y sus servicios tienen sus propias condiciones. El acceso a las calculadoras manuales y CSV no requiere registro. Para consultas sobre privacidad, escribe a <a href="mailto:info@tesinversion.com">info@tesinversion.com</a>.</p><p class="ai-cookie-draft">Información provisional; la política de privacidad completa está pendiente de revisión.</p><div class="ai-cookie-actions"><button type="button" data-cookie="save">Guardar preferencias</button><button type="button" data-cookie="reject">Rechazar</button></div><p id="ai-cookie-status" role="status"></p>';
document.body.append(dialog);
const checkbox=dialog.querySelector('#ai-cookie-analytics'),status=dialog.querySelector('#ai-cookie-status');
function render(){banner.hidden=current!==null;status.textContent=storageOk?'':'Tu navegador no permite guardar esta elección entre visitas.';document.documentElement.dataset.aiAnalytics=current?.analytics===true?'accepted':current?'rejected':'undecided';}
function open(){previousFocus=document.activeElement;checkbox.checked=current?.analytics===true;if(!dialog.open)dialog.showModal();}
function choose(analytics){current={version:VERSION,analytics,at:Date.now()};try{localStorage.setItem(KEY,JSON.stringify(current));storageOk=true}catch{storageOk=false}apply();render();if(dialog.open)dialog.close();if(previousFocus?.isConnected&&!previousFocus.closest('[hidden]'))previousFocus.focus({preventScroll:true});else manage.focus({preventScroll:true});}
function action(e){const key=e.target.closest('[data-cookie]')?.dataset.cookie;if(key==='accept')choose(true);else if(key==='reject')choose(false);else if(key==='custom')open();else if(key==='save')choose(checkbox.checked);else if(key==='close')dialog.close();}
banner.addEventListener('click',action);dialog.addEventListener('click',action);manage.addEventListener('click',open);if(production)policy.addEventListener('click',e=>{e.preventDefault();open();});dialog.addEventListener('close',()=>{if(previousFocus?.isConnected&&!previousFocus.closest('[hidden]'))previousFocus.focus({preventScroll:true});});
current=read();apply();render();
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){current=read();apply();render();if(dialog.open)checkbox.checked=current?.analytics===true}});
window.addEventListener('pageshow',()=>{if(storageOk){current=read();apply();render();}});
document.addEventListener('click',e=>{if(!production||current?.analytics!==true||typeof window.gtag!=='function')return;const a=e.target.closest('a[href]');if(!a)return;let u;try{u=new URL(a.href)}catch{return}if(u.hostname!=='tesinversion.substack.com')return;window.gtag('event','newsletter_outbound_click',{placement:a.closest('header')?'header':a.closest('.hero')?'hero':a.closest('#articulos')?'articles':a.closest('#newsletter')?'newsletter':location.pathname,destination:u.pathname.includes('/subscribe')?'subscribe':u.pathname.includes('/archive')?'archive':'home'});});
})();
