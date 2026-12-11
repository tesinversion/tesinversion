/* F06.3 — prueba controlada de Auth REST. No sesión persistente ni datos de marketing. */
(() => {
'use strict';
const HOST='deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const API='https://cdahthwehsffvvpjmery.supabase.co/auth/v1';
const PUBLIC_KEY='sb_publishable_1ECISQduGZiDnbQXN8w9ew_E5yvE4WV';
const SITE_KEY='0x4AAAAAAGqIEOfzrt2PKqSE';
const $=id=>document.getElementById(id);
let captcha=null, widget=null, email='', accessToken=null, busy=false, loaded=false, loading=false, nextSend=0, timer=null, generation=0;
const allowed=location.hostname===HOST && location.protocol==='https:';
function show(section){for(const id of ['access','verify','success'])$(id).hidden=id!==section;$(section).querySelector('h1').focus();}
function setChallenge(message, retry=false){$('challenge-status').textContent=message;$('retry').hidden=!retry;}
function sync(){const remain=Math.max(0,Math.ceil((nextSend-Date.now())/1000));$('send').disabled=!allowed||busy||!captcha||!$('test-consent').checked||!$('email').validity.valid||remain>0;$('send').textContent=remain?'Solicitar otro código en '+remain+' s':'Enviar código';if(timer)clearTimeout(timer);if(remain)timer=setTimeout(sync,1000);}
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
async function request(path,method,body,token){
 const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),20000);
 try{
  const headers={apikey:PUBLIC_KEY,'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  const res=await fetch(API+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  const json=await res.json().catch(()=>null);
  if(!res.ok){const e=new Error('auth request failed');e.status=res.status;e.code=json&&json.error_code;throw e;}
  return json;
 }finally{clearTimeout(timeout);}
}
function explain(e,verification=false){
 if(e.status===429)return 'Se alcanzó un límite temporal. Espera antes de intentarlo de nuevo.';
 if(e.code==='captcha_failed')return 'La verificación de seguridad no fue aceptada. Inténtalo nuevamente.';
 if(e.status===400||e.status===403||e.status===422)return verification?'Código incorrecto o caducado. Comprueba el correo o solicita otro código.':'No se pudo solicitar el código. Revisa los datos e inténtalo nuevamente.';
 return 'No se pudo conectar o completar la solicitud. Inténtalo nuevamente.';
}
$('email').addEventListener('input',sync);$('test-consent').addEventListener('change',sync);$('retry').addEventListener('click',loadCaptcha);
$('request-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!allowed||busy||!captcha||!$('request-form').reportValidity()||Date.now()<nextSend)return;
 busy=true;const proof=captcha;invalidate();$('request-error').textContent='';nextSend=Date.now()+60000;sync();
 const submitted=$('email').value.trim();
 try{
  await request('/otp','POST',{email:submitted,create_user:true,gotrue_meta_security:{captcha_token:proof}});
  email=submitted;$('recipient').textContent='Si la solicitud se procesa correctamente, recibirás el código en '+email+'. Revisa también correo no deseado.';$('otp').value='';$('verify-error').textContent='';show('verify');$('otp').focus();
 }catch(e){$('request-error').textContent=explain(e);render();}
 finally{busy=false;sync();}
});
$('otp').addEventListener('input',()=>{$('otp').value=$('otp').value.replace(/[^0-9]/g,'').slice(0,6);$('verify-error').textContent='';});
$('verify-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!allowed||busy||!email||!/^[0-9]{6}$/.test($('otp').value))return;
 busy=true;$('verify-button').disabled=true;$('back').disabled=true;$('verify-error').textContent='';
 try{
  const session=await request('/verify','POST',{email,token:$('otp').value,type:'email'});
  $('otp').value='';
  if(!session||typeof session.access_token!=='string')throw new Error('no session');
  accessToken=session.access_token;
  const user=await request('/user','GET',undefined,accessToken);
  if(!user||!user.id||!user.email_confirmed_at||String(user.email).toLowerCase()!==email.toLowerCase())throw new Error('unconfirmed account');
  $('verified-user').textContent='Cuenta de prueba: '+user.email;show('success');
 }catch(e){if(accessToken){try{await request('/logout?scope=local','POST',undefined,accessToken);}catch{}accessToken=null;}$('verify-error').textContent=explain(e,true);}
 finally{busy=false;$('verify-button').disabled=false;$('back').disabled=false;}
});
$('back').addEventListener('click',()=>{if(busy)return;$('otp').value='';$('verify-error').textContent='';show('access');render();});
$('logout').addEventListener('click',async()=>{
 if(busy||!accessToken)return;busy=true;$('logout').disabled=true;$('logout-error').textContent='';
 try{await request('/logout?scope=local','POST',undefined,accessToken);accessToken=null;email='';$('email').value='';$('test-consent').checked=false;$('verified-user').textContent='';show('access');render();}
 catch{$('logout-error').textContent='No se pudo confirmar el cierre de sesión. Inténtalo de nuevo.';}
 finally{busy=false;$('logout').disabled=false;sync();}
});
if(!allowed){setChallenge('Esta prueba solo funciona en el entorno de desarrollo autorizado.');$('email').disabled=true;$('test-consent').disabled=true;return;}
sync();loadCaptcha();
})();