'use strict';
const assert=require('node:assert/strict'),{verifyStatements,verifyCommercialWC}=require('../lib/scanner-fcf-source.cjs');
const start='2025-01-01',end='2025-12-31',accession='0000000123-26-000001',filed='2026-02-01',url='https://www.sec.gov/Archives/edgar/data/123/000000012326000001/test.htm',report={cik:'123',start,end,accession,filed,url,amendments:[]};
const entries={DepreciationDepletionAndAmortization:200,NetCashProvidedByUsedInOperatingActivities:900,OperatingIncomeLoss:1000,NetIncomeLoss:700,InterestIncomeNonoperating:100,InterestExpense:50};
const facts={cik:'123',facts:{'us-gaap':Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,{units:{USD:[{start,end,accn:accession,filed,form:'10-K',val:v*1e6}]}}]))}};
const row=(k,l=k)=>'<tr><td>'+l+'</td><td><ix:nonfraction name="us-gaap:'+k+'" contextref="c" unitref="u" scale="6">'+entries[k]+'</ix:nonfraction></td></tr>';
const ctx='<xbrli:context id="c"><xbrli:entity><xbrli:identifier>123</xbrli:identifier></xbrli:entity><xbrli:period><xbrli:startDate>'+start+'</xbrli:startDate><xbrli:endDate>'+end+'</xbrli:endDate></xbrli:period></xbrli:context><xbrli:unit id="u"><xbrli:measure>iso4217:USD</xbrli:measure></xbrli:unit>';
const cfo='<table>'+row('DepreciationDepletionAndAmortization','Depreciation and amortization')+row('NetCashProvidedByUsedInOperatingActivities','Net cash from operating activities')+'</table>',pnl='<table>'+row('OperatingIncomeLoss')+row('InterestIncomeNonoperating')+row('InterestExpense')+row('NetIncomeLoss')+'</table>';
const out=verifyStatements(ctx+cfo+pnl,report,facts);
assert.equal(out.da.value,200);assert.equal(out.da.statement,'cash-flow-operating');assert.equal(out.interestNet.value,50);assert.equal(out.interestNet.statement,'income-statement');
assert.equal(verifyStatements(ctx+pnl,report,facts).da,undefined);
assert.equal(verifyStatements(ctx+cfo,report,facts).interestNet,undefined);
assert.equal(verifyStatements(ctx+cfo.replace('>200<','>201<'),report,facts).da,undefined);
assert.equal(verifyStatements(ctx.replace('iso4217:USD','iso4217:EUR')+cfo+pnl,report,facts).da,undefined);
assert.deepEqual(verifyStatements(ctx+cfo+pnl,{...report,amendments:['amendment']},facts),{});
console.log('Ubicación de D&A e intereses OK');


 // Costco's split is usable only with the annual P&L and a reconciled subtotal.
 {
  const costReport={...report,cik:'909832'},costFacts=structuredClone(facts);
  costFacts.cik='909832';
  const costCtx=ctx.replace('>123<','>909832<');
  const costPnl='<table>'+row('OperatingIncomeLoss')+row('InterestExpense','Interest expense')+
   '<tr><td>Interest income and other, net</td><td><ix:nonfraction name="cost:InterestAndOther" contextref="c" unitref="u" scale="6">125</ix:nonfraction></td></tr>'+row('NetIncomeLoss')+'</table>';
  const tr=(...cells)=>'<tr>'+cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
  const note='<table>'+tr('','2025','2024','2023')+tr('Interest income','100','90','80')+tr('Foreign-currency transaction gains, net','20','10','5')+tr('Other, net','5','5','5')+tr('Interest income and other, net','125','105','90')+'</table>';
  const got=verifyStatements(costCtx+note+costPnl,costReport,costFacts);
  assert.equal(got.interestNet.value,50);
  // Historic filings can report both net income attributable and consolidated net income.
  costFacts.facts['us-gaap'].ProfitLoss=structuredClone(costFacts.facts['us-gaap'].NetIncomeLoss);
  costFacts.facts['us-gaap'].ProfitLoss.units.USD[0].val=710e6;
  const twoNet=costPnl.replace('</table>','<tr><td>Net income including noncontrolling interests</td><td><ix:nonfraction name="us-gaap:ProfitLoss" contextref="c" unitref="u" scale="6">710</ix:nonfraction></td></tr></table>');
  assert.equal(verifyStatements(costCtx+note+twoNet,costReport,costFacts).interestNet.value,50);assert.equal(got.interestNet.statement,'income-statement');
  assert.equal(verifyStatements(costCtx+note.replace('>125<','>126<')+costPnl,costReport,costFacts).interestNet,undefined);
  assert.equal(verifyStatements(costCtx+note,costReport,costFacts).interestNet,undefined);
  assert.equal(verifyStatements(ctx+note+pnl,report,facts).interestNet.value,50);
 }
 console.log('Costco: interest breakdown ties to P&L and excludes currency gains');

// Older Meta annual notes report net interest rather than separate gross amounts.
{
 const mReport={...report,cik:'1326801'},mFacts=structuredClone(facts);mFacts.cik='1326801';
 const mCtx=ctx.replace('>123<','>1326801<');
 const mPnl='<table>'+row('OperatingIncomeLoss')+'<tr><td>Interest and other income, net</td><td><ix:nonfraction name="meta:InterestAndOther" contextref="c" unitref="u" scale="6">531</ix:nonfraction></td></tr>'+row('NetIncomeLoss')+'</table>';
 const tr=(...cells)=>'<tr>'+cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
 const note='<table>'+tr('','2025','2024','2023')+tr('Interest income, net','461','672','904')+tr('Foreign currency exchange losses, net','(140)','(129)','(105)')+tr('Other income (expense), net','210','(34)','27')+tr('Interest and other income, net','531','509','826')+'</table>';
 assert.equal(verifyStatements(mCtx+note+mPnl,mReport,mFacts).interestNet.value,461);
 assert.equal(verifyStatements(mCtx+note.replace('>531<','>532<')+mPnl,mReport,mFacts).interestNet,undefined);
 assert.equal(verifyStatements(mCtx+note,mReport,mFacts).interestNet,undefined);
}
console.log('Meta historical net interest: exclusive note, P&L tie and conflict rejection OK');

// Amazon's comparative disclosures: validated issuer-specific, no aggregated AR, AP investment excluded.
const amznEnd='2025-12-31',amznPrior='2024-12-31',amznAcc='0001018724-26-000004',amznReport={cik:'1018724',form:'10-K',end:amznEnd,filed:'2026-02-06',accession:amznAcc,url:'https://www.sec.gov/Archives/edgar/data/1018724/000101872426000004/amzn-20251231.htm',amendments:[]};
const inst=(a,b)=>({units:{USD:[{end:amznPrior,accn:amznAcc,form:'10-K',val:a*1e6},{end:amznEnd,accn:amznAcc,form:'10-K',val:b*1e6}]}});
const amznFacts={cik:1018724,facts:{'us-gaap':{InventoryNet:inst(34214,38325),AccountsPayableCurrent:inst(94363,121909),AccountsAndOtherReceivablesNetCurrent:inst(55451,67729)}}};
const noteAR='<p>As of December&nbsp;31, 2024 and 2025, customer receivables, net, were $<span>34.3</span> billion and $<span>40.4</span> billion, vendor receivables, net, were $11.6 billion and $15.9 billion.</p>';
const noteAP='<div>Property and equipment acquired but not yet paid are included within &ldquo;Accounts payable&rdquo; and were $16.8 billion and $27.0 billion as of December 31, 2024 and 2025.</div>';
const balances=verifyCommercialWC(noteAR+noteAP,amznReport,amznFacts);
assert.equal(balances.length,2);assert.equal(balances[0].fields.receivables.value,34300);assert.equal(balances[0].fields.payables.value,77563);assert.equal(balances[1].fields.receivables.value,40400);assert.equal(balances[1].fields.payables.value,94909);assert.equal(balances[0].report.comparative,true);assert.equal(balances[0].fields.payables.source,amznReport.url);
const partial=verifyCommercialWC(noteAR,amznReport,amznFacts);assert.equal(partial.length,2);assert.equal(partial[0].fields.receivables.value,34300);assert.equal(partial[0].fields.payables.state,'review');assert.equal(partial[1].fields.receivables.value,40400);assert.equal(partial[1].fields.payables.value,null);assert.deepEqual(verifyCommercialWC(noteAR+noteAP+noteAP.replace('27.0','28.0'),amznReport,amznFacts),[]);
assert.deepEqual(verifyCommercialWC(noteAR+noteAP,{...amznReport,amendments:['x']},amznFacts),[]);assert.deepEqual(verifyCommercialWC(noteAR+noteAP,{...amznReport,cik:'123'},amznFacts),[]);
console.log('WC comercial Amazon: notas, saldo, comparativo y rechazo de discrepancias OK');

// Separate investing subtotal and PPE line proof; absent proof stays pending.
const {verifyStatements:verifyCapex}=require('../lib/scanner-fcf-source.cjs');
entries.PaymentsToAcquirePropertyPlantAndEquipment=300;entries.NetCashProvidedByUsedInInvestingActivities=450;
for(const k of ['PaymentsToAcquirePropertyPlantAndEquipment','NetCashProvidedByUsedInInvestingActivities']) facts.facts['us-gaap'][k]={units:{USD:[{start,end,accn:accession,filed,form:'10-K',val:entries[k]*1e6}]}};
const investment=cfo.replace('</table>',row('PaymentsToAcquirePropertyPlantAndEquipment','Purchases of property and equipment')+row('NetCashProvidedByUsedInInvestingActivities','Net cash from investing activities')+'</table>');
assert.equal(verifyCapex(ctx+investment,report,facts).capexTotal.value,300);
assert.equal(verifyCapex(ctx+investment.replace('Purchases of property and equipment','Additions to property and equipment'),report,facts).capexTotal.value,300);
assert.equal(verifyCapex(ctx+investment.replace('Purchases of property and equipment','Additions to investments'),report,facts).capexTotal,undefined);
assert.equal(verifyCapex(ctx+cfo,report,facts).capexTotal,undefined);
const otherIncomeFacts={...facts,facts:{'us-gaap':{...facts.facts['us-gaap'],InvestmentIncomeInterest:facts.facts['us-gaap'].InterestIncomeNonoperating}}};
delete otherIncomeFacts.facts['us-gaap'].InterestIncomeNonoperating;
assert.equal(verifyCapex(ctx+pnl.replace('us-gaap:InterestIncomeNonoperating','us-gaap:InvestmentIncomeInterest'),report,otherIncomeFacts).interestNet.value,50);
console.log('CAPEX investing proof and InvestmentIncomeInterest verified');

const nonopFacts={...otherIncomeFacts,facts:{'us-gaap':{...otherIncomeFacts.facts['us-gaap'],InterestExpenseNonoperating:otherIncomeFacts.facts['us-gaap'].InterestExpense}}};delete nonopFacts.facts['us-gaap'].InterestExpense;
const secPnl=pnl.replace('us-gaap:InterestIncomeNonoperating','us-gaap:InvestmentIncomeInterest').replace('us-gaap:InterestExpense"','us-gaap:InterestExpenseNonoperating"');
assert.equal(verifyCapex(ctx+secPnl,report,nonopFacts).interestNet.value,50);

const {verifyReportedSplit}=require('../lib/scanner-fcf-source.cjs');
const splitTotal={state:'imported',value:35.729,start,statement:'cash-flow-investing',source:url};
const split='<p>Capital expenditures (in thousands):</p><table><tr><td>Year Ended December 31</td></tr><tr><td></td><td>2025</td><td>2024</td></tr><tr><td>Sustaining capital</td><td>$</td><td>8,522</td><td>8,287</td></tr><tr><td>Growth</td><td>27,207</td><td>18,031</td></tr><tr><td>Total capital expenditures and acquisitions</td><td>35,729</td><td>51,835</td></tr></table>';
const proven=verifyReportedSplit(split,report,splitTotal);assert.equal(proven.capexMaintenance.value,8.522);assert.equal(proven.capexGrowth.value,27.207);
assert.equal(verifyReportedSplit(split,report,{...splitTotal,value:40}).capexSplitReview.state,'review');
assert.deepEqual(verifyReportedSplit(split.replace('Year Ended','Forecast Year Ended'),report,splitTotal),{});
assert.deepEqual(verifyReportedSplit(split,report,{...splitTotal,statement:'unknown'}),{});
console.log('Reported CAPEX: actual, reconciliation, conflict and forecasts OK');

const {selectDeferredRevenue}=require('../lib/sec-facts.cjs');
const methodology=require('../assets/fcf-rule.js');
const balance=(val)=>({units:{USD:[{end,accn:accession,filed,form:'10-K',val:val*1e6}]}});
const deferred=entries=>({cik:'123',facts:{'us-gaap':entries}});
assert.equal(selectDeferredRevenue(deferred({DeferredRevenueCurrent:balance(30),ContractWithCustomerLiabilityCurrent:balance(30)}),report).value,30);
assert.equal(selectDeferredRevenue(deferred({UnearnedRevenueCurrent:balance(20)}),report).value,20);
assert.equal(selectDeferredRevenue(deferred({DeferredRevenueCurrent:balance(30),ContractWithCustomerLiabilityCurrent:balance(40)}),report).state,'review');
assert.equal(selectDeferredRevenue(deferred({DeferredRevenueNoncurrent:balance(40)}),report).state,'not_reported');
assert.equal(selectDeferredRevenue(deferred({}),report).state,'not_reported');
assert.equal(selectDeferredRevenue(deferred({DeferredRevenueCurrent:balance(-30)}),report).state,'review');
assert.equal(selectDeferredRevenue({facts:{custom:{DeferredRevenueCurrent:balance(30)}}},report).state,'review');
const wcBase={inventory:100,receivables:60,payables:40};
assert.equal(methodology.wc(wcBase),120);
assert.equal(methodology.wc({...wcBase,deferredRevenue:30,deferredRevenueState:'imported'}),90);
assert.equal(methodology.wc({...wcBase,deferredRevenueState:'review'}),null);
assert.equal(methodology.wc({...wcBase,deferredRevenueState:'imported'}),null);
assert.equal(methodology.wc({...wcBase,deferredRevenueState:'not_reported'}),120);
assert.equal(methodology.wc({...wcBase,deferredRevenue:-1}),null);
assert.equal(methodology.netIncome({ebit:100,da:20,interest:-10,tax:15}),75);
assert.equal(methodology.netIncome({ebit:100,da:20,interest:10,tax:15}),95);
assert.equal(methodology.netIncome({ebit:100,da:20,interest:null,tax:15}),null);
assert.equal(methodology.conversion(75,75),100);
assert.equal(methodology.conversion(75,0),null);
assert.equal(methodology.conversion(-20,100),-20);
console.log('Deferred revenue aliases, net income and FCF conversion OK');

const {verifyDeferredRevenue}=require('../lib/scanner-fcf-source.cjs');
const instantCtx=ctx.replace('<xbrli:startDate>'+start+'</xbrli:startDate><xbrli:endDate>'+end+'</xbrli:endDate>','<xbrli:instant>'+end+'</xbrli:instant>');
const balanceFacts=deferred({LiabilitiesCurrent:balance(100),AssetsCurrent:balance(300)});
const line=(tag,label,val)=>'<tr><td>'+label+'</td><td><ix:nonfraction name="'+tag+'" contextref="c" unitref="u" scale="6">'+val+'</ix:nonfraction></td></tr>';
const sheet=part=>instantCtx+'<table>'+line('us-gaap:AssetsCurrent','Total current assets',300)+'<tr><td>Current liabilities:</td></tr>'+part+line('us-gaap:LiabilitiesCurrent','Total current liabilities',100)+'</table>';
assert.equal(verifyDeferredRevenue(sheet(line('us-gaap:AccountsPayableCurrent','Accounts payable',100)),report,balanceFacts).balanceVerified,true);
assert.equal(verifyDeferredRevenue(sheet(line('custom:DeferredRevenueCurrent','Unearned revenue',20)),report,balanceFacts).value,20);
assert.equal(verifyDeferredRevenue(sheet(line('custom:DeferredAndOther','Deferred revenue and other liabilities',20)),report,balanceFacts).state,'review');
assert.equal(verifyDeferredRevenue('',report,balanceFacts).balanceVerified,undefined);
const result=methodology.calculate({ebit:100,da:20,total:30,interest:-5,tax:10,withWC:true,current:{...wcBase,deferredRevenue:30},previous:{...wcBase,deferredRevenue:10}});
assert.equal(result.delta,-20);assert.equal(result.value,105);assert.equal(result.netIncome,85);assert.equal(result.conversion,105/85*100);
assert.equal(methodology.calculate({ebit:100,da:20,total:30,interest:-5,tax:10,withWC:false,current:{...wcBase,deferredRevenueState:'review'}}).value,85);
assert.equal(methodology.wcPolicy({cik:'909832'}),true);assert.equal(methodology.wcPolicy({cik:'789019'}),false);
console.log('Deferred revenue balance proof and combined FCF methodology OK');

;(async()=>{
 const {createAccountService}=require('../lib/sec-calculator-extra.cjs');
 const sub={cik:'123',name:'Example Company',filings:{recent:{form:['10-K'],accessionNumber:[accession],reportDate:[end],filingDate:[filed],primaryDocument:['test.htm']}}};
 const input={action:'import',calculator:'beneficio-neto',cik:'123',accession};
 const client={submissions:async()=>sub,facts:async()=>facts,statement:async()=>ctx+cfo+pnl};
 let result=await createAccountService(client)(input);
 assert.equal(result.fields.da.value,200);assert.equal(result.fields.interestNet.value,50);
 assert.equal(result.fields.da.statement,'cash-flow-operating');assert.equal(result.fields.interestNet.statement,'income-statement');
 assert.equal(result.fields.nonoperating,undefined);assert.equal(result.fields.discontinued,undefined);
 result=await createAccountService({...client,statement:async()=>ctx+pnl})(input);assert.equal(result.fields.da.state,'review');assert.equal(result.fields.interestNet.value,50);
 result=await createAccountService({...client,statement:async()=>{throw Error('daily_limit')}})(input);assert.equal(result.fields.da.state,'review');assert.equal(result.fields.interestNet.state,'review');
 console.log('Beneficio neto SEC: procedencia, intereses estrictos y ausencia verificada OK');
})().catch(e=>{console.error(e);process.exitCode=1});

assert.equal(verifyDeferredRevenue(sheet(line('custom:DeferredMembershipFees','Deferred membership fees',30)),report,balanceFacts).value,30);
assert.equal(verifyDeferredRevenue(sheet(line('custom:DeferredSubscriptionRevenue','Deferred subscription revenue',20)),report,balanceFacts).value,20);
assert.equal(verifyDeferredRevenue(sheet(line('custom:DeferredMembershipFeesAndOther','Deferred membership fees and other liabilities',30)),report,balanceFacts).state,'review');
console.log('Membership and subscription deferred revenue aliases verified');

 // Shared scanner template: exact same results as manual inputs, five annual periods and opening balance.
{
 const m=methodology, make=(y,cik='123')=>{
  const accession='0000000123-'+String(y).slice(2)+'-000001',end=y+'-12-31',url='https://www.sec.gov/Archives/edgar/data/'+cik+'/'+accession.replace(/-/g,'')+'/test.htm';
  const report={cik,accession,end,url,form:'10-K'};
  const inputs={ebit:100,da:20,capexTotal:30,interestNet:5,tax:10,revenue:200,cost:100,inventory:40+y-2020,receivables:30,payables:20,deferredRevenue:10};
  const fields=Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,{state:'imported',value:v,original:v,unit:'USD',scale:'millones',source:url,tag:k,accession,end,start:['inventory','receivables','payables','deferredRevenue'].includes(k)?null:y+'-01-01'}]));
  fields.da.statement='cash-flow-operating';fields.interestNet.statement='income-statement';return {end,report,fields};
 };
 const p={company:{cik:'123',sic:'3571'},currency:'USD',scale:'millones',years:[2025,2024,2023,2022,2021].map(y=>make(y)),wcOpening:make(2020)};
 const template=m.profileTemplate(p);
 assert.equal(template.withWC,true);assert.equal(template.rows.length,5);assert.equal(template.rows[0].result.value,94);assert.equal(template.rows[0].result.delta,1);assert.equal(template.rows[4].result.delta,1);assert.equal(template.cumulative,94/95*100);
 for(const r of template.rows){assert.deepEqual(r.result,m.calculate(r.input));assert.equal(r.workingCapital.delta,r.result.delta);assert.equal(r.workingCapital.wc,r.result.currentWC);}
 const copy=()=>JSON.parse(JSON.stringify(p));
 let x=copy();x.years[0].fields.deferredRevenue={state:'review'};assert.equal(m.profileTemplate(x).rows[0].result.value,null);
 x=copy();let r=x.years[0];r.fields.deferredRevenue={state:'not_reported',balanceVerified:true,source:r.report.url,accession:r.report.accession,end:r.end};assert.equal(m.profileTemplate(x).rows[0].result.delta,11);
 x=copy();r=x.years[0];r.fields.capexMaintenance={...r.fields.capexTotal,value:12,original:12};r.fields.capexGrowth={...r.fields.capexTotal,value:18,original:18};assert.equal(m.profileTemplate(x).rows[0].result.capex.selected,12);assert.equal(m.profileTemplate(x).rows[0].result.value,102);
 delete r.fields.capexGrowth;assert.equal(m.profileTemplate(x).rows[0].result.value,null);
 x=copy();x.years[1].end='2024-11-30';assert.equal(m.profileTemplate(x).rows[0].result.delta,null);assert.equal(m.profileTemplate(x).cumulative,null);
 x=copy();x.wcOpening=make(2020,'999');assert.equal(m.profileTemplate(x).rows[4].result.delta,null);assert.equal(m.profileTemplate(x).cumulative,null);
 x=copy();x.company.sic='7370';assert.equal(m.profileTemplate(x).rows[0].result.value,95);assert.equal(m.profileTemplate(x).rows[0].result.delta,null);assert.equal(m.profileTemplate(x).withWC,false);
 x=copy();x.company.sic='9999';assert.equal(m.profileTemplate(x).rows[0].result.value,null);assert.equal(m.profileTemplate(x,false).rows[0].result.value,95);
 x=copy();x.years[0].fields.da.statement='income-statement';assert.equal(m.profileTemplate(x).rows[0].result.value,null);
 console.log('Standardized scanner template parity, signs, fiscal continuity, split CAPEX and missing data OK');
}
