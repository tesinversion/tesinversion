'use strict';
// Staged v2. Activate only after additive SQL migration is verified.
class QuotaError extends Error {
 constructor(code){super(code);this.name='QuotaError';this.code=code;}
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function createGateV2({url,key,fetcher=globalThis.fetch,delay=sleep}={}){
 if(typeof url!=='string'||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)||typeof key!=='string'||!/^sb_secret_[A-Za-z0-9_-]{20,}$/.test(key))throw new QuotaError('unavailable');
 return async function reserve(){
  for(let attempt=0;attempt<2;attempt++){
   let status;
   try{
    const response=await fetcher(url.replace(/\/$/,'')+'/rest/v1/rpc/sec_reserve_request_v2',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(2000),redirect:'error'});
    if(!response.ok)throw Error('RPC');
    status=await response.json();
   }catch{throw new QuotaError('unavailable');}
   if(status==='ok')return;
   if(status==='daily_limit')throw new QuotaError('daily_limit');
   if(status!=='busy')throw new QuotaError('unavailable');
   if(attempt===0)await delay(1200);
  }
  throw new QuotaError('busy');
 };
}
module.exports={createGateV2,QuotaError};
