/* Envío same-origin; la clave de correo solo existe en la función del servidor. */
(()=>{
  'use strict';
  const form=document.getElementById('contacto-form'),button=document.getElementById('contact-send'),status=document.getElementById('contact-status');
  const consent=document.getElementById('contact-consent');
  if(!form||!button||!status||!consent)return;
  let pending=false,requestId=null,lastPayload=null;
  const get=id=>document.getElementById(id).value.trim();
  const show=(text,state)=>{status.textContent=text;status.dataset.state=state;};
  button.disabled=false;
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(pending||!form.reportValidity())return;
    const payload={name:get('contact-name'),email:get('contact-email'),message:get('contact-message'),website:get('contact-website'),consent:consent.checked,consentVersion:consent.dataset.version};
    if(!payload.consent||!payload.consentVersion){show('Autoriza el tratamiento para enviar tu consulta.','error');return;}
    if(!payload.name||!payload.email||!payload.message){show('Completa todos los campos para enviar tu consulta.','error');return;}
    const serialized=JSON.stringify(payload);
    if(serialized!==lastPayload||!requestId){requestId=crypto.randomUUID();lastPayload=serialized;}
    pending=true;button.disabled=true;button.textContent='Enviando…';show('Enviando mensaje…','pending');
    try{
      const result=await fetch('/api/contacto',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,id:requestId}),signal:AbortSignal.timeout(15000)});
      let data={};try{data=await result.json();}catch{}
      if(result.ok&&data.ok===true&&data.code==='accepted'){
        if(JSON.stringify({name:get('contact-name'),email:get('contact-email'),message:get('contact-message'),website:get('contact-website'),consent:consent.checked,consentVersion:consent.dataset.version})===serialized)form.reset();
        requestId=null;lastPayload=null;show('Mensaje enviado correctamente. Gracias por escribirme.','success');
      }else if(result.status===429){
        show('Has enviado varias solicitudes. Espera un minuto antes de volver a intentarlo.','error');
      }else if(result.status===400||result.status===413){
        show('Revisa los campos del formulario y vuelve a intentarlo.','error');
      }else{
        show('No se pudo confirmar el envío. Inténtalo de nuevo o escribe a info@tesinversion.com.','error');
      }
    }catch{
      show('No se pudo confirmar el envío. Inténtalo de nuevo o escribe a info@tesinversion.com.','error');
    }finally{pending=false;button.disabled=false;button.textContent='Enviar';}
  });
})();
