// Development only. Records simulated preferences, never legal consent.
const ORIGIN = 'https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const URL = Deno.env.get('SUPABASE_URL');
const PUBLIC_KEY = Deno.env.get('SUPABASE_ANON_KEY');
const SERVER_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const cors = {'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Vary':'Origin','Cache-Control':'no-store'};
function respond(status:number,body:unknown){return new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});}
Deno.serve(async(req:Request)=>{
 if(req.headers.get('origin')!==ORIGIN)return respond(403,{error:'preview_only'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return respond(405,{error:'method'});
 if(!URL||!PUBLIC_KEY||!SERVER_KEY)return respond(503,{error:'configuration'});
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [^\s]+$/.test(auth))return respond(401,{error:'session_required'});
 try{
  const authResponse=await fetch(URL+'/auth/v1/user',{headers:{apikey:PUBLIC_KEY,Authorization:auth},signal:AbortSignal.timeout(10000)});
  if(!authResponse.ok)return respond(authResponse.status===401||authResponse.status===403?401:503,{error:'session_validation'});
  const user=await authResponse.json();
  if(!user.email_confirmed_at||user.is_anonymous!==false||typeof user.id!=='string'||! /^[0-9a-f-]{36}$/i.test(user.id))return respond(403,{error:'verified_account_required'});
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return respond(415,{error:'json_required'});
  const raw=await req.text();if(raw.length>1024)return respond(413,{error:'too_large'});
  let body;try{body=JSON.parse(raw);}catch{return respond(400,{error:'invalid_json'});}
  if(!body||typeof body!=='object'||Array.isArray(body))return respond(400,{error:'invalid_payload'});
  const keys=Object.keys(body).sort().join(',');
  const isRead=body.action==='read'&&keys==='action';
  const isSave=body.action==='save'&&keys==='action,newsletter,privacy,terms'&&body.privacy===true&&body.terms===true&&typeof body.newsletter==='boolean';
  if(!isRead&&!isSave)return respond(400,{error:'invalid_choice'});
  const url=new globalThis.URL(URL+'/rest/v1/account_consent_preview');
  url.searchParams.set('user_id','eq.'+user.id);
  url.searchParams.set('select','privacy_choice,terms_choice,newsletter_choice,recorded_at');
  const headers={apikey:SERVER_KEY,Authorization:'Bearer '+SERVER_KEY,'Content-Type':'application/json',Prefer:'return=representation'};
  const result=await fetch(url,{method:isRead?'GET':'PATCH',headers,body:isRead?undefined:JSON.stringify({privacy_choice:true,terms_choice:true,newsletter_choice:body.newsletter,recorded_at:new Date().toISOString()}),signal:AbortSignal.timeout(10000)});
  if(!result.ok)return respond(503,{error:'storage_unavailable'});
  const rows=await result.json();
  if(!Array.isArray(rows)||rows.length!==1)return respond(403,{error:'test_account_only'});
  const row=rows[0];
  return respond(200,{simulation:true,privacy:row.privacy_choice,terms:row.terms_choice,newsletter:row.newsletter_choice,recorded_at:row.recorded_at});
 }catch{return respond(503,{error:'temporary_failure'});}
});
