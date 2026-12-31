// Only this contact endpoint is enabled in the launch bundle.
export const config = {
  path: "/api/contacto",
  rateLimit: { windowLimit: 3, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
const consentVersion = "contacto-2026-12-30-v1";
const consentText = "Autorizo el tratamiento de mi nombre, correo y mensaje para responder y dar seguimiento a mi consulta.";
const endpoint = "https://api.resend.com/emails";
const hosts = new Set(["tesinversion.com", "www.tesinversion.com", "deploy-preview-8--fabulous-tulumba-30323b.netlify.app"]);
const json = (status, ok, code) => new Response(JSON.stringify({ok, code}), {
  status, headers: {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}
});
const clean = v => typeof v === "string" ? v.trim() : "";
const emailPattern = /^[A-Za-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export default async function contact(request) {
  if (request.method !== "POST") return new Response(null,{status:405,headers:{Allow:"POST","Cache-Control":"no-store"}});
  const url = new URL(request.url);
  if (url.protocol !== "https:" || !hosts.has(url.hostname) ||
      request.headers.get("origin") !== url.origin ||
      (request.headers.get("sec-fetch-site") && request.headers.get("sec-fetch-site") !== "same-origin"))
    return json(403,false,"origin");
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
    return json(415,false,"format");
  if (Number(request.headers.get("content-length") || 0) > 16384) return json(413,false,"size");
  let data;
  try {
    const body=await request.text();
    if (new TextEncoder().encode(body).length>16384) return json(413,false,"size");
    data=JSON.parse(body);
  } catch {return json(400,false,"invalid");}
  if (!data || typeof data!=="object" || Array.isArray(data)) return json(400,false,"invalid");
  const name=clean(data.name), email=clean(data.email), message=clean(data.message), id=clean(data.id);
  if (data.consent!==true || data.consentVersion!==consentVersion) return json(400,false,"consent");
  if (typeof data.website!=="string" || data.website.trim()) return json(400,false,"invalid");
  if (!name || name.length>100 || /[\r\n\u0000-\u001f\u007f]/.test(name) ||
      email.length>254 || !emailPattern.test(email) || email.split("@")[0].length>64 ||
      !message || message.length>2000 || /\u0000/.test(message) || !uuidPattern.test(id))
    return json(400,false,"invalid");
  const key=process.env.CONTACT_RESEND_API_KEY || process.env.RESEND_API_KEY;
  if (!key) return json(503,false,"unavailable");
  try {
    const result=await fetch(endpoint,{
      method:"POST",
      headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"contact/"+id},
      body:JSON.stringify({
        from:"Arquitectura de la Inversión <contacto@auth.tesinversion.com>",
        to:["info@tesinversion.com"],
        reply_to:email,
        subject:"Consulta desde Arquitectura de la Inversión",
        text:"Nombre: "+name+"\nCorreo: "+email+"\nConsentimiento: "+consentText+"\nVersión: "+consentVersion+"\nReferencia: "+id+"\n\nMensaje:\n"+message
      }),
      signal:AbortSignal.timeout(10000)
    });
    if (!result.ok) return json(502,false,"delivery");
    const receipt=await result.json();
    if (typeof receipt.id!=="string" || !receipt.id) return json(502,false,"delivery");
    return json(200,true,"accepted");
  } catch { return json(502,false,"delivery"); }
}
