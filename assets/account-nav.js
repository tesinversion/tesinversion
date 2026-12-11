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
function render(){toggle.classList.toggle('ai-account-signed',active);toggle.setAttribute('aria-label',active?'Mi cuenta':'Iniciar sesión');links.replaceChildren();const add=(label,href)=>{const a=document.createElement('a');a.href=href;a.textContent=label;links.append(a)};if(active){add('Mi cuenta','/cuenta/');add('Mi información','/cuenta/#mi-informacion');add('Mis accesos','/cuenta/#mis-accesos');const b=document.createElement('button');b.type='button';b.textContent='Cerrar sesión';b.className='ai-account-menu-logout';b.addEventListener('click',async()=>{b.disabled=true;try{const client=await getClient();const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;epoch++;active=false;render();close();location.assign('/cuenta/');}catch{b.textContent='Reintentar cierre de sesión';b.disabled=false;}});links.append(b)}else{add('Iniciar sesión','/cuenta/');}}
toggle.addEventListener('click',()=>{if(dropdown.hidden){render();check();dropdown.hidden=false;toggle.setAttribute('aria-expanded','true')}else close()});
document.addEventListener('click',e=>{if(!nav.contains(e.target))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dropdown.hidden){e.preventDefault();close(true)}});
nav.addEventListener('focusout',e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget))close()});
links.addEventListener('click',e=>{if(e.target.closest('a'))close()});
window.addEventListener('pageshow',()=>{check();close()});window.addEventListener('storage',e=>{if(e.key===key)check()});render();if(hasStored())check();
})();