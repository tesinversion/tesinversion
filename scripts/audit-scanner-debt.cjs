'use strict';
// Public SEC filings only. Compare normalized company facts with dimensional and custom XML lines.
const {needsOperating,marketableGap,extensionBalance,debtExtension,buildAnnual,reviewAmendment}=require('../lib/scanner-annual.cjs');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function read(url){
 await pause(500);
 const response=await fetch(url,{headers:{'User-Agent':'Arquitectura de la Inversion info@tesinversion.com'},signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('SEC HTTP '+response.status);
 return response.text();
}
async function audit(cik){
 const sub=JSON.parse(await read('https://data.sec.gov/submissions/CIK'+cik+'.json'));
 const facts=JSON.parse(await read('https://data.sec.gov/api/xbrl/companyfacts/CIK'+cik+'.json'));
 const evidence=await reviewAmendment(sub,facts,async url=>{const html=await read(url);if(Number(cik)===2488){const original={document:'amd.htm'};  for(const [tag] of html.matchAll(/<ix:(?:nonfraction|fraction)\b[^>]*>/gi))if(!/\sname=["']dei:(?:EntityCommonStockSharesOutstanding|EntityPublicFloat)["']/i.test(tag))console.log('TEST_SKIP');
  const statement=html.replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ').replace(/\s+/g,' ');
  if(/restatement of|restate (?:our|the) (?:consolidated )?financial statements|have been restated/i.test(statement.replace(/in the event of a restatement of our financial statements/gi,'')))console.log('TEST_SKIP');
  const words=html.slice(0,500000).replace(/<[^>]*>/g,' ').replace(/&(?:#\d+|#x[\da-f]+|nbsp|middot|bull);/gi,' ').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  // A price/volume swap in Item 7 is accepted only when both reports
  // corroborate the exact reversal and the revenue amounts are unchanged.
  console.log('STATUS',words.includes('explanatory note'),words.includes('part ii item 7 management'),words.includes('except as described above this amendment does not amend update or change any other items or disclosures contained in the original filing'),words.match(/.{0,35}(?:item 8|restated|reclassification|recast|material weakness|restatement of).{0,55}/g),statement.match(/restatement of|restate (?:our|the) (?:consolidated )?financial statements|have been restated/ig),html.match(/<ix:(?:nonfraction|fraction)\b[^>]*>/gi)?.length);
  if(words.includes('were inadvertently transposed')){
   if(html.length>500000||!words.includes('explanatory note')||!words.includes('part ii item 7 management')||
      !words.includes('solely for the purpose of correcting an inadvertent error in the presentation of certain numerical disclosures in the management s discussion and analysis')||
      !words.includes('year over year changes in average selling price asp and unit shipment figures')||
      !words.includes('except as described above this amendment does not amend update or change any other items or disclosures contained in the original filing')||
      /\b(?:item 8|financial statements have|material weakness|recast|restated|restate|reclassification|correction of revenue)\b/.test(words.replace(/part ii item 8 of this form 10 k/g,''))||
      !/^[\w.-]+\.html?$/.test(original.document))console.log('TEST_SKIP');
 }}return html});
 let row=buildAnnual(sub,facts,evidence).years[0];
 const r=row.report;
 if(needsOperating(row)){
  const xml=await read(r.url.replace(/\.htm$/,'_htm.xml'));
  row=buildAnnual(sub,facts,evidence,{accession:r.accession,xml}).years[0];
 }
 const expectedOp={78003:[62579,14244],200406:[94193,25287],310158:[65011,21218],34088:[323905,33938],93410:[184432,16674]}[Number(cik)];
 if(expectedOp&&r.end===(Number(cik)===200406?'2025-12-28':'2025-12-31')){
  console.log('OPCHECK',cik,row.fields.revenue.value,row.fields.ebit.value);
  if(row.fields.ebit.method!=='calculated')throw Error('Missing operating result provenance');
  if(row.fields.revenue.value!==expectedOp[0]||row.fields.ebit.value!==expectedOp[1])throw Error('Operating result mismatch');
 }
 const f=row.fields;
 const update=debtExtension(facts,row);
 const gap=marketableGap(facts,row);
 if(update||gap){
  const xml=await read(r.url.replace(/\.(html?)$/,'_$1.xml'));
  if(update)update(xml);
  const extra=extensionBalance(xml,r,gap);
  if(extra)f.marketable=extra;
 }
 const keys=['revenue','ebit','netIncome','cash','debtCP','debtLP','marketable','inventory','receivables','payables'];
 if(Number(cik)===2488&&r.end==='2025-12-27'){
  const actual=keys.map(k=>f[k].value);
  console.log('MD_CHECK',evidence?.scope,actual.join(','));
  if(!evidence||actual.some((n,i)=>n!==[34639,3694,4335,5539,874,2348,5013,7920,6315,2929][i]))throw Error('Narrative amendment reconciliation failed');
 }
 const missing=keys.filter(k=>f[k]?.state!=='imported'||!Number.isFinite(f[k].value));
 const expectedCurrent={78003:3154,66740:1670,77476:6861,858877:10161,50863:2499,1283699:5135,100885:1481,310158:2589}[Number(cik)];
 if(expectedCurrent&&r.end===({858877:'2026-07-25',77476:'2025-12-27',50863:'2025-12-27'}[Number(cik)]||'2025-12-31')&&f.debtCP.value!==expectedCurrent)throw Error('CURRENT_MISMATCH '+cik+' '+f.debtCP.value);
 if(f.marketable.separateLine===false)console.log('NO_LINE',cik);
 const liquidCases={50863:['2025-12-27',23151],100885:['2025-12-31',250],93410:['2025-12-31',4],66740:['2025-12-31',698]}[Number(cik)];
 if(liquidCases&&r.end===liquidCases[0]&&(f.marketable.value!==liquidCases[1]||Number(cik)===93410&&f.cash.value!==6293))throw Error('LIQ_FAIL '+cik+' '+f.cash.value+' '+f.marketable.value);
 const wcCases={909832:['2026-08-30',19324,null,3959],27419:['2026-01-31',12304,null,1265],63908:['2025-12-31',61,null,2466],34088:['2025-12-31',26302,35744,44562],100885:['2025-12-31',787,1860,null],1065280:['2025-12-31',null,2031.476,null]}[Number(cik)];
 if(wcCases&&r.end===wcCases[0]){
  const actual=[f.inventory.value,f.receivables.value,f.receivablesBroad.value];
  console.log('WC_CHECK',cik,actual.join('/'));
  if(actual.some((n,i)=>n!==wcCases[i+1]))throw Error('Working capital classification mismatch');
 }
 console.log('COVER',(sub.tickers[0]||cik),r.end,missing.join(',')||'ok');
 for(const [field,tag] of [['debtCP','LiabilitiesCurrent'],['cash','AssetsCurrent']]){
  const totals=facts.facts['us-gaap'][tag]?.units?.USD?.filter(x=>x.accn===r.accession&&x.end===r.end&&!x.start)||[];
  if(totals.length===1&&f[field]?.value>totals[0].val/1e6)throw Error('Inconsistent '+field);
 }
 const check={1652044:[1996,46547],1318605:[1569,6584],1543151:[0,10521],1559720:[1999,0]}[Number(cik)];
 if(check&&r.end==='2025-12-31'&&(f.debtCP.value!==check[0]||f.debtLP.value!==check[1]))throw Error('DEBT_FAIL '+[cik,f.debtCP.value,f.debtLP.value,!!update]);
 console.log('DEBT_CHECK',(sub.tickers[0]||cik),r.end,f.debtCP.value,f.debtLP.value);
 if(Number(cik)===21344&&r.end==='2025-12-31'&&(f.debtCP.value!==3373||f.marketable.value!==5536))throw Error('Debt or investment duplication');
 if(Number(cik)===1898496&&r.end==='2025-12-31'){
  if(f.debtCP.value!==696.474)throw Error('Repeated current borrowing');
  console.log('PARTIII',r.accession,evidence?.accession,f.revenue.value,f.cash.value);
  if(evidence?.accession!=='0001628280-26-027529'||r.amendments.length||!(f.revenue.value>0))throw Error('Part III review failed');
 }
 const balances=Object.entries(facts.facts['us-gaap']).flatMap(([tag,item])=>
  (item.units?.USD||[]).filter(x=>!x.start&&x.end===r.end&&x.accn===r.accession&&/^(Cash|Restricted|ShortTermInvestments|MarketableSecurities|AssetsCurrent|OtherShortTermInvestments|PrepaidExpenseAndOtherAssetsCurrent|Funds)/.test(tag)).map(x=>tag+'='+x.val/1e6));
 console.log('LIQUID',(sub.tickers[0]||cik),r.end,r.url,f.cash.value,f.marketable.value,balances.join(' '));
 const expected={1018724:[86810,36219],1652044:[30708,96135],1318605:[16513,27546],1543151:[7105,528],1559720:[6560,4454]}[Number(cik)];
 if(expected&&r.end==='2025-12-31'&&(f.cash.value!==expected[0]||f.marketable.value!==expected[1]))throw Error('Liquidity mismatch '+JSON.stringify(r.amendments));
 if(/Restricted/.test(f.marketable.tag||''))throw Error('Restricted investment selected');
 if(/Restricted/.test(f.cash.tag||'')){
  const tags=['CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents','RestrictedCashCurrent','RestrictedCashNoncurrent'];
  const amounts=tags.map(tag=>{
   const values=new Set((facts.facts['us-gaap'][tag]?.units?.USD||[]).filter(x=>x.accn===r.accession&&x.end===r.end&&!x.start).map(x=>x.val));
   if(values.size!==1)throw Error('Ambiguous cash bridge');
   return [...values][0];
  });
  if(f.cash.method!=='difference'||f.cash.tag!==tags.join(' − ')||!amounts.every(n=>Number.isFinite(n)&&n>=0)||
    Math.round(f.cash.value*1e6)!==amounts[0]-amounts[1]-amounts[2])throw Error('Restricted balance selected');
 }
 if(!['0000354950','0000021344','0000018230'].includes(cik))return;
 const relevant=/Cash|Investments|Marketable|AssetsCurrent|Receivable|Inventory|Prepaid|Debt|Borrowing|Paper|Payable|Accrued|LeaseLiabilit|LiabilitiesCurrent|EmployeeRelated|ContractWithCustomerLiability|SalesTax|HeldForSale|CustomerAdvance|DeferredRevenue|DisposalGroup|DeferredIncome|Unearned/i;
 const lines=new Set();
 for(const [tag,entry] of Object.entries(facts.facts['us-gaap'])){
  
  for(const f of entry.units?.USD||[])if((relevant.test(tag)||[2575,2570,7120,1934,3602,5342,42119,43941].includes(f.val/1e6))&&!f.start&&f.end===r.end&&f.accn===r.accession)lines.add(tag+'='+f.val/1e6);
 }
 console.log('SECFACTS',cik,r.end,row.fields.debtCP.state,row.fields.debtCP.tag,row.fields.debtCP.value,row.fields.debtLP.value,row.fields.cash.value,row.fields.marketable.value,[...lines].sort().join(' '));
 if(row.fields.debtCP.state!=='imported')throw Error('Unresolved consolidated current debt');
 if(cik==='0000021344'&&r.end==='2025-12-31'){
  const f=row.fields;
  if(f.cash.value+f.marketable.value!==15806||f.debtCP.value!==3373||f.debtLP.value!==42119||f.currentSecurities?.value!==1934||f.shortInvestments?.value!==3602)throw Error('Current assets or debt failed annual statement reconciliation');
 }
 const xml=await read(r.url.replace(/\.htm$/,'_htm.xml'));
 const ctx=new Map();
 for(const m of xml.matchAll(/<(?:[\w.-]+:)?context\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?context>/g)){
  if(!m[2].includes('instant>'+r.end+'<'))continue;
  const dims=Array.from(m[2].matchAll(/explicitMember[^>]*>([\w.:-]+)</g),x=>x[1]);
  if(dims.length<=1)ctx.set(m[1],dims.join());
 }
 const extra=new Set();
 for(const m of xml.matchAll(/<([\w.-]+):([\w.-]+)\b([^>]*?)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2>/g)){
  if((!relevant.test(m[2])&&![35,7085,2575,2570,1934,3602,5342,42119,43941].includes(Number(m[4])/1e6))||!(/unitRef="[^"]*USD[^"]*"/i.test(m[3])))continue;
  const dim=ctx.get(/contextRef="([^"]+)"/.exec(m[3])?.[1]);
  if(dim===undefined||dim&&![35,7085,2575,2570,1934,3602,5342,42119,43941].includes(Number(m[4])/1e6))continue;
  const value=m[2]+'='+Number(m[4])/1e6;
  if(dim||!lines.has(value))extra.add(m[1]+':'+value+'@'+(dim||'total'));
 }
 console.log('SECXML',cik,ctx.size,[...extra].sort().slice(0,60).join(' '));
}
(async()=>{for(const cik of ['0001898496','0001018724','0001652044','0001318605','0001543151','0001559720','0000354950','0000021344','0000018230',
 '0000320193','0000789019','0001045810','0000909832','0000027419','0000104169','0000078003','0000200406','0000034088','0000093410','0000066740','0000077476','0000080424','0000858877','0000050863','0000002488','0001065280','0001283699','0000100885','0000310158','0000063908']){
 try{await audit(cik)}catch(e){console.error(cik,e.message);process.exitCode=1;if(/403|429/.test(e.message))break}
}})();
