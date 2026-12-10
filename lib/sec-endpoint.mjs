import {timingSafeEqual} from 'node:crypto';
import clientModule from './sec-client.cjs';
import serviceModule from './sec-service.cjs';
import gateModule from './sec-gate.cjs';
const {createClient}=clientModule,{createService,InputError}=serviceModule,{createGate}=gateModule;
let dispatch;
const respond=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}});
const authorized=(header,secret)=>{
 if(typeof secret!=='string'||secret.length<32||typeof header!=='string'||header.length>512)return false;
 const a=Buffer.from(header),b=Buffer.from('Bearer '+secret);return a.length===b.length&&timingSafeEqual(a,b);
};
export default async function handler(request){
 // Neither a hostname check nor a per-instance cache is an access control.
 // Must be configured explicitly in Deploy Preview context only.
 if(new URL(request.url).hostname!=='deploy-preview-7--fabulous-tulumba-30323b.netlify.app'||process.env.SEC_PILOT_ENABLED!=='true')return respond({error:'Piloto SEC no habilitado.'},503);
 if(!authorized(request.headers.get('authorization'),process.env.SEC_PILOT_TOKEN))return respond({error:'Acceso no autorizado.'},401);
 if(request.method!=='GET')return respond({error:'Método no permitido.'},405);
 const u=new URL(request.url);
 if(u.search.length>512||new Set(u.searchParams.keys()).size!==[...u.searchParams.keys()].length)return respond({error:'Consulta inválida.'},400);
 try{
  if(!dispatch){
   const reserve=createGate({url:process.env.SEC_SUPABASE_URL,key:process.env.SEC_SUPABASE_SECRET_KEY});
   dispatch=createService(createClient({beforeRequest:reserve}));
  }
  return respond(await dispatch(Object.fromEntries(u.searchParams)));
 }catch(e){return e instanceof InputError?respond({error:e.message},400):respond({error:'No se pudo completar la consulta. Usa la entrada manual o CSV.'},503);}
}
export const config={path:'/api/sec-pilot',rateLimit:{windowLimit:12,windowSize:60,aggregateBy:['ip','domain']}};
