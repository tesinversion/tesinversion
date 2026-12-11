'use strict';
// Read-only EDGAR client for controlled, single-process pilot. Not a public endpoint.
const USER_AGENT='Arquitectura de la Inversion SEC pilot info@tesinversion.com';
const BASE='https://data.sec.gov';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function canonicalCik(v){const s=String(v);if(!/^\d{1,10}$/.test(s)||Number(s)===0)throw Error('CIK inválido');return s.padStart(10,'0');}
function createClient({fetcher=globalThis.fetch,delay=sleep,timeout=8000,maxBytes=30*1024*1024,beforeRequest=async()=>{}}={}){
 let queue=Promise.resolve(),blocked=false;
 const cache=new Map();
 async function request(url){
  const xml=url.endsWith('_htm.xml')||url.endsWith('_html.xml');
  if(blocked)throw Error('SEC limitó el acceso; detener consultas.');
  const existing=cache.get(url);if(existing&&existing.until>Date.now())return existing.value;
  await delay(1000); // sequential pilot; no retries on rejection
  await beforeRequest();
  const response=await fetcher(url,{headers:{'User-Agent':USER_AGENT,'Accept':xml?'application/xml,text/xml':'application/json'},redirect:'error',signal:AbortSignal.timeout(timeout)});
  if(response.status===403||response.status===429){blocked=true;throw Error('SEC HTTP '+response.status+'; detener consultas.');}
  if(!response.ok)throw Error('SEC HTTP '+response.status);
  if(!(xml?/(?:xml|text\/plain|application\/octet-stream)/i:/application\/json/i).test(response.headers.get('content-type')||''))throw Error('Tipo de respuesta incorrecto');
  if(Number(response.headers.get('content-length')||0)>maxBytes)throw Error('Respuesta demasiado grande');
  if(!response.body)throw Error('Respuesta vacía');
  const reader=response.body.getReader(),chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>Math.min(maxBytes,xml?8e6:maxBytes))throw Error('Respuesta demasiado grande');chunks.push(Buffer.from(value));}}
  catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  const decoded=Buffer.concat(chunks).toString('utf8');const data=xml?decoded:JSON.parse(decoded);
  if(cache.size>=8)cache.delete(cache.keys().next().value);
  cache.set(url,{until:Date.now()+3600000,value:data});return data;
 }
 function get(url){const result=queue.then(()=>request(url));queue=result.catch(()=>{});return result;}
 return {instance:report=>{const url=report?.url;if(typeof url!=='string'||!/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[A-Za-z0-9_.-]+\.htm[l]?$/.test(url))throw Error('Invalid source');return get(url.replace(/\.(htm[l]?)$/,'_$1.xml'));},tickers:()=>get('https://www.sec.gov/files/company_tickers.json'),submissions:cik=>get(BASE+'/submissions/CIK'+canonicalCik(cik)+'.json'),facts:cik=>get(BASE+'/api/xbrl/companyfacts/CIK'+canonicalCik(cik)+'.json')};
}
module.exports={canonicalCik,createClient};
