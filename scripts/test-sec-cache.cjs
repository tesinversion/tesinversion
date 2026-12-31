'use strict';
const assert=require('node:assert/strict');
const {createClient}=require('../lib/sec-client.cjs');
function setup(options={}){
 let t=0,fetches=0,reservations=0,fail=null,attempts=[];
 const client=createClient({delay:async()=>{},now:()=>t,beforeRequest:async()=>{reservations++;},fetcher:async url=>{
  fetches++;attempts.push(url);
  if(fail!==null)return new Response('{}',{status:fail,headers:{'Content-Type':'application/json'}});
  return new Response(JSON.stringify({url,version:fetches}),{headers:{'Content-Type':'application/json'}});
 },...options});
 return {client,advance:ms=>{t+=ms;},setFail:code=>{fail=code;},counts:()=>({fetches,reservations}),attempts};
}
(async()=>{
 const a=setup({cacheMaxEntries:2});
 const first=await a.client.tickers();
 await a.client.submissions(1);
 assert.deepEqual(await a.client.tickers(),first);
 await a.client.submissions(2);
 assert.deepEqual(await a.client.tickers(),first);
 await a.client.submissions(1);
 assert.deepEqual(a.counts(),{fetches:4,reservations:4});
 console.log('PASS SEC cache LRU retains recently used catalog');
 const b=setup({cacheTtlMs:1000});
 const x=await b.client.facts(1);
 b.advance(999);assert.deepEqual(await b.client.facts('0000000001'),x);
 b.advance(1);assert.notEqual((await b.client.facts(1)).version,x.version);
 assert.deepEqual(b.counts(),{fetches:2,reservations:2});
 console.log('PASS SEC cache expiry is absolute; hits do not extend freshness');
 const bytes=Buffer.byteLength(JSON.stringify({url:'https://data.sec.gov/api/xbrl/companyfacts/CIK0000000001.json',version:1}));
 const s=setup({cacheMaxBytes:bytes});
 await s.client.facts(1);await s.client.facts(1);await s.client.facts(2);await s.client.facts(1);
 assert.deepEqual(s.counts(),{fetches:3,reservations:3});
 const big=setup({cacheMaxBytes:1});
 await big.client.facts(1);await big.client.facts(1);
 assert.deepEqual(big.counts(),{fetches:2,reservations:2});
 console.log('PASS SEC cache byte budget and oversized response bypass');
 const concurrent=setup();
 const copies=await Promise.all([concurrent.client.facts(1),concurrent.client.facts(1),concurrent.client.facts(1)]);
 assert.deepEqual(copies[0],copies[2]);assert.deepEqual(concurrent.counts(),{fetches:1,reservations:1});
 console.log('PASS SEC cache concurrent duplicate requests use one upstream reservation');
 const e=setup();e.setFail(500);await assert.rejects(e.client.tickers());e.setFail(null);await e.client.tickers();await e.client.tickers();assert.deepEqual(e.counts(),{fetches:2,reservations:2});
 const blocked=setup();await blocked.client.tickers();blocked.setFail(429);await assert.rejects(blocked.client.facts(1));await assert.rejects(blocked.client.tickers());assert.deepEqual(blocked.counts(),{fetches:2,reservations:2});
 console.log('PASS SEC errors are not cached; throttling still fails closed');
 assert.throws(()=>setup({cacheMaxEntries:-1}));
 const off=setup({cacheMaxEntries:0});await off.client.tickers();await off.client.tickers();assert.deepEqual(off.counts(),{fetches:2,reservations:2});
 console.log('PASS SEC cache configuration validation');
})().catch(e=>{console.error(e);process.exitCode=1;});
