const assert=require('node:assert/strict');
const {extractExtra,extractWCHistory,createAccountService,CALCULATORS}=require('../lib/sec-calculator-extra.cjs');
const acc='0000320193-25-000079',first='0000320193-23-000106';
const sub={cik:320193,name:'Apple Inc.',filings:{recent:{form:['10-K','10-K'],accessionNumber:[acc,first],reportDate:['2025-09-27','2023-09-30'],filingDate:['2025-10-31','2023-11-03'],primaryDocument:['aapl-20250927.htm','aapl-20230930.htm']}}};
const facts={cik:320193,entityName:'Apple Inc.',facts:{'us-gaap':{}}};
function add(tag,v,kind='instant',old=false){const row={end:old?'2023-09-30':'2025-09-27',val:v*1e6,accn:old?first:acc,form:'10-K'};if(kind==='duration')row.start=old?'2022-09-25':'2024-09-29';const o=facts.facts['us-gaap'];(o[tag]||=( {units:{USD:[]}} )).units.USD.push(row);}
add('CashAndCashEquivalentsAtCarryingValue',35934);add('MarketableSecuritiesCurrent',18763);add('OperatingLeaseLiabilityCurrent',1579);add('OperatingLeaseLiabilityNoncurrent',10911);add('LongTermDebtCurrent',12000);add('InventoryNet',5718);add('AccountsReceivableNetCurrent',39777);add('AccountsPayableCurrent',69860);add('RevenueFromContractWithCustomerExcludingAssessedTax',416161,'duration');add('RevenueFromContractWithCustomerExcludingAssessedTax',383285,'duration',true);add('OperatingIncomeLoss',133050,'duration');add('IncomeTaxExpenseBenefit',20000,'duration');add('NetIncomeLoss',90000,'duration');
const get=(mode)=>extractExtra(mode,sub,facts,acc,first);
let n=0;function eq(a,b){assert.equal(a,b);n++;}
const pos=get('posicion-financiera').fields;eq(pos.cash.value,35934);eq(pos.securities.value,18763);eq(pos.short.value,null);eq(pos.long.value,null);eq(Object.keys(pos).sort().join(','),'cash,long,securities,short');eq(Object.hasOwn(pos,'opShort'),false);eq(Object.hasOwn(pos,'opLong'),false);
add('CostOfRevenue',220960,'duration');add('CostOfRevenue',214137,'duration',true);
const wc=get('working-capital').fields;eq(wc.inventory.value+wc.receivables.value-wc.payables.value,-24365);eq(wc.sales.value,416161);
const historical=extractWCHistory(sub,facts,acc);eq(historical.length,2);eq(historical[0].report.accession,acc);eq(historical[0].cost.value,220960);eq(historical[1].report.accession,first);eq(historical[1].fields.sales.value,383285);eq(historical[1].fields.inventory.value,null);eq(historical[1].cost.value,214137);
const net=get('beneficio-neto').fields;eq(net.ebit.value,133050);eq(net.reported.value,null);eq(net.da.value,null);eq(net.interestNet.value,null);eq(Object.hasOwn(net,'discontinued'),false);eq(Object.hasOwn(net,'nonoperating'),false);
add('NetIncomeLossAttributableToNoncontrollingInterest',0,'duration');eq(get('beneficio-neto').fields.reported.value,90000);delete facts.facts['us-gaap'].NetIncomeLossAttributableToNoncontrollingInterest;add('NetIncomeLossAttributableToNoncontrollingInterest',1000,'duration');eq(get('beneficio-neto').fields.reported.value,null);delete facts.facts['us-gaap'].NetIncomeLossAttributableToNoncontrollingInterest;
add('ProfitLoss',91000,'duration');add('IncomeLossFromDiscontinuedOperationsNetOfTax',0,'duration');eq(get('beneficio-neto').fields.reported.value,91000);eq(get('beneficio-neto').fields.interestNet.value,null);eq(get('beneficio-neto').fields.da.value,null);
// Reviewed Meta filing only: no generic parent-only fallback, no changed-value override.
const metaAcc='0001628280-26-003942',metaSub={cik:1326801,name:'Meta Platforms',filings:{recent:{form:['10-K'],accessionNumber:[metaAcc],reportDate:['2025-12-31'],filingDate:['2026-01-29'],primaryDocument:['meta-20251231.htm']}}};
const metaFacts={cik:1326801,facts:{'us-gaap':{NetIncomeLoss:{units:{USD:[{start:'2025-01-01',end:'2025-12-31',val:60458e6,accn:metaAcc,form:'10-K',filed:'2026-01-29'}]}}}}};
const metaNet=()=>extractExtra('beneficio-neto',metaSub,metaFacts,metaAcc).fields.reported;
eq(metaNet().value,60458);eq(metaNet().tag,'NetIncomeLoss');metaFacts.facts['us-gaap'].NetIncomeLoss.units.USD[0].val=60457e6;eq(metaNet().value,null);metaFacts.facts['us-gaap'].NetIncomeLoss.units.USD[0].val=60458e6;
metaFacts.facts['us-gaap'].NetIncomeLossAttributableToNoncontrollingInterest={units:{USD:[{...metaFacts.facts['us-gaap'].NetIncomeLoss.units.USD[0],val:5e6}]}};
eq(metaNet().value,null);
const g=get('cagr');eq(g.fields.initial.value,383285);eq(g.fields.final.value,416161);eq(g.fields.initial.accession,first);eq(g.fields.final.accession,acc);eq(g.metric,'Ingresos');assert.throws(()=>extractExtra('cagr',sub,facts,first,acc));n++;assert.throws(()=>extractExtra('cagr',sub,facts,acc,acc));n++;
add('InventoryNet',99);eq(get('working-capital').fields.inventory.value,null);eq(CALCULATORS.length,6);
const amended=structuredClone(sub);const r=amended.filings.recent;r.form.push('10-K/A');r.accessionNumber.push('0000320193-25-000080');r.reportDate.push('2025-09-27');r.filingDate.push('2025-11-10');r.primaryDocument.push('amended.htm');eq(extractExtra('working-capital',amended,facts,acc).fields.sales.value,null);
(async()=>{let calls=0;const service=createAccountService({submissions:async()=>{calls++;return sub},facts:async()=>facts});
 eq((await service({action:'import',calculator:'cagr',cik:'320193',accession:acc,startAccession:first})).fields.initial.value,383285);
 await assert.rejects(service({action:'import',calculator:'cagr',cik:'320193',accession:acc}));n++;eq(calls,1);
 await assert.rejects(service({action:'import',calculator:'working-capital',cik:'320193',accession:acc,startAccession:first}));n++;eq(calls,1);
 console.log('SEC EXTRA '+n+' verificaciones superadas (fixtures sintéticos)');
})().catch(e=>{console.error(e);process.exitCode=1});
