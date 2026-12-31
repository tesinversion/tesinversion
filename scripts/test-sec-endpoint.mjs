import assert from 'node:assert/strict';
import handler from '../netlify/functions/sec.mjs';
const token='a'.repeat(40);
const req=(query='',auth='',method='GET')=>new Request('https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app/api/sec-pilot'+query,{method,headers:auth?{authorization:auth}:{}});
delete process.env.SEC_PILOT_ENABLED;
delete process.env.SEC_SUPABASE_URL;
delete process.env.SEC_SUPABASE_SECRET_KEY;
process.env.SEC_PILOT_TOKEN=token;
let called=0;globalThis.fetch=async()=>{called++;throw Error('unexpected network');};
assert.equal((await handler(req('?action=search&q=AAPL','Bearer '+token))).status,503);
process.env.SEC_PILOT_ENABLED='true';
assert.equal((await handler(new Request('https://tesinversion.com/api/sec-pilot?action=search&q=AAPL',{headers:{authorization:'Bearer '+token}}))).status,503);
assert.equal((await handler(req('?action=search&q=AAPL'))).status,401);
assert.equal((await handler(req('?action=search&q=AAPL','Bearer wrong'))).status,401);
assert.equal((await handler(req('','Bearer '+token,'POST'))).status,405);
assert.equal((await handler(req('?action=search&action=reports','Bearer '+token))).status,400);
assert.equal((await handler(req('?q='+'x'.repeat(600),'Bearer '+token))).status,400);
assert.equal((await handler(req('?action=search&q=AAPL','Bearer '+token))).status,503);
assert.equal(called,0);
console.log('SEC ENDPOINT 9 comprobaciones de bloqueo sin red superadas');

 // Test the actual endpoint, quota gate and client together, without external traffic.
process.env.SEC_SUPABASE_URL='https://test.supabase.co';
process.env.SEC_SUPABASE_SECRET_KEY='sb_secret_'+'x'.repeat(32);
let states=[],reservations=0,upstream=0;
globalThis.fetch=async(url,opts)=>{
 const u=new URL(url);
 if(u.hostname==='test.supabase.co'){
  assert.equal(u.pathname,'/rest/v1/rpc/sec_reserve_request_v2');
  assert.equal(opts.headers.apikey,process.env.SEC_SUPABASE_SECRET_KEY);
  reservations++;
  assert.ok(states.length,'unexpected quota request');
  return new Response(JSON.stringify(states.shift()),{headers:{'Content-Type':'application/json'}});
 }
 assert.equal(u.hostname,'data.sec.gov');
 upstream++;
 const cik=Number(u.pathname.match(/CIK(\d+)\.json$/)[1]);
 return new Response(JSON.stringify({cik,name:'Test',filings:{recent:{form:[]}}}),{headers:{'Content-Type':'application/json'}});
};
const report=async cik=>handler(req('?action=reports&cik='+cik,'Bearer '+token));
states=['busy','ok'];let result=await report('789019');
assert.equal(result.status,200);assert.equal(reservations,2);assert.equal(upstream,1);
assert.equal((await result.json()).cik,'0000789019');
states=['daily_limit'];result=await report('1326801');
assert.equal(result.status,429);assert.equal((await result.json()).code,'daily_limit');assert.equal(reservations,3);assert.equal(upstream,1);
states=['busy','busy'];result=await report('320193');
assert.equal(result.status,429);assert.equal(result.headers.get('Retry-After'),'2');assert.equal((await result.json()).code,'busy');assert.equal(reservations,5);assert.equal(upstream,1);
states=['unavailable'];result=await report('1326801');
assert.equal(result.status,503);assert.equal((await result.json()).code,'unavailable');assert.equal(reservations,6);assert.equal(upstream,1);
result=await report('789019');assert.equal(result.status,200);assert.equal(reservations,6);assert.equal(upstream,1);
console.log('SEC ENDPOINT 5 escenarios integrados superados');
