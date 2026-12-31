// Membership status only. Preview-specific; never activates billing or unlocks static HTML.
const HOST='deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const AUTH_URL='https://cdahthwehsffvvpjmery.supabase.co';
const PUBLIC_KEY='sb_publishable_1ECISQduGZiDnbQXN8w9ew_E5yvE4WV';
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply=(status,code=200)=>new Response(JSON.stringify({status}),{status:code,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}});
export function createHandler(env=process.env,fetcher=fetch){return async request=>{
 const u=new URL(request.url);
 if(u.protocol!=='https:'||u.hostname!==HOST||u.pathname!=='/api/membership-status'||request.method!=='GET'||u.search||request.headers.get('sec-fetch-site')==='cross-site'||(request.headers.get('origin')&&request.headers.get('origin')!==u.origin))return reply('forbidden',403);
 if(env.SUBSTACK_PREMIUM_ENABLED!=='true')return reply('disabled');
 const token=request.headers.get('authorization')||'';
 if(token.length>8192||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return reply('session_required',401);
 const url=String(env.SEC_SUPABASE_URL||'').replace(/\/$/,'');
 if(url!==AUTH_URL||!/^sb_secret_[A-Za-z0-9_-]{20,}$/.test(env.SEC_SUPABASE_SECRET_KEY||''))return reply('unavailable',503);
 try{
  const auth=await fetcher(url+'/auth/v1/user',{headers:{apikey:PUBLIC_KEY,Authorization:token},redirect:'error',signal:AbortSignal.timeout(5000)});
  if(auth.status===401||auth.status===403)return reply('session_required',401);
  if(!auth.ok)throw Error('auth');
  const user=await auth.json(),email=String(user?.email||'').trim().toLowerCase();
  if(!uuid.test(user?.id||'')||user.role!=='authenticated'||user.is_anonymous!==false||!user.email_confirmed_at||email.length>254||!emailPattern.test(email))return reply('verified_account_required',403);
  const result=await fetcher(url+'/rest/v1/rpc/substack_membership_status_v1',{method:'POST',headers:{apikey:env.SEC_SUPABASE_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_email:email}),redirect:'error',signal:AbortSignal.timeout(3000)});
  if(!result.ok)throw Error('lookup');
  const data=await result.json();if(typeof data?.active!=='boolean'||typeof data?.fresh!=='boolean'||(data.active&&!data.fresh))throw Error('response');
  return reply(!data.fresh?'sync_pending':data.active?'active':'inactive');
 }catch{return reply('unavailable',503);}
};}
export default createHandler();
export const config={path:'/api/membership-status',rateLimit:{windowLimit:12,windowSize:60,aggregateBy:['ip','domain']}};
