/* F06.3.1 — navegación de cuenta de demostración, exclusiva de preview. No autentica. */
(()=>{
'use strict';
const host=location.hostname;
if(!['deploy-preview-7--fabulous-tulumba-30323b.netlify.app','localhost','127.0.0.1'].includes(host))return;
const key='ai-account-demo-v1';
let fallback=null;
function read(){try{return sessionStorage.getItem(key)||null}catch{return fallback}}
function set(value){fallback=value;try{if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key)}catch{}window.dispatchEvent(new Event('ai-account-demo-change'))}
window.AIAccountDemo={active:()=>['yes','no'].includes(read()),newsletter:()=>read()==='yes',start:checked=>set(checked?'yes':'no'),end:()=>set(null)};
const header=document.querySelector('.ai-site-header .ai-site-inner');
if(!header)return;
const nav=document.createElement('div');nav.className='ai-account-nav';
nav.innerHTML='<button type="button" class="ai-account-toggle" aria-label="Cuenta de usuario" aria-expanded="false" aria-controls="ai-account-dropdown"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.3"/><path d="M5 20v-1.1a7 7 0 0 1 14 0V20"/></svg></button><div id="ai-account-dropdown" class="ai-account-dropdown" hidden><p class="ai-account-menu-label">Vista de prueba</p><div class="ai-account-menu-links"></div></div>';
header.classList.add('ai-account-nav-ready');header.querySelector('.ai-site-nav').append(nav);
const toggle=nav.querySelector('button'),dropdown=nav.querySelector('#ai-account-dropdown'),links=nav.querySelector('.ai-account-menu-links');
function close(focus=false){dropdown.hidden=true;toggle.setAttribute('aria-expanded','false');if(focus)toggle.focus()}
function render(){const active=window.AIAccountDemo.active();toggle.classList.toggle('ai-account-signed',active);toggle.setAttribute('aria-label',active?'Mi cuenta, sesión de demostración':'Acceso a mi cuenta');links.replaceChildren();const add=(label,href)=>{const a=document.createElement('a');a.href=href;a.textContent=label;links.append(a)};if(active){add('Mi cuenta','/cuenta/');add('Mi información','/cuenta/#mi-informacion');add('Mis accesos','/cuenta/#mis-accesos');const b=document.createElement('button');b.type='button';b.textContent='Cerrar sesión';b.className='ai-account-menu-logout';b.addEventListener('click',()=>{window.AIAccountDemo.end();close();if(location.pathname!=='/cuenta/')location.assign('/cuenta/');else toggle.focus()});links.append(b)}else{add('Iniciar sesión / Registrarme','/cuenta/');}}
toggle.addEventListener('click',()=>{if(dropdown.hidden){render();dropdown.hidden=false;toggle.setAttribute('aria-expanded','true')}else close()});
document.addEventListener('click',e=>{if(!nav.contains(e.target))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dropdown.hidden){e.preventDefault();close(true)}});
nav.addEventListener('focusout',e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget))close()});
links.addEventListener('click',e=>{if(e.target.closest('a'))close()});
window.addEventListener('ai-account-demo-change',render);window.addEventListener('pageshow',()=>{render();close()});render();
})();