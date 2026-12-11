'use strict';
const assert=require('node:assert/strict');
const {createGateV2}=require('../lib/sec-gate-v2.cjs');
(async()=>{
 let n=0;
 async function check(states,expected,expectedCalls,expectedDelays){
  let calls=0,delays=0;
  const key='sb_secret_'+'x'.repeat(32);
  const reserve=createGateV2({url:'https://test.supabase.co',key,delay:async ms=>{assert.equal(ms,1200);delays++;},fetcher:async(url,opts)=>{
   assert.equal(url,'https://test.supabase.co/rest/v1/rpc/sec_reserve_request_v2');
   assert.equal(opts.headers.apikey,key);
   assert.equal(opts.headers.Authorization,undefined);
   const state=states[calls++];
   if(state==='network')throw Error('network');
   return {ok:state!=='http',json:async()=>state};
  }});
  if(expected)await assert.rejects(reserve(),e=>e.code===expected);
  else await reserve();
  assert.equal(calls,expectedCalls);assert.equal(delays,expectedDelays);n++;
 }
 await check(['ok'],null,1,0);
 await check(['busy','ok'],null,2,1);
 await check(['busy','busy'],'busy',2,1);
 await check(['daily_limit'],'daily_limit',1,0);
 await check(['busy','daily_limit'],'daily_limit',2,1);
 await check(['unavailable'],'unavailable',1,0);
 await check(['network'],'unavailable',1,0);
 await check(['http'],'unavailable',1,0);
 await check([true],'unavailable',1,0);
 console.log('SEC GATE V2 '+n+' pruebas superadas');
})().catch(e=>{console.error(e);process.exitCode=1;});
