'use strict';
const {createClient}=require('../lib/sec-client.cjs');
const {reports,extract}=require('../lib/sec-facts.cjs');
const fs=require('node:fs');
const companies=[{ticker:'AAPL',cik:320193,end:'2025-09-27',expected:{revenue:416161,ebit:133050,da:11698}},{ticker:'MSFT',cik:789019,end:'2025-06-30',expected:{revenue:281724,ebit:128528}},{ticker:'META',cik:1326801,end:'2025-12-31',expected:{revenue:200966,ebit:83276,da:18616}}];
(async()=>{
 const client=createClient(),results=[];
 for(const company of companies){
  const sub=await client.submissions(company.cik);
  const chosen=reports(sub).filter(r=>r.form==='10-K'&&r.end===company.end);
  if(chosen.length!==1)throw Error(company.ticker+' informe original no único');
  const facts=await client.facts(company.cik);
  const data=Object.fromEntries(['roic','ebitda'].map(calc=>[calc,extract(calc,sub,facts,chosen[0].accession)]));
  const checks=Object.entries(company.expected).map(([field,expected])=>({field,expected,actual:data.ebitda.fields[field].value,state:data.ebitda.fields[field].state,match:data.ebitda.fields[field].value===expected}));
  const item={ticker:company.ticker,checks,data};
  results.push(item);
  console.log(JSON.stringify(item));
 }
 fs.mkdirSync('sec-pilot-report',{recursive:true});
 fs.writeFileSync('sec-pilot-report/report.json',JSON.stringify({source:'data.sec.gov',results},null,2));
 const matches=results.flatMap(r=>r.checks).filter(c=>c.match).length,total=results.flatMap(r=>r.checks).length;
 console.log('SEC LIVE '+matches+'/'+total+' cifras esperadas coinciden');
 if(matches!==total)process.exitCode=1;
})().catch(e=>{console.error('SEC LIVE ERROR '+e.message);process.exitCode=1;});
