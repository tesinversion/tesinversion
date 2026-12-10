'use strict';
// Distributed reservation before every uncached request to SEC. Fail closed.
function createGate({url,key,fetcher=globalThis.fetch}={}){
 if(typeof url!=='string'||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)||typeof key!=='string'||!/^sb_secret_[A-Za-z0-9_-]{20,}$/.test(key))throw Error('Control global no configurado.');
 return async function reserve(){
  const response=await fetcher(url.replace(/\/$/,'')+'/rest/v1/rpc/sec_reserve_request',{
   method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(3000),redirect:'error'
  });
  if(!response.ok||await response.json()!==true)throw Error('Cupo SEC agotado o control global no disponible.');
 };
}
module.exports={createGate};
