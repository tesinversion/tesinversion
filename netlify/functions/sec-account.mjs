// C08.2 — authenticated calculator pilot. No public or production access.
// 2026-12-14: rebuild preview after owner configured the account activation environment variables; authorization logic unchanged.
import clientModule from '../../lib/sec-client.cjs';
import serviceModule from '../../lib/sec-service.cjs';
import extraModule from '../../lib/sec-calculator-extra.cjs';
import gateModule from '../../lib/sec-gate-v2.cjs';
const HOST='deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const AUTH_URL='https://cdahthwehsffvvpjmery.supabase.co';
const PUBLIC_KEY='sb_publishable_1ECISQduGZiDnbQXN8w9ew_E5yvE4WV';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const respond=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex',...extra}});
const err=(code,error,status,extra)=>respond({code,error},status,extra);
export function createHandler({env=process.env,fetcher=(...a)=>globalThis.fetch(...a),makeDispatch=()=>extraModule.createAccountService(clientModule.createClient({beforeRequest:gateModule.createGateV2({url:env.SEC_SUPABASE_URL,key:env.SEC_SUPABASE_SECRET_KEY})}))}={}){
 let dispatch;
 return async function handler(request){
  const u=new URL(request.url);
  const ids=String(env.SEC_ACCOUNT_ALLOWED_IDS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(u.protocol!=='https:'||u.hostname!==HOST||env.SEC_ACCOUNT_ENABLED!=='true'||!ids.length||ids.some(x=>!uuid.test(x)))return err('disabled','Consulta dinámica no habilitada en este piloto.',503);
  if(request.method!=='GET')return err('method','Método no permitido.',405);
  if(request.headers.get('sec-fetch-site')==='cross-site'||(request.headers.has('origin')&&request.headers.get('origin')!=='https://'+HOST))return err('origin','Origen no permitido.',403);
  const token=request.headers.get('authorization')||'';
  if(token.length>8192||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return err('session','Inicia sesión para consultar SEC.',401);
  if(u.search.length>512||new Set(u.searchParams.keys()).size!==[...u.searchParams.keys()].length)return err('input','Consulta inválida.',400);
  const p=Object.fromEntries(u.searchParams);
  const allowed={status:['action'],search:['action','q'],catalog:['action'],reports:['action','cik'],import:['action','cik','accession','calculator','startAccession']};
  if(!Object.hasOwn(allowed,p.action)||Object.keys(p).some(k=>!allowed[p.action].includes(k)))return err('input','Consulta no disponible en el piloto.',400);
  // Verify with the actual Auth server, not browser session data or unverified JWT claims.
  let user;
  try{
   const res=await fetcher(AUTH_URL+'/auth/v1/user',{headers:{apikey:PUBLIC_KEY,Authorization:token},redirect:'error',signal:AbortSignal.timeout(5000)});
   if(res.status===401||res.status===403)return err('session','Sesión inválida o vencida.',401);
   if(!res.ok)throw Error('auth unavailable');
   user=await res.json();
  }catch{return err('auth_unavailable','No se pudo verificar la sesión. Tus cifras se conservan.',503);}
  if(!uuid.test(user?.id||'')||!user.email_confirmed_at||user.is_anonymous!==false||user.role!=='authenticated'||!ids.includes(user.id.toLowerCase()))return err('forbidden','Cuenta no autorizada para el piloto SEC.',403);
  if(p.action==='status')return respond({enabled:true,scope:'FY-US-GAAP-USD',calculators:extraModule.CALCULATORS});
  try{
   dispatch ||= makeDispatch();
   return respond(await dispatch(p));
  }catch(e){
   if(e instanceof serviceModule.InputError)return err('input',e.message,400);
   if(e instanceof gateModule.QuotaError&&e.code==='busy')return err('busy','Hay otras consultas en curso. Intenta nuevamente.',429,{'Retry-After':'2'});
   if(e instanceof gateModule.QuotaError&&e.code==='daily_limit')return err('daily_limit','Se alcanzó el cupo diario SEC. Usa manual o CSV.',429);
   return err('unavailable','Consulta SEC no disponible. Tus cifras se conservan.',503);
  }
 };
}
export default createHandler();
export const config={path:'/api/sec-account',rateLimit:{windowLimit:12,windowSize:60,aggregateBy:['ip','domain']}};
