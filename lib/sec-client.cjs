'use strict';
// Read-only EDGAR client for controlled, single-process pilot. Not a public endpoint.
const USER_AGENT='Arquitectura de la Inversion SEC pilot info@tesinversion.com';
const BASE='https://data.sec.gov';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function canonicalCik(v){const s=String(v);if(!/^\d{1,10}$/.test(s)||Number(s)===0)throw Error('CIK inválido');return s.padStart(10,'0');}
function createClient({fetcher=globalThis.fetch,delay=sleep,timeout=8000,maxBytes=30*1024*1024,beforeRequest=async()=>{},now=Date.now,cacheMaxEntries=8,cacheMaxBytes=32*1024*1024,cacheTtlMs=3600000}={}){
 let queue=Promise.resolve(),blocked=false;
 const cache=new Map();let cacheBytes=0;
 // Bound cached response payload sizes (not total process memory); LRU within this instance.
 if(!Number.isSafeInteger(cacheMaxEntries)||cacheMaxEntries<0||!Number.isSafeInteger(cacheMaxBytes)||cacheMaxBytes<0||!Number.isSafeInteger(cacheTtlMs)||cacheTtlMs<0)throw Error('Invalid cache settings');
 function drop(url){const entry=cache.get(url);if(entry){cacheBytes-=entry.bytes;cache.delete(url);}}
 function prune(t){for(const [url,entry] of cache)if(entry.until<=t)drop(url);}
 function retain(url,value,bytes){const t=now();prune(t);drop(url);if(!cacheMaxEntries||!cacheTtlMs||bytes>cacheMaxBytes)return;while(cache.size&&(cache.size>=cacheMaxEntries||cacheBytes+bytes>cacheMaxBytes))drop(cache.keys().next().value);cache.set(url,{until:t+cacheTtlMs,value,bytes});cacheBytes+=bytes;}
 async function request(url){
  const html=/\.html?$/.test(url),xml=html||url.endsWith('_htm.xml')||url.endsWith('_html.xml');
  if(blocked)throw Error('SEC limitó el acceso; detener consultas.');
  prune(now());
  const existing=cache.get(url);if(existing){cache.delete(url);cache.set(url,existing);return existing.value;}
  await delay(1000); // sequential pilot; no retries on rejection
  await beforeRequest();
  const response=await fetcher(url,{headers:{'User-Agent':USER_AGENT,'Accept':html?'text/html':xml?'application/xml,text/xml':'application/json'},redirect:'error',signal:AbortSignal.timeout(timeout)});
  if(response.status===403||response.status===429){blocked=true;throw Error('SEC HTTP '+response.status+'; detener consultas.');}
  if(!response.ok)throw Error('SEC HTTP '+response.status);
  if(!(html?/^text\/html\b/i:xml?/(?:xml|text\/plain|application\/octet-stream)/i:/application\/json/i).test(response.headers.get('content-type')||''))throw Error('Tipo de respuesta incorrecto');
  if(Number(response.headers.get('content-length')||0)>maxBytes)throw Error('Respuesta demasiado grande');
  if(!response.body)throw Error('Respuesta vacía');
  const reader=response.body.getReader(),chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>Math.min(maxBytes,xml?8e6:maxBytes))throw Error('Respuesta demasiado grande');chunks.push(value);}}
  catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.byteLength;}const decoded=new TextDecoder().decode(bytes);const data=xml?decoded:JSON.parse(decoded);
  retain(url,data,size);return data;
 }
 function get(url){const result=queue.then(()=>request(url));queue=result.catch(()=>{});return result;}
 return {statement:report=>{const url=report?.url;if(typeof url!=='string'||!/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[\w.-]+\.html?$/.test(url))throw Error('Invalid source');return get(url);},amendment:url=>{if(!/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[\w.-]+\.html?$/.test(url))throw Error('Invalid source');return get(url);},instance:report=>{const url=report?.url;if(typeof url!=='string'||!/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[A-Za-z0-9_.-]+\.htm[l]?$/.test(url))throw Error('Invalid source');return get(url.replace(/\.(htm[l]?)$/,'_$1.xml'));},tickers:()=>get('https://www.sec.gov/files/company_tickers.json'),submissions:cik=>get(BASE+'/submissions/CIK'+canonicalCik(cik)+'.json'),submissionArchive:(cik,name)=>{const prefix='CIK'+canonicalCik(cik)+'-submissions-';if(typeof name!=='string'||!name.startsWith(prefix)||!/^\d{3,6}\.json$/.test(name.slice(prefix.length)))throw Error('Archivo SEC no válido');return get(BASE+'/submissions/'+name);},facts:cik=>get(BASE+'/api/xbrl/companyfacts/CIK'+canonicalCik(cik)+'.json')};
}
module.exports={canonicalCik,createClient};
