import assert from "node:assert/strict";
import contact,{config} from "../launch-functions/contact.mjs";
const origin="https://deploy-preview-8--fabulous-tulumba-30323b.netlify.app";
const valid={name:"Persona de prueba",email:"test@example.com",message:"Consulta de prueba",website:"",consent:true,consentVersion:"contacto-2026-12-30-v1",id:"f2f53787-cdce-48cd-8591-fab469292fb8"};
const req=(data=valid,options={})=>new Request(origin+"/api/contacto",{method:"POST",headers:{origin,"content-type":"application/json",...options.headers},body:JSON.stringify(data),...Object.fromEntries(Object.entries(options).filter(([k])=>k!=="headers"))});
assert.equal(config.path,"/api/contacto");assert.equal(config.rateLimit.windowLimit,3);
const saved=globalThis.fetch,previous=process.env.CONTACT_RESEND_API_KEY,previousFallback=process.env.RESEND_API_KEY;
let calls=0;
try {
  delete process.env.CONTACT_RESEND_API_KEY; delete process.env.RESEND_API_KEY;
  globalThis.fetch=async()=>{throw Error("network not expected");};
  assert.equal((await contact(req())).status,503);
  process.env.CONTACT_RESEND_API_KEY="test-mock-no-real-secret";
  globalThis.fetch=async(url,options)=>{
    calls++;assert.equal(url,"https://api.resend.com/emails");
    const b=JSON.parse(options.body);
    assert.deepEqual(b.to,["info@tesinversion.com"]);
    assert.equal(b.from,"Arquitectura de la Inversión <contacto@auth.tesinversion.com>");
    assert.equal(b.reply_to,valid.email);assert.equal(b.subject,"Consulta desde Arquitectura de la Inversión");
    assert.equal(b.text,"Nombre: "+valid.name+"\nCorreo: "+valid.email+"\nConsentimiento: Autorizo el tratamiento de mi nombre, correo y mensaje para responder y dar seguimiento a mi consulta.\nVersión: "+valid.consentVersion+"\nReferencia: "+valid.id+"\n\nMensaje:\n"+valid.message);
    assert.equal(options.headers["Idempotency-Key"],"contact/"+valid.id);
    return new Response(JSON.stringify({id:"mock-id"}),{status:200});
  };
  for(const [data,status] of [
    [null,400], [[],400],[{...valid,consent:undefined},400],[{...valid,consent:false},400],[{...valid,consent:"true"},400],[{...valid,consentVersion:"antigua"},400],[{...valid,consentVersion:undefined},400],[{...valid,name:" "},400],[{...valid,email:"x@example.com\nBcc:other@example.com"},400],
    [{...valid,email:"no-email"},400],[{...valid,message:"x".repeat(2001)},400],[{...valid,website:"spam"},400],
    [{...valid,id:"fake"},400],[{...valid,message:"\u0000"},400],[{...valid,message:"x".repeat(17000)},413]
  ]) assert.equal((await contact(req(data))).status,status);
  assert.equal((await contact(req(valid,{headers:{origin:"https://evil.example"}}))).status,403);
  assert.equal((await contact(req(valid,{headers:{"sec-fetch-site":"cross-site"}}))).status,403);
  assert.equal((await contact(req(valid,{headers:{"content-type":"text/plain"}}))).status,415);
  assert.equal((await contact(new Request(origin+"/api/contacto"))).status,405);
  assert.equal(calls,0);
  const resp=await contact(req({...valid,to:"attacker@example.com",subject:"override",from:"fake",html:"ignored"}));
  assert.equal(resp.status,200);assert.deepEqual(await resp.json(),{ok:true,code:"accepted"});
  assert.equal(calls,1);
  globalThis.fetch=async()=>new Response("provider failure",{status:500});
  assert.equal((await contact(req())).status,502);
  globalThis.fetch=async()=>new Response("{}",{status:200});
  assert.equal((await contact(req())).status,502);
  globalThis.fetch=async()=>{throw Error("network failure");};
  assert.equal((await contact(req())).status,502);
  console.log("CONTACT: validación, destinatario fijo, origen, antispam, errores e idempotencia aprobados; proveedor simulado.");
}finally{
  globalThis.fetch=saved;
  if(previous===undefined)delete process.env.CONTACT_RESEND_API_KEY;else process.env.CONTACT_RESEND_API_KEY=previous;
  if(previousFallback===undefined)delete process.env.RESEND_API_KEY;else process.env.RESEND_API_KEY=previousFallback;
}
