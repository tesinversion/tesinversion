/* F06.3 — prueba aislada de sesión persistente, solo cuentas existentes. */
(async () => {
'use strict';
const HOST='deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const API='https://cdahthwehsffvvpjmery.supabase.co';
const PUBLIC_KEY='sb_publishable_1ECISQduGZiDnbQXN8w9ew_E5yvE4WV';
const SITE_KEY='0x4AAAAAAGqIEOfzrt2PKqSE';
const $=id=>document.getElementById(id);
let captcha=null, widget=null, email='', client=null, signedIn=false, busy=false, loaded=false, loading=false, nextSend=0, timer=null, generation=0;
const allowed=location.hostname===HOST && location.protocol==='https:';
const STORAGE_KEY='ai-session-preview-v1';
const SDK='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
function loadSDK(){return new Promise((resolve,reject)=>{const script=document.createElement('script');let done=false;const finish=(ok)=>{if(done)return;done=true;clearTimeout(timer);if(!ok){script.remove();reject(new Error('SDK unavailable'));}else resolve();};const timer=setTimeout(()=>finish(false),20000);script.src=SDK;script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';script.onload=()=>finish(typeof window.supabase?.createClient==='function');script.onerror=()=>finish(false);document.head.append(script);});}
const compact=location.pathname==='/cuenta/';
function displayUser(user,message){if(!user?.id||!user.email_confirmed_at||user.is_anonymous)throw new Error('unconfirmed account');signedIn=true;email=user.email||'';$('verified-user').textContent=(compact?'':'Cuenta de prueba: ')+email;$('session-status').textContent=compact?'Correo verificado':message;$('logout-error').textContent='';show('success');preferenceSync();if(compact){setTimeout(()=>{preferencesRun(false);const hash=location.hash.slice(1);if(['mis-accesos','mi-informacion'].includes(hash))document.getElementById(hash)?.scrollIntoView({block:'start'});},0);}}
let preferencesEpoch=0, preferenceBusy=false;
function preferencesReset(){preferencesEpoch++;preferenceBusy=false;const form=$('preferences-form');if(!form)return;form.hidden=true;form.reset();$('preferences-status').textContent='';$('preferences-load').disabled=false;$('preferences-save').disabled=true;}
async function preferencesCall(payload){
 const initial=await client.auth.getSession();if(initial.error||!initial.data.session)throw new Error('session');
 const response=await fetch(API+'/functions/v1/consent-preview',{method:'POST',headers:{apikey:PUBLIC_KEY,Authorization:'Bearer '+initial.data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});
 const data=await response.json();if(!response.ok||data.simulation!==true)throw new Error('request');
 return data;
}
function preferenceSync(){if(!$('preferences-form'))return;$('preferences-save').disabled=preferenceBusy||!signedIn||!$('pref-privacy').checked||!$('pref-terms').checked;$('preferences-load').disabled=preferenceBusy||!signedIn;}
async function preferencesRun(save){
 if(!signedIn||busy||preferenceBusy)return;
 const epoch=preferencesEpoch;preferenceBusy=true;preferenceSync();
 $('preferences-status').textContent=save?'Guardando preferencias de prueba…':'Consultando preferencias de prueba…';
 try{
  const data=await preferencesCall(save?{action:'save',privacy:$('pref-privacy').checked,terms:$('pref-terms').checked,newsletter:$('pref-newsletter').checked}:{action:'read'});
  if(epoch!==preferencesEpoch||!signedIn)return;
  $('pref-privacy').checked=data.privacy===true;$('pref-terms').checked=data.terms===true;$('pref-newsletter').checked=data.newsletter===true;$('preferences-form').hidden=false;
  $('preferences-status').textContent=compact?(save?'Cambios guardados.':''):data.recorded_at?'Preferencias de prueba '+(save?'guardadas':'recuperadas')+' · '+new Date(data.recorded_at).toLocaleString('es-CR'):'Todavía no hay preferencias de prueba guardadas.';
 }catch{if(epoch===preferencesEpoch)$('preferences-status').textContent='No se pudieron comprobar las preferencias. Inténtalo de nuevo.';}
 finally{if(epoch===preferencesEpoch){preferenceBusy=false;preferenceSync();}}
}
function clearUI(){preferencesReset();signedIn=false;email='';$('email').value='';$('otp').value='';$('test-consent').checked=false;$('verified-user').textContent='';$('session-status').textContent='';show('access');loadCaptcha();sync();}
function show(section){for(const id of ['access','verify','success'])$(id).hidden=id!==section;$(section).querySelector('h1').focus();}
function setChallenge(message, retry=false){$('challenge-status').textContent=message;$('retry').hidden=!retry;}
function sync(){const remain=Math.max(0,Math.ceil((nextSend-Date.now())/1000));$('send').disabled=!allowed||!client||busy||signedIn||!captcha||!$('test-consent').checked||!$('email').validity.valid||remain>0;$('send').textContent=remain?'Solicitar otro código en '+remain+' s':'Enviar código';if($('resend-code')){$('resend-code').disabled=busy||signedIn||remain>0;$('resend-code').textContent=remain?'Solicitar otro código en '+remain+' s':'Solicitar otro código';}if(timer)clearTimeout(timer);if(remain)timer=setTimeout(sync,1000);}
function invalidate(){captcha=null;sync();}
function render(){
  invalidate();
  const current=++generation;
  try{
    if(widget!==null)window.turnstile.remove(widget);
    widget=null;setChallenge('Verificando seguridad…');
    widget=window.turnstile.render('#challenge',{sitekey:SITE_KEY,theme:'light',size:'flexible',language:'es',action:'account_access','response-field':false,retry:'never','refresh-expired':'manual','refresh-timeout':'manual',
      callback:token=>{if(current!==generation)return;captcha=token;setChallenge('Verificación de seguridad completada.');sync();},
      'expired-callback':()=>{if(current!==generation)return;invalidate();setChallenge('La verificación caducó. Vuelve a verificar.',true);},
      'timeout-callback':()=>{if(current!==generation)return;invalidate();setChallenge('La verificación tardó demasiado.',true);},
      'error-callback':()=>{if(current===generation){invalidate();setChallenge('No se pudo verificar el navegador.',true);}return true;},
      'unsupported-callback':()=>{if(current===generation){invalidate();setChallenge('Utiliza un navegador actualizado.',true);}}
    });
  }catch{invalidate();setChallenge('No se pudo mostrar la verificación.',true);}
}
function loadCaptcha(){
 if(!allowed||loading)return;
 if(loaded&&window.turnstile){render();return;}
 loading=true;setChallenge('Preparando la verificación de seguridad…');
 const script=document.createElement('script');let settled=false;
 const t=setTimeout(fail,30000);
 function fail(){if(settled)return;settled=true;clearTimeout(t);loading=false;script.remove();invalidate();setChallenge('No se pudo cargar Cloudflare. Inténtalo nuevamente.',true);}
 window.aiAuthCaptchaLoaded=()=>{if(settled)return;settled=true;clearTimeout(t);loading=false;loaded=true;render();};
 script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=aiAuthCaptchaLoaded';script.async=true;script.onerror=fail;document.head.append(script);
}
function explain(e,verification=false){
 if(e.status===429)return 'Se alcanzó un límite temporal. Espera antes de intentarlo de nuevo.';
 if(e.code==='captcha_failed')return 'La verificación de seguridad no fue aceptada. Inténtalo nuevamente.';
 if(e.status===400||e.status===403||e.status===422)return verification?'Código incorrecto o caducado. Comprueba el correo o solicita otro código.':'No se pudo solicitar el código. Revisa los datos e inténtalo nuevamente.';
 return 'No se pudo conectar o completar la solicitud. Inténtalo nuevamente.';
}
$('email').addEventListener('input',sync);$('test-consent').addEventListener('change',sync);$('retry').addEventListener('click',loadCaptcha);
$('request-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!allowed||!client||busy||signedIn||!captcha||!$('request-form').reportValidity()||Date.now()<nextSend)return;
 busy=true;const proof=captcha;invalidate();$('request-error').textContent='';nextSend=Date.now()+60000;sync();
 const submitted=$('email').value.trim();
 try{
  const {error}=await client.auth.signInWithOtp({email:submitted,options:{shouldCreateUser:false,captchaToken:proof}});if(error)throw error;
  email=submitted;$('recipient').textContent=compact?'Si la solicitud se procesa correctamente, recibirás un código de acceso. Revisa tu correo, incluida la carpeta de spam.':'Si la solicitud se procesa correctamente, recibirás el código en '+email+'. Revisa también correo no deseado.';$('otp').value='';$('verify-error').textContent='';if($('resend-status'))$('resend-status').textContent='Si no recibes el código o ha caducado, puedes solicitar otro.';show('verify');$('otp').focus();
 }catch(e){$('request-error').textContent=explain(e);render();}
 finally{busy=false;sync();}
});
$('otp').addEventListener('input',()=>{$('otp').value=$('otp').value.replace(/[^0-9]/g,'').slice(0,6);$('verify-error').textContent='';});
$('verify-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!allowed||!client||busy||signedIn||!email||!/^[0-9]{6}$/.test($('otp').value))return;
 busy=true;sync();$('verify-button').disabled=true;$('back').disabled=true;$('verify-error').textContent='';
 try{
  const {data,error}=await client.auth.verifyOtp({email,token:$('otp').value,type:'email'});$('otp').value='';if(error)throw error;if(!data.session)throw new Error('no session');
  const check=await client.auth.getUser();if(check.error)throw check.error;
  if(String(check.data.user?.email).toLowerCase()!==email.toLowerCase())throw new Error('account mismatch');
  displayUser(check.data.user,'Sesión iniciada y confirmada por Supabase.');
 }catch(e){try{await client.auth.signOut({scope:'local'});}catch{}signedIn=false;$('verify-error').textContent=explain(e,true);}
 finally{busy=false;$('verify-button').disabled=false;$('back').disabled=false;sync();}
});
$('back').addEventListener('click',()=>{if(busy)return;$('otp').value='';$('verify-error').textContent='';show('access');render();$('email').focus();});
$('resend-code')?.addEventListener('click',()=>{if(busy||signedIn||Date.now()<nextSend)return;$('otp').value='';$('verify-error').textContent='';$('request-error').textContent='';$('email').value=email;show('access');render();sync();$('email').focus();});
$('logout').addEventListener('click',async()=>{
 if(busy||preferenceBusy||!signedIn||!client)return;busy=true;$('logout').disabled=true;$('refresh').disabled=true;$('logout-error').textContent='';
 try{const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;clearUI();}
 catch{$('logout-error').textContent='No se pudo confirmar el cierre de sesión. Inténtalo nuevamente.';}
 finally{busy=false;$('logout').disabled=false;$('refresh').disabled=false;sync();}
});
$('refresh').addEventListener('click',async()=>{
 if(busy||preferenceBusy||!signedIn||!client)return;busy=true;$('logout').disabled=true;$('refresh').disabled=true;$('logout-error').textContent='';
 try{const {data,error}=await client.auth.refreshSession();if(error||!data.session)throw error||new Error('no session');const check=await client.auth.getUser();if(check.error)throw check.error;displayUser(check.data.user,'Renovación confirmada por Supabase.');}
 catch{ $('logout-error').textContent='No se pudo renovar la sesión. Cierra sesión y vuelve a acceder.';}
 finally{busy=false;$('logout').disabled=false;$('refresh').disabled=false;}
});
$('access').hidden=true;
try{
 if(!allowed)throw new Error('host');
 localStorage.setItem(STORAGE_KEY+'-probe','1');localStorage.removeItem(STORAGE_KEY+'-probe');
 if(window.AIAccountSession){client=await window.AIAccountSession.getClient();}else{await loadSDK();client=window.supabase.createClient(API,PUBLIC_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:STORAGE_KEY}});}
 const initial=await client.auth.getSession();if(initial.error)throw initial.error;
 if(initial.data.session){const check=await client.auth.getUser();if(check.error)throw check.error;displayUser(check.data.user,'Sesión recuperada y confirmada por Supabase.');}
 else{show('access');sync();loadCaptcha();}
 client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'&&signedIn&&!busy)clearUI();});
 if(compact){const selected=new URLSearchParams(location.search).get('herramienta');const routes=['roic','ebitda','posicion-financiera','beneficio-neto','cagr','working-capital'];if(routes.includes(selected)&&$('resume')){$('resume').href='/calculadoras/'+selected+'/';$('resume').hidden=false;}window.addEventListener('hashchange',()=>{if(signedIn&&['mis-accesos','mi-informacion'].includes(location.hash.slice(1)))document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start'});});}
 if($('preferences-form')){
  $('preferences-load').addEventListener('click',()=>preferencesRun(false));
  $('preferences-form').addEventListener('change',preferenceSync);
  $('preferences-form').addEventListener('submit',e=>{e.preventDefault();if(!$('preferences-save').disabled)preferencesRun(true);});
  preferenceSync();
 }
 $('boot-status').hidden=true;
}catch{
 $('boot-status').textContent=allowed?'No se pudo iniciar o comprobar la sesión. Recarga la página y revisa tu conexión y almacenamiento del navegador.':'Prueba disponible únicamente en el entorno de desarrollo autorizado.';
 $('access').hidden=true;$('verify').hidden=true;$('success').hidden=true;
}
})();