'use strict';
const {createClient}=require('../lib/sec-client.cjs');
const {reports,extract,chooseReport}=require('../lib/sec-facts.cjs');
const {extractExtra}=require('../lib/sec-calculator-extra.cjs');
const fs=require('node:fs');
const companies=[{ticker:'AAPL',cik:320193,end:'2025-09-27',expected:{revenue:416161,ebit:133050,da:11698}},{ticker:'MSFT',cik:789019,end:'2025-06-30',expected:{revenue:281724,ebit:128528}},{ticker:'META',cik:1326801,end:'2025-12-31',expected:{revenue:200966,ebit:83276,da:18616}},{ticker:'WMT',cik:104169,end:'2026-01-31',expected:{revenue:713163,ebit:29825}}];
(async()=>{
 let requests=0;const client=createClient({beforeRequest:async()=>{if(++requests>8)throw Error('Pilot request cap exceeded');}}),results=[];
 for(const company of companies){
  const sub=await client.submissions(company.cik);
  const annual=reports(sub).filter(r=>r.form==='10-K');
  const latest=annual.length?chooseReport(sub,annual[0].accession):null;
  const today=new Date().toISOString().slice(0,10);
  if(!latest||latest.filed>today||latest.end>latest.filed)throw Error(company.ticker+' fecha de informe reciente inválida');
  const chosen=annual.filter(r=>r.end===company.end);
  if(chosen.length!==1)throw Error(company.ticker+' informe original no único');
  const facts=await client.facts(company.cik);
  const data=Object.fromEntries(['roic','ebitda'].map(calc=>[calc,extract(calc,sub,facts,chosen[0].accession)]));
  const checks=Object.entries(company.expected).map(([field,expected])=>({field,expected,actual:data.ebitda.fields[field].value,state:data.ebitda.fields[field].state,match:data.ebitda.fields[field].value===expected}));
  // Reuse each company's two EDGAR responses for every calculator.
  for(const mode of ['posicion-financiera','beneficio-neto','working-capital'])data[mode]=extractExtra(mode,sub,facts,chosen[0].accession);
  const startEnd=company.ticker==='META'?'2024-12-31':company.ticker==='AAPL'?'2023-09-30':null;
  const start=startEnd?annual.filter(r=>r.end===startEnd):[];
  if(start.length===1)data.cagr=extractExtra('cagr',sub,facts,chosen[0].accession,start[0].accession);
  const references=({AAPL:{roic:{ebit:133050,equity:73733,invest:18763},'posicion-financiera':{cash:35934,securities:18763},'working-capital':{inventory:5718,receivables:39777,payables:69860,sales:416161},cagr:{initial:383285,final:416161}},META:{roic:{ebit:83276,equity:217243,invest:45719},'posicion-financiera':{cash:35873,securities:45719},'beneficio-neto':{revenue:200966,ebit:83276,tax:25474,nonoperating:2656,reported:60458},cagr:{initial:164501,final:200966}},MSFT:{roic:{ebit:128528,equity:343479},'beneficio-neto':{revenue:281724,ebit:128528}},WMT:{'working-capital':{sales:713163}}})[company.ticker];
  // Explicitly verify the current four-field contract and deliberate manual items.
  if(Object.keys(data['posicion-financiera'].fields).sort().join(',')!=='cash,long,securities,short')throw Error('Unexpected position fields');
  for(const mode of ['roic','posicion-financiera'])for(const k of ['short','long'])if(data[mode].fields[k].state!=='review'||data[mode].fields[k].value!==null)throw Error('Manual debt field was automatically populated');
  if(data.roic.fields.tax.state!=='review'||data.roic.fields.tax.value!==null)throw Error('Manual tax field was automatically populated');
  const extraChecks=[];
  for(const [mode,values] of Object.entries(references))for(const [field,expected] of Object.entries(values)){
   const f=data[mode]?.fields?.[field];
   extraChecks.push({mode,field,expected,actual:f?.value??null,state:f?.state||'review',match:f?.state==='imported'&&f.value===expected});
  }
  const latestFields=extract('ebitda',sub,facts,latest.accession).fields;
  const availability={checkedAt:new Date().toISOString(),latest,annualCount:annual.length,latestFields:Object.fromEntries(Object.entries(latestFields).map(([k,v])=>[k,{state:v.state,value:v.value,tag:v.tag}]))};
  console.log('SEC AVAILABILITY '+JSON.stringify({ticker:company.ticker,...availability}));
  const item={ticker:company.ticker,availability,checks,extraChecks,data};
  results.push(item);
  console.log(JSON.stringify(item));
 }
 fs.mkdirSync('sec-pilot-report',{recursive:true});
 fs.writeFileSync('sec-pilot-report/report.json',JSON.stringify({source:'data.sec.gov',results},null,2));
 const matches=results.flatMap(r=>r.checks).filter(c=>c.match).length,total=results.flatMap(r=>r.checks).length;
 console.log('SEC LIVE '+matches+'/'+total+' cifras esperadas coinciden; '+requests+' consultas upstream');
 const extra=results.flatMap(r=>r.extraChecks),confirmed=extra.filter(c=>c.match).length,pending=extra.filter(c=>c.state!=='imported').length,wrong=extra.filter(c=>c.state==='imported'&&!c.match).length;
 console.log('SEC EXTRA LIVE '+confirmed+'/'+extra.length+' confirmadas; '+pending+' pendientes; '+wrong+' discrepancias importadas');
 const metaNet=results.find(r=>r.ticker==='META')?.extraChecks.find(c=>c.mode==='beneficio-neto'&&c.field==='reported');
 if(matches!==total||wrong||requests!==8||!metaNet?.match)process.exitCode=1;
})().catch(e=>{console.error('SEC LIVE ERROR '+e.message);process.exitCode=1;});
