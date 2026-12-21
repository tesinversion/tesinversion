// C08.2 — authenticated calculator pilot. No public or production access.
// 2026-12-14: rebuild preview after owner configured the account activation environment variables; authorization logic unchanged.
import clientModule from '../../lib/sec-client.cjs';
import serviceModule from '../../lib/sec-service.cjs';
import extraModule from '../../lib/sec-calculator-extra.cjs';
import gateModule from '../../lib/sec-gate-v2.cjs';
import {randomUUID} from 'node:crypto';
const HOST='deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const AUTH_URL='https://cdahthwehsffvvpjmery.supabase.co';
const PUBLIC_KEY='sb_publishable_1ECISQduGZiDnbQXN8w9ew_E5yvE4WV';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const respond=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex',...extra}});
const err=(code,error,status,extra)=>respond({code,error},status,extra);
// Only the verified Auth user ID is sent to this server-only RPC.
function makeQuotaRpc(env,fetcher){
 const url=String(env.SEC_SUPABASE_URL||'').replace(/\/$/,'');
 if(url!==AUTH_URL||!/^sb_secret_[A-Za-z0-9_-]{20,}$/.test(env.SEC_SUPABASE_SECRET_KEY||''))throw Error('quota config');
 return async (user,action,token=null)=>{
  const res=await fetcher(url+'/rest/v1/rpc/sec_account_quota_v1',{method:'POST',headers:{apikey:env.SEC_SUPABASE_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_user:user,p_action:action,p_token:token}),signal:AbortSignal.timeout(3000),redirect:'error'});
  if(!res.ok)throw Error('quota rpc');
  const q=await res.json();
  if(!['available','busy','daily_limit','reserved','consumed','released','unavailable'].includes(q?.status)||!Number.isFinite(Date.parse(q.reset_at))||!Number.isInteger(q.remaining)||q.remaining<0||q.remaining>3)throw Error('quota response');
  return q;
 };
}
const quotaView=q=>({limit:3,remaining:q.remaining,status:q.status,reset_at:q.reset_at});
const fieldKeys={roic:['ebit','tax','equity','short','long','invest'],ebitda:['revenue','ebit','da'],'posicion-financiera':['short','long','cash','securities'],'beneficio-neto':['revenue','ebit','interestNet','tax','da','reported'],cagr:['initial','final'],'working-capital':['inventory','receivables','payables','sales','deferredRevenue']};
const normalizeCik=x=>String(x||'').replace(/^0+/,'');
// Validate every imported field before charging the account's daily import.
// Review fields are never promoted to zero or to an imported value.
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
function validReport(r,cik,accession){
 if(!r||!/^\d{10}-\d{2}-\d{6}$/.test(accession||'')||r.accession!==accession||normalizeCik(r.cik)!==normalizeCik(cik)||!validDate(r.end)||r.form!=='10-K'||!Array.isArray(r.amendments))return false;
 if(!validDate(r.filed)||r.filed<r.end)return false;
 const prefix='https://www.sec.gov/Archives/edgar/data/'+normalizeCik(cik)+'/'+accession.replace(/-/g,'')+'/';
 return typeof r.url==='string'&&r.url.startsWith(prefix)&&/^[A-Za-z0-9_.-]+\.htm[l]?$/.test(r.url.slice(prefix.length));
}
function compatible(data,p){
 const r=data?.report;
 if(data?.calculator!==p.calculator||data.unit!=='USD'||data.scale!=='millones'||typeof data.company!=='string'||!data.company.trim()||!validReport(r,p.cik,p.accession)||!data.fields||typeof data.fields!=='object'||Array.isArray(data.fields))return false;
 if(p.calculator==='cagr'&&(data.metric!=='Ingresos'||!validReport(data.startReport,p.cik,p.startAccession)||data.startReport.end>=r.end))return false;
 const keys=fieldKeys[p.calculator];
 if(!keys||Object.keys(data.fields).length!==keys.length||!keys.every(k=>Object.hasOwn(data.fields,k)))return false;
 let imported=0;
 for(const k of keys){
  const f=data.fields[k],report=k==='initial'?data.startReport:r;
  if(!f||typeof f!=='object')return false;
  if(k==='deferredRevenue'&&f.state==='not_reported'){if(f.value!==null||f.balanceVerified!==true||f.accession!==report.accession||f.end!==report.end||f.source!==report.url||report.amendments.length)return false;continue;}
  if(f.state==='review'){if(f.value!==null)return false;continue;}
  if(f.state!=='imported'||!Number.isFinite(f.value)||f.value!==f.original||f.unit!=='USD'||f.scale!=='millones'||f.accession!==report.accession||f.end!==report.end||f.source!==report.url||report.amendments.length||typeof f.tag!=='string'||!f.tag.trim())return false;
  imported++;
 }
 return imported>0;
}
export function createHandler({env=process.env,fetcher=(...a)=>globalThis.fetch(...a),makeDispatch=()=>extraModule.createAccountService(clientModule.createClient({beforeRequest:gateModule.createGateV2({url:env.SEC_SUPABASE_URL,key:env.SEC_SUPABASE_SECRET_KEY})})),makeQuota=()=>makeQuotaRpc(env,fetcher)}={}){
 let dispatch;
 return async function handler(request){
  const u=new URL(request.url);
  const ids=String(env.SEC_ACCOUNT_ALLOWED_IDS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(u.protocol!=='https:'||u.hostname!==HOST||env.SEC_ACCOUNT_ENABLED!=='true'||!ids.length||ids.some(x=>!uuid.test(x)))return err('disabled','Consulta dinámica no habilitada en este piloto.',503);
  if(request.method!==(u.searchParams.get('action')==='import'?'POST':'GET'))return err('method','Método no permitido.',405);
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
  let quota, reservation=null;
  try{
   if(p.action==='status'){
    quota=makeQuota();const q=await quota(user.id,'status');if(!['available','busy','daily_limit'].includes(q.status))throw Error('quota unavailable');
    return respond({enabled:true,scope:'FY-US-GAAP-USD',calculators:extraModule.CALCULATORS,quota:quotaView(q)});
   }
   if(p.action==='import'){
    quota=makeQuota();const id=randomUUID();const q=await quota(user.id,'reserve',id);
    if(q.status==='daily_limit')return respond({code:'account_daily_limit',error:'Has utilizado tus tres importaciones de hoy. Puedes continuar con Manual o CSV.',quota:quotaView(q)},429);
    if(q.status==='busy')return respond({code:'account_busy',error:'Hay una importación de tu cuenta en curso.',quota:quotaView(q)},429,{'Retry-After':'2'});
    if(q.status!=='reserved')throw Error('quota reserve');
    reservation=id;
   }
   dispatch ||= makeDispatch();
   let data=await dispatch(p);
   if(p.action!=='import')return respond(data);
   if(!compatible(data,p)){
    const q=await quota(user.id,'release',reservation);reservation=null;
    if(q.status!=='released')throw Error('quota release');
    return respond({code:'no_compatible_data',error:'No se encontraron cifras compatibles. Tu cupo se conserva.',quota:quotaView(q)},422);
   }
   const q=await quota(user.id,'finish',reservation);
   if(q.status!=='consumed')throw Error('quota finish');
   reservation=null;
   // Historical WC is part of this single charged import, not a new quota path.
   if(p.calculator==='working-capital'&&Array.isArray(data.history)){
    const seen=new Set(),history=[];
    for(const row of data.history.slice(0,10)){
     const r=row?.report,y=r?.end?.slice(0,4);
     if(!y||seen.has(y)||row.company!==data.company||!compatible(row,{...p,accession:r.accession}))continue;
     const f=row.cost,s=row.fields.sales;
     const validCost=f?.state==='imported'&&Number.isFinite(f.value)&&f.value>=0&&f.value===f.original&&f.unit==='USD'&&f.scale==='millones'&&f.accession===r.accession&&f.end===r.end&&f.source===r.url&&typeof f.tag==='string'&&f.tag.trim()&&s.state==='imported'&&validDate(f.start)&&f.start===s.start;
     history.push({...row,cost:validCost?f:{state:'review',value:null,reason:'Coste de ventas no confirmado.'}});seen.add(y);
    }
    data={...data,history};
   }
   return respond({...data,quota:quotaView(q)});
  }catch(e){
   // A release with the exact reservation ID can never undo a committed consumption.
   if(reservation&&quota){try{await quota(user.id,'release',reservation);}catch{}}
   if(e instanceof serviceModule.InputError)return err('input',e.message,400);
   if(e instanceof gateModule.QuotaError&&e.code==='busy')return err('busy','Hay otras consultas en curso. Intenta nuevamente.',429,{'Retry-After':'2'});
   if(e instanceof gateModule.QuotaError&&e.code==='daily_limit')return err('daily_limit','Se alcanzó el cupo diario SEC. Usa manual o CSV.',429);
   return err('unavailable','Consulta SEC no disponible. Tus cifras se conservan.',503);
  }
 };
}
export default createHandler();
export const config={path:'/api/sec-account',rateLimit:{windowLimit:12,windowSize:60,aggregateBy:['ip','domain']}};
