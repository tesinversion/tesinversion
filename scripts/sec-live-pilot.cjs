'use strict';
const {createClient}=require('../lib/sec-client.cjs');
const {reports,extract,chooseReport}=require('../lib/sec-facts.cjs');
const {extractExtra}=require('../lib/sec-calculator-extra.cjs');
const fs=require('node:fs');
const {buildAnnual}=require('../lib/scanner-annual.cjs');
const companies=[{ticker:'AAPL',cik:320193,end:'2025-09-27',expected:{revenue:416161,ebit:133050,da:11698}},{ticker:'MSFT',cik:789019,end:'2025-06-30',expected:{revenue:281724,ebit:128528}},{ticker:'META',cik:1326801,end:'2025-12-31',expected:{revenue:200966,ebit:83276,da:18616}},{ticker:'WMT',cik:104169,end:'2026-01-31',expected:{revenue:713163,ebit:29825}},{ticker:'COST',cik:909832,end:'2026-08-30',expected:{revenue:303154,ebit:11685}},{ticker:'NKE',cik:320187,end:'2026-05-31',expected:{revenue:46398}},{ticker:'TGT',cik:27419,end:'2026-01-31',expected:{revenue:104780,ebit:5117}},{ticker:'CMG',cik:1058090,end:'2025-12-31',expected:{revenue:11925.601,ebit:1935.798}}];
(async()=>{
 let requests=0;const client=createClient({beforeRequest:async()=>{if(++requests>17)throw Error('Pilot request cap exceeded');}}),results=[],profiles=[];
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
  const references=({AAPL:{roic:{ebit:133050,equity:73733,invest:18763},'posicion-financiera':{cash:35934,securities:18763},'working-capital':{inventory:5718,receivables:39777,payables:69860,sales:416161},cagr:{initial:383285,final:416161}},META:{roic:{ebit:83276,equity:217243,invest:45719},'posicion-financiera':{cash:35873,securities:45719},'beneficio-neto':{revenue:200966,ebit:83276,tax:25474,nonoperating:2656,reported:60458},cagr:{initial:164501,final:200966}},MSFT:{roic:{ebit:128528,equity:343479},'beneficio-neto':{revenue:281724,ebit:128528}},WMT:{'working-capital':{sales:713163,receivables:4900},roic:{short:10138,long:34624,invest:0}},COST:{roic:{short:2248,long:3914,invest:1094},'posicion-financiera':{short:2248,long:3914,cash:20207,securities:1094}},NKE:{roic:{ebit:3797,short:2000,long:5942,invest:1464},'working-capital':{inventory:7501,receivables:5931,payables:3600,sales:46398}},TGT:{roic:{ebit:5117,short:1999,long:12344,invest:4611},'posicion-financiera':{cash:877,securities:4611,short:1999,long:12344}},CMG:{roic:{short:0,long:0,invest:698.591},'posicion-financiera':{short:0,long:0,cash:350.545,securities:698.591},'working-capital':{inventory:49.508,receivables:156.466,payables:212.813,sales:11925.601}}})[company.ticker]||{}
  // Explicitly verify the current four-field contract and deliberate manual items.
  if(Object.keys(data['posicion-financiera'].fields).sort().join(',')!=='cash,long,securities,short')throw Error('Unexpected position fields');
  for(const k of ['short','long'])if(data.roic.fields[k].value!==data['posicion-financiera'].fields[k].value)throw Error('Debt methodology inconsistent');
  if(data.roic.fields.tax.state!=='review'||data.roic.fields.tax.value!==null)throw Error('Manual tax field was automatically populated');
  const extraChecks=[];
  for(const [mode,values] of Object.entries(references))for(const [field,expected] of Object.entries(values)){
   const f=data[mode]?.fields?.[field];
   extraChecks.push({mode,field,expected,actual:f?.value??null,state:f?.state||'review',match:f?.state==='imported'&&f.value===expected});
  }
  if(company.ticker==='COST'){const profile=buildAnnual(sub,facts),latest=profile.years.find(y=>y.end===company.end);if(!latest||latest.fields.debtCP.value!==2248||latest.fields.debtLP.value!==3914||latest.fields.marketable.value!==1094||latest.fields.cash.value!==20207||data['posicion-financiera'].fields.short.value+data['posicion-financiera'].fields.long.value-data['posicion-financiera'].fields.cash.value-data['posicion-financiera'].fields.securities.value!==-15139)throw Error('Costco balance reconciliation failed');const f=latest.fields;if(f.tax.value!==3025||f.pretax.value!==12251||f.equity.value!==35803||f.tax.start!==f.pretax.start||f.tax.start!==f.ebit.start)throw Error('Costco ROIC inputs not reconciled');const rate=f.tax.value/f.pretax.value,capital=f.equity.value+f.debtCP.value+f.debtLP.value-f.marketable.value,roic=f.ebit.value*(1-rate)/capital*100,leverage=-15139/f.ebit.value;if(Math.abs(roic-21.53)>.02||Math.abs(leverage+1.30)>.01)throw Error('Costco pillars mismatch');console.log('COSTCO PILLARS '+JSON.stringify({rate,capital,roic,leverage}));console.log('COSTCO FINANCIAL POSITION -15139 USD M · '+JSON.stringify(Object.fromEntries(['debtCP','debtLP','cash','marketable'].map(k=>[k,latest.fields[k]]))));}
  const profile=buildAnnual(sub,facts),p=profile.years[0];profiles.push({ticker:company.ticker,profile});const selected=latest.accession;const candidates=[];for(const [tag,def] of Object.entries(facts.facts?.['us-gaap']||{})){if(!/Cash|Investment|Securities|Debt|Borrow|CommercialPaper|LeaseLiability|Receivable|Inventory|AssetsCurrent|LiabilitiesCurrent|DeferredRevenue|ContractWithCustomerLiability|AccruedLiabilities/i.test(tag))continue;const vals=[...new Set((def.units?.USD||[]).filter(x=>x.accn===selected&&x.end===latest.end&&!x.start&&Number.isFinite(x.val)).map(x=>x.val/1e6))];if(vals.length)candidates.push([tag,vals]);}console.log('SCANNER TAGS '+JSON.stringify({ticker:company.ticker,end:latest.end,candidates}));console.log('SCANNER COVERAGE '+JSON.stringify({ticker:company.ticker,eligibility:profile.eligibility,reason:profile.reason,end:p?.end,fields:Object.fromEntries(Object.entries(p?.fields||{}).map(([k,v])=>[k,{state:v.state,value:v.value,tag:v.tag,reason:v.reason,provisionalValue:v.provisionalValue,hints:v.hints}]))}));const latestFields=extract('ebitda',sub,facts,latest.accession).fields;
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
 if(matches!==total||wrong||requests!==16||!metaNet?.match){process.exitCode=1;return;}
 const capturedAt=new Date().toISOString();
 // Publish only public SEC financial facts into an audited, dated backup; no account or token data.
 for(const entry of profiles)console.log('SCANNER_BACKUP '+JSON.stringify({capturedAt,...entry}));
 try{const raw=await client.tickers();const rows=Object.values(raw).filter(x=>x&&typeof x.ticker==='string'&&typeof x.title==='string'&&/^\d{1,10}$/.test(String(x.cik_str))&&Number(x.cik_str)>0).map(x=>({ticker:x.ticker,name:x.title,cik:String(x.cik_str).padStart(10,'0')}));if(rows.length<5000||!rows.some(x=>x.ticker==='CMG'&&x.cik==='0001058090'))throw Error('Incomplete SEC catalog');for(let i=0;i<rows.length;i+=150)console.log('SCANNER_CATALOG '+JSON.stringify(rows.slice(i,i+150)));console.log('SCANNER_CATALOG_END '+JSON.stringify({capturedAt,count:rows.length,source:'https://www.sec.gov/files/company_tickers.json'}));}catch(e){console.log('SCANNER_CATALOG_UNAVAILABLE '+e.message);}
})().catch(e=>{console.error('SEC LIVE ERROR '+e.message);process.exitCode=1;});
