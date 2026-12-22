'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {buildAnnual}=require('../lib/scanner-annual.cjs');
const CIK='123',ACC='0000000123-26-000001',end='2025-12-31',filed='2026-02-01',start='2025-01-01';
const sub={cik:CIK,sic:'3571',name:'Example',tickers:['TEST'],filings:{recent:{form:['10-K'],accessionNumber:[ACC],reportDate:[end],filingDate:[filed],primaryDocument:['test.htm']}}};
const fact=(n,extra={})=>({start,end,filed,accn:ACC,form:'10-K',val:n*1e6,...extra});
const rows=(...a)=>({units:{USD:a}});
const facts={cik:CIK,facts:{'us-gaap':{Revenues:rows(fact(100)),SalesRevenueNet:rows(fact(95)),OperatingIncomeLoss:rows(null,fact(20)),NetIncomeLoss:rows(fact(10)),NetIncomeLossAvailableToCommonStockholdersDiluted:rows(fact(10)),CostOfRevenue:rows(fact(60)),InventoryNet:rows(fact(10,{start:undefined})),AccountsReceivableNetCurrent:rows(fact(15,{start:undefined})),AccountsPayableCurrent:rows(fact(30,{start:undefined})),SellingGeneralAndAdministrativeExpense:rows(fact(20)),LongTermDebtCurrent:rows(fact(7,{start:undefined})),OperatingLeaseLiabilityCurrent:rows(fact(8,{start:undefined}))},custom:{resultado:{label:'Resultado de explotación',units:{USD:[fact(999)]}}}}};
const expected=buildAnnual(sub,facts);assert.equal(expected.eligibility,'eligible');assert.equal(expected.years[0].fields.revenue.value,100);assert.equal(expected.years[0].fields.ebit.value,20);assert.equal(expected.years[0].fields.inventory.value,10);assert.equal(expected.years[0].fields.receivables.value,15);assert.equal(expected.years[0].fields.payables.value,30);assert.equal(expected.years[0].fields.debtCP.value,null);assert.ok(expected.years[0].fields.debtCP.hints.some(x=>x.tag==='LongTermDebtCurrent'));assert.ok(!expected.years[0].fields.debtCP.hints.some(x=>x.tag==='OperatingLeaseLiabilityCurrent'));
// Five visible annual reports plus the exact prior-year comparative balance.
{
 const history=structuredClone(sub),data=structuredClone(facts);
 const years=[2025,2024,2023,2022,2021];
 const recent=history.filings.recent;
 for(const key of Object.keys(recent))recent[key]=[];
 const gaap=data.facts['us-gaap'];
 for(const key of Object.keys(gaap))gaap[key]=rows();
 for(const y of years){
  const acc='0000000123-'+String(y+1).slice(2)+'-000001',close=y+'-12-31',file=(y+1)+'-02-01';
  for(const [key,val] of Object.entries({form:'10-K',accessionNumber:acc,reportDate:close,filingDate:file,primaryDocument:'test.htm'}))recent[key].push(val);
  for(const [key,n] of Object.entries({Revenues:100,OperatingIncomeLoss:20,NetIncomeLoss:10,NetIncomeLossAvailableToCommonStockholdersDiluted:10}))gaap[key].units.USD.push(fact(n,{accn:acc,start:y+'-01-01',end:close,filed:file}));
  for(const [key,n] of Object.entries({InventoryNet:10,AccountsReceivableNetCurrent:15,AccountsPayableCurrent:30}))for(const z of [y,y-1])gaap[key].units.USD.push(fact(n,{accn:acc,start:undefined,end:z+'-12-31',filed:file}));
 }
 gaap.ContractWithCustomerLiabilityCurrent=rows(fact(2,{accn:'0000000123-22-000001',start:undefined,end:'2020-12-31',filed:'2022-02-01'}));
 const p=buildAnnual(history,data);
 assert.equal(p.years.length,5);assert.equal(p.years[4].end,'2021-12-31');
 assert.equal(p.wcOpening.end,'2020-12-31');assert.equal(p.wcOpening.report.reportEnd,'2021-12-31');
 assert.equal(p.wcOpening.fields.inventory.value,10);assert.equal(p.wcOpening.fields.receivables.value,15);assert.equal(p.wcOpening.fields.payables.value,30);assert.equal(p.wcOpening.fields.deferredRevenue.value,2);
 assert.equal(p.metrics.cagr.value,0);
}
let bad=structuredClone(sub);bad.filings.recent.primaryDocument=['../bad.htm'];assert.notEqual(buildAnnual(bad,facts).eligibility,'eligible');
const ORIGIN='https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app',API='https://mock.invalid',uid='12345678-1234-1234-1234-123456789abc';let handler,calls=[],authMode='ok',reserveMode='ok';
const mockDeno={env:{get:k=>({SUPABASE_URL:API,SUPABASE_ANON_KEY:'fake-public',SUPABASE_SERVICE_ROLE_KEY:'fake-server'})[k]},serve:fn=>{handler=fn}};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const fakeFetch=async(url,opts)=>{const u=new URL(url);calls.push(u.pathname);
if(u.origin===API){if(u.pathname==='/auth/v1/user'){if(authMode==='invalid')return json({},401);return json({id:uid,email_confirmed_at:authMode==='unverified'?null:'2026-01-01',is_anonymous:false});}
if(u.pathname==='/rest/v1/account_consent_preview')return json(authMode==='denied'?[]:[{user_id:uid}]);
if(u.pathname==='/rest/v1/rpc/sec_reserve_request_v2'){assert.equal(opts.headers.Authorization,'Bearer fake-server');return json(reserveMode);}throw Error(u.pathname);}
assert.equal(u.hostname,'data.sec.gov');if(u.pathname.includes('/submissions/'))return json(sub);if(u.pathname.includes('/companyfacts/'))return json(facts);throw Error(u.pathname);};
const src=fs.readFileSync('supabase/functions/scanner-preview/index.ts','utf8');new Function('Deno','fetch','setTimeout',src.replace('fetcher=globalThis.fetch','fetcher=fetch'))(mockDeno,fakeFetch,(fn)=>{fn();return 0;});
async function req(body={action:'scanner',cik:CIK},headers={},method='POST'){return handler(new Request('https://edge.invalid',{method,headers:{origin:ORIGIN,authorization:'Bearer test-token','content-type':'application/json',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})}));}
(async()=>{
 const {extendAnnualHistory}=require('../lib/sec-service.cjs');
 const history={...sub,filings:{...sub.filings,files:[{name:'CIK0000000123-submissions-001.json',filingFrom:'2021-01-01',filingTo:'2024-12-31'},{name:'CIK0000000999-submissions-001.json',filingFrom:'2021-01-01',filingTo:'2024-12-31'}]}};
 let archives=0;
 const archived={form:['10-K','10-Q','10-K/A'],accessionNumber:['0000000123-24-000001','0000000123-24-000002','0000000123-24-000003'],reportDate:['2023-12-31','2024-03-31','2023-12-31'],filingDate:['2024-02-01','2024-05-01','2024-06-01'],primaryDocument:['old.htm','quarter.htm','amend.htm']};
 const client={submissionArchive:async(id,name)=>{archives++;assert.equal(id,'0000000123');assert.equal(name,'CIK0000000123-submissions-001.json');return archived;}};
 const extended=await extendAnnualHistory(client,history,'0000000123',expected);
 assert.equal(archives,1);assert.equal(extended.filings.recent.form.length,3);assert.ok(!extended.filings.recent.form.includes('10-Q'));
 assert.equal(extended.filings.recent.accessionNumber[1],'0000000123-24-000001');assert.equal(extended.filings.recent.form[2],'10-K/A');
 assert.equal(await extendAnnualHistory(client,history,'0000000123',{years:Array(5).fill(expected.years[0])}),history);assert.equal(archives,1);
 const older={form:['10-K','10-K','10-K'],accessionNumber:['0000000123-24-000010','0000000123-23-000010','0000000123-22-000010'],reportDate:['2023-12-31','2022-12-31','2021-12-31'],filingDate:['2024-02-01','2023-02-01','2022-02-01'],primaryDocument:['2023.htm','2022.htm','2021.htm']};
 const four={years:[2025,2024,2023,2022].map(y=>({end:y+'-12-31'}))};
 const retained=await extendAnnualHistory({submissionArchive:async()=>older},history,'0000000123',four);
 assert.deepEqual(retained.filings.recent.accessionNumber,[ACC,'0000000123-22-000010']);
 const secClient=require('../lib/sec-client.cjs').createClient({fetcher:async()=>{throw Error('Network should not be invoked');}});
 assert.throws(()=>secClient.submissionArchive('123','CIK0000000999-submissions-001.json'),/Archivo SEC/);
 assert.throws(()=>secClient.submissionArchive('123','CIK0000000123-submissions-001.json/../../'),/Archivo SEC/);

 const partialFacts=structuredClone(facts);
 delete partialFacts.facts['us-gaap'].OperatingIncomeLoss;
 for(const code of ['daily_limit','busy','quota_unavailable','offline']){
  let requests=0;
  const service=require('../lib/sec-service.cjs').createService({
   submissions:async()=>sub,facts:async()=>partialFacts,
   instance:async()=>{requests++;throw Error(code);}
  });
  const result=await service({action:'scanner',cik:CIK});
  assert.equal(result.interruption,code==='offline'?'upstream_unavailable':code);
  assert.equal(result.years[0].fields.netIncome.value,10);assert.equal(result.years[0].fields.netIncomeDiluted.value,10);
  assert.equal(requests,1);
 }
 const {reviewAmendment}=require('../lib/scanner-annual.cjs');
 const amended=structuredClone(sub),am='0000000123-26-000002';
 for(const [key,val] of Object.entries({form:'10-K/A',accessionNumber:am,reportDate:end,filingDate:'2026-04-20',primaryDocument:'am.htm'}))amended.filings.recent[key].push(val);
 const note='Explanatory note. Filed solely to: amend Part III, Items 10, 11, 12, 13 and 14 of the original Form 10-K to include the information required by such items and file new certifications of our principal executive officer and principal financial officer as exhibits to this amendment under Item 15 of Part IV hereof pursuant to Rule 12b-15 under the Securities Exchange Act of 1934, as amended (the Exchange Act). This amendment does not otherwise change or update any of the disclosures set forth in the original Form 10-K.';
 const alternative='Explanatory note. Filed for the sole purpose of amending Part III of the original Form 10-K to include the information required by Part III (items 10, 11, 12, 13 and 14) of Form 10-K. Item 15 of Part IV has been amended to include contemporaneously dated certifications. This amendment does not contain any financial statements or other financial information, nor does it contain or amend any disclosure with respect to Items 307 and 308. Except as described above, no other changes have been made to the original Form 10-K.';
 assert.ok(await reviewAmendment(amended,facts,async()=>alternative));
 for(const change of ['Item 8 amended','restated results','Part II','revised balance sheet','material weakness']){
  assert.equal(await reviewAmendment(amended,facts,async()=>alternative.replace('Item 15',change+' Item 15')),undefined);
 }
 for(const phrase of ['sole purpose','no other changes','does not contain','certifications'])assert.equal(await reviewAmendment(amended,facts,async()=>alternative.replace(phrase,'')),undefined);
 const intro='Explanatory Note. Solely for the purpose of correcting an inadvertent error in the presentation of certain numerical disclosures in the Management’s Discussion and Analysis. Year over year changes in average selling price (ASP) and unit shipment figures were inadvertently transposed. ';
 const scope=' Except as described above this amendment does not amend update or change any other items or disclosures contained in the original filing. Part II Item 7 Management. ';
 const sentence=(a,b)=>'Net revenue of $8.4 billion in 2025 increased by 40%, compared to net revenue of $6 billion in 2024, primarily driven by a '+a+'% increase in unit shipments of widgets and a '+b+'% increase in average selling price of widgets.';
 const corrected=sentence(12,25),md=intro+corrected+scope+corrected;
 const checkMD=(html,old=sentence(25,12))=>reviewAmendment(amended,facts,async url=>url.endsWith('/am.htm')?html:old);
 assert.equal((await checkMD(md))?.accession,am);
 await assert.rejects(reviewAmendment(amended,facts,async url=>{
  if(url.endsWith('/am.htm'))return md;
  throw Error('daily_limit');
 }),/daily_limit/);
 for(const invalid of [md+' Item 8',md.replace(scope,''),md.replace('12%','13%'),md.replaceAll('$8.4','$84'),md+'<ix:nonFraction name="us-gaap:Assets">'])assert.equal(await checkMD(invalid),undefined);
 assert.equal(await checkMD(md,corrected),undefined);
 assert.ok(await checkMD(md+' See Part II Item 8 of this Form 10-K. Amended and restated bylaws.'));
 assert.equal(await checkMD(md+' Restated consolidated financial statements.'),undefined);
 const sameDay=structuredClone(amended);
 sameDay.filings.recent.filingDate[1]=filed;
 const readSwap=async url=>url.endsWith('/am.htm')?md:sentence(25,12);
 assert.equal(await reviewAmendment(sameDay,facts,readSwap),undefined);
 sameDay.filings.recent.acceptanceDateTime=[filed+'T12:00:00Z',filed+'T13:00:00Z'];
 assert.equal((await reviewAmendment(sameDay,facts,readSwap))?.accession,am);
 sameDay.filings.recent.acceptanceDateTime.reverse();
 assert.equal(await reviewAmendment(sameDay,facts,readSwap),undefined);
 const proof=await reviewAmendment(amended,facts,async()=>note);
 assert.equal(proof?.accession,am);
 assert.deepEqual(buildAnnual(amended,facts,proof).years[0].report.amendments,[]);
 assert.deepEqual(buildAnnual(amended,facts).years[0].report.amendments,[am]);
 assert.ok(await reviewAmendment(amended,facts,async()=>note+' In the event of a restatement of our financial statements'));
 for(const bad of ['',note+' Restatement of our financial statements',note.replace('solely','primarily'),note.replace('and file','revise Item 8 and file'),note+'<ix:nonFraction name="us-gaap:Assets">']){
  assert.equal(await reviewAmendment(amended,facts,async()=>bad),undefined);
 }
 for(const code of ['daily_limit','busy','quota_unavailable','offline','SEC HTTP 429']){
  const failure=Error(code);
  await assert.rejects(reviewAmendment(amended,facts,async()=>{throw failure}),e=>e===failure);
 }
 const conflict=structuredClone(facts);
 conflict.facts['us-gaap'].Revenues.units.USD.push(fact(999,{accn:am,form:'10-K/A'}));
 assert.equal(await reviewAmendment(amended,conflict,async()=>note),undefined);
 assert.equal((await req({}, {origin:'https://other.invalid'})).status,403);assert.equal(calls.length,0);
assert.equal((await req({}, {},'OPTIONS')).status,204);assert.equal(calls.length,0);
assert.equal((await req({}, {authorization:''})).status,401);assert.equal(calls.length,0);
for(const [mode,status] of [['invalid',401],['unverified',403],['denied',403]]){authMode=mode;const r=await req();assert.equal(r.status,status);assert.ok(!calls.some(x=>x.includes('sec_reserve')));}
authMode='ok';assert.equal((await req({action:'import',cik:CIK})).status,400);assert.ok(!calls.some(x=>x.includes('sec_reserve')));
reserveMode='daily_limit';assert.equal((await req()).status,429);assert.ok(!calls.some(x=>x.includes('/submissions/')));
reserveMode='ok';calls=[];const r=await req();assert.equal(r.status,200);assert.deepEqual((await r.json()).data,expected);assert.equal(calls.filter(x=>x.includes('sec_reserve')).length,2);assert.equal(calls.filter(x=>x.includes('/submissions/')||x.includes('/companyfacts/')).length,2);
calls=[];const cached=await req();assert.equal(cached.status,200);assert.equal(calls.filter(x=>x.includes('sec_reserve')).length,0);assert.ok(calls.includes('/auth/v1/user'));assert.ok(calls.includes('/rest/v1/account_consent_preview'));
// Actual SEC backup remains behind verified-account authorization and avoids upstream requests.
const backup=JSON.parse(fs.readFileSync('supabase/functions/scanner-preview/verified-backup.json','utf8'));assert.deepEqual(Object.keys(backup.profiles).sort(),['0000027419','0000104169','0000320187','0000320193','0000789019','0000909832','0001018724','0001058090','0001326801']);const publicBackup=JSON.parse(fs.readFileSync('data/scanner-public-backups.json','utf8'));assert.deepEqual(Object.keys(publicBackup.profiles).sort(),Object.keys(backup.profiles).sort());for(const [cik,item] of Object.entries(backup.profiles)){assert.equal(publicBackup.profiles[cik].capturedAt,item.capturedAt);assert.deepEqual(publicBackup.profiles[cik].profile,item.profile);}assert.equal(backup.profiles['0001326801'].profile.years[0].fields.da.statement,'cash-flow-operating');assert.equal(backup.profiles['0001018724'].profile.years[0].fields.interestNet.statement,'income-statement');const cmg={action:'scanner',cik:'0001058090'};authMode='denied';assert.equal((await req(cmg)).status,403);authMode='ok';reserveMode='daily_limit';calls=[];const realNow=Date.now,captured=Date.parse(backup.profiles[cmg.cik].capturedAt);
try{
 Date.now=()=>captured+60000;
 const backed=await req(cmg);assert.equal(backed.status,200);const saved=(await backed.json()).data;assert.equal(saved.dataOrigin,'verified-backup');assert.equal(saved.years[0].fields.debtCP.value,0);assert.equal(saved.years[0].fields.revenue.value,11925.601);assert.equal(calls.filter(x=>x.includes('sec_reserve')).length,0);Date.now=()=>captured+25*3600000;
 calls=[];
 const expired=await req(cmg);
 assert.equal(expired.status,200);
 assert.equal((await expired.json()).data.dataOrigin,'verified-backup');
 assert.equal(calls.filter(x=>x.includes('sec_reserve')).length,1);
}finally{Date.now=realNow}
assert.equal((await req({action:'scanner',cik:'0000000999'})).status,429);
console.log('Scanner edge: shared engine, auth/allowlist, origin, daily limit, upstream reservations, cache, and source parity passed');
})().catch(e=>{console.error(e);process.exitCode=1;});

{
 const balance=n=>rows(fact(n,{start:undefined}));
 const resolve=(overrides)=>buildAnnual(sub,{cik:CIK,facts:{'us-gaap':{Revenues:rows(fact(100)),GrossProfit:rows(fact(40)),AccountsReceivableGrossCurrent:balance(20),AllowanceForDoubtfulAccountsReceivableCurrent:balance(2),...overrides}}}).years[0].fields;
 const amt=n=>rows(fact(n));
 const balances=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,balance(v)]));
 const zeroDebt=balances({LiabilitiesCurrent:10200,AccountsPayableCurrent:417,OtherLiabilitiesCurrent:2648,LongTermDebtCurrent:0,ContractWithCustomerLiabilityCurrent:6905,IncomeTaxesPayable:153,OperatingLeaseLiabilityCurrent:77});
 assert.equal(resolve(zeroDebt).debtCP.value,0);
 for(const bad of [{LongTermDebtCurrent:undefined},{LiabilitiesCurrent:balance(10201)},{CommercialPaper:balance(1)},{DebtCurrent:balance(2)}])assert.equal(resolve({...zeroDebt,...bad}).debtCP.value,null);
 const mixedDebt=balances({LiabilitiesCurrent:32424,ShortTermBorrowings:4464,AccountsPayableCurrent:11491,EmployeeRelatedLiabilitiesCurrent:2529,SalesTaxesPayableCurrent:508,ContractWithCustomerLiabilityCurrent:2575,IncomeTaxesPayable:114,LongTermDebtAndCapitalLeaseObligationsCurrent:4967,OperatingLeaseLiabilityCurrent:1418,OtherAccruedLiabilitiesCurrent:4358,LongTermDebtAndCapitalLeaseObligations:46341,FinanceLeaseLiabilityCurrent:288,FinanceLeaseLiabilityNoncurrent:2675,FinanceLeaseLiability:2963});
 assert.equal(resolve(mixedDebt).debtCP.value,9143);
 assert.equal(resolve(mixedDebt).debtLP.value,43666);
 for(const bad of [{FinanceLeaseLiability:balance(2962)},{LiabilitiesCurrent:balance(32423)},{FinanceLeaseLiabilityCurrent:undefined},{CommercialPaper:balance(4500)}])assert.equal(resolve({...mixedDebt,...bad}).debtCP.value,null);
 const retail={...mixedDebt,ShortTermBorrowings:undefined,CommercialPaper:balance(4464),DeferredRevenueCurrent:balance(2575),ContractWithCustomerLiabilityCurrent:balance(1500)};
 assert.equal(resolve(retail).debtCP.state,"imported");
 assert.equal(resolve(retail).debtCP.value,9143);
 assert.equal(resolve({...retail,OtherShortTermBorrowings:balance(10)}).debtCP.value,null);
 const schedule={...retail,...balances({LongTermDebt:49397,DebtAndCapitalLeaseObligations:51308,LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths:4684,LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo:3625,LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree:3115,LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour:3852,LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive:2072,LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive:32049})};
 assert.equal(resolve(schedule).debtCP.value,9143);
 assert.equal(resolve({...schedule,LongTermDebt:balance(49398)}).debtCP.value,null);
 assert.equal(resolve({...schedule,DebtAndCapitalLeaseObligations:balance(51307)}).debtCP.value,null);
 const divisions=balances({LiabilitiesCurrent:36558,ShortTermBorrowings:5514,AccountsPayableCurrent:8968,AccruedLiabilitiesCurrent:5587,EmployeeRelatedLiabilitiesCurrent:2554,ContractWithCustomerLiabilityCurrent:3314,DividendsPayableCurrent:703,OtherLiabilitiesCurrent:2798,LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths:7120});
 assert.equal(resolve(divisions).debtCP.value,12634);
 assert.equal(resolve({...divisions,LiabilitiesCurrent:balance(36559)}).debtCP.value,null);
 const cashLines=balances({CashAndCashEquivalentsAtCarryingValue:10270,OtherShortTermInvestments:3602,CashCashEquivalentsAndShortTermInvestments:13872,MarketableSecurities:1934,AccountsReceivableNetCurrent:3038,InventoryNet:4425,PrepaidExpenseAndOtherAssetsCurrent:2433,AssetsOfDisposalGroupIncludingDiscontinuedOperation:5342,AssetsCurrent:31044});
 assert.equal(resolve(cashLines).marketable.value,5536);
 assert.equal(resolve(cashLines).currentSecurities.value,1934);
 assert.equal(resolve({...cashLines,AssetsCurrent:balance(29110)}).marketable.value,3602);
 assert.equal(resolve({...cashLines,AssetsCurrent:balance(30000)}).marketable.value,null);
 assert.equal(resolve({...cashLines,CashCashEquivalentsAndShortTermInvestments:balance(12000)}).marketable.value,null);
 assert.equal(resolve({...zeroDebt,LongTermDebtCurrent:undefined,DebtCurrent:balance(600),LiabilitiesCurrent:balance(10800)}).debtCP.value,600);
 const allLiquid={...cashLines,CashCashEquivalentsAndShortTermInvestments:balance(15806)};
 assert.equal(resolve(allLiquid).marketable.value,5536);
 assert.equal(resolve({...allLiquid,AssetsCurrent:balance(31045)}).marketable.value,null);
 const splitDebt={...zeroDebt,...balances({LiabilitiesCurrent:10800,NotesAndLoansPayable:400,LongTermDebtCurrent:200,DebtCurrent:600,LongTermDebt:1200,LongTermDebtNoncurrent:1000,CommercialPaper:350,OtherShortTermBorrowings:50})};
 assert.equal(resolve(splitDebt).debtCP.value,600);
 assert.equal(resolve(splitDebt).currentLoans.value,400);
 for(const [tag,n] of Object.entries({DebtCurrent:601,CommercialPaper:349,LongTermDebt:1199,LiabilitiesCurrent:10799,FinanceLeaseLiabilityCurrent:1,ShortTermBorrowings:390})){
  assert.equal(resolve({...splitDebt,[tag]:balance(n)}).debtCP.value,null,tag);
 }
 assert.equal(resolve({...splitDebt,ShortTermBorrowings:balance(400)}).debtCP.value,600);
 const same=balances({AccountsPayableCurrent:114.231,AccruedLiabilitiesCurrent:89.854,LiabilitiesCurrent:1307.993,AccruedIncomeTaxesCurrent:13.772,LongTermDebtCurrent:696.474,ShortTermBorrowings:696.474,ContractWithCustomerLiabilityCurrent:188.338,LitigationReserveCurrent:205.324});
 assert.equal(resolve(same).debtCP.value,696.474);
 assert.equal(resolve({...same,LiabilitiesCurrent:balance(2004.467)}).debtCP.value,1392.948);
 assert.equal(resolve({...same,LitigationReserveCurrent:undefined}).debtCP.value,null);
 assert.equal(resolve({...same,ShortTermBorrowings:balance(695)}).debtCP.value,null);
 const platform=balances({LiabilitiesCurrent:100,AccountsPayableAndAccruedLiabilitiesCurrent:20,ContractWithCustomerLiability:40,FundsHeldForClients:40,LongTermDebtCurrent:30,LongTermDebtNoncurrent:0,DeferredRevenueCurrent:10});
 assert.equal(resolve(platform).debtCP.value,30);
 for(const key of ['FundsHeldForClients','LiabilitiesCurrent','ContractWithCustomerLiability','ShortTermBorrowings'])assert.equal(resolve({...platform,[key]:balance(1)}).debtCP.value,null,key);
 const leaseData={cik:CIK,facts:{'us-gaap':balances({DebtCurrent:20,LongTermDebt:60,FinanceLeaseLiabilityCurrent:2,FinanceLeaseLiabilityNoncurrent:3,FinanceLeaseLiability:5,AccountsPayableCurrent:8,ContractWithCustomerLiabilityCurrent:10,LiabilitiesCurrent:50})}};
 const leaseXml='<xbrl xmlns:iso4217="http://www.xbrl.org/2003/iso4217" xmlns:issuer="https://example.com"><unit id="u"><measure>iso4217:USD</measure></unit><context id="x"><entity><identifier>123</identifier></entity><period><instant>2025-12-31</instant></period></context>'+Object.entries({LongTermDebtAndFinanceLeasesCurrent:22,LongTermDebtAndFinanceLeasesNoncurrent:63,AccruedAndOtherCurrentLiabilities:10}).map(([tag,n])=>'<issuer:'+tag+' contextRef="x" unitRef="u">'+n*1e6+'</issuer:'+tag+'>').join('')+'</xbrl>';
 const repeated=leaseXml.replace('</xbrl>','<issuer:LongTermDebtAndFinanceLeasesCurrent contextRef="x" unitRef="u">22000000</issuer:LongTermDebtAndFinanceLeasesCurrent></xbrl>');
 for(const sample of [repeated,repeated.replace('22000000','21000000'),leaseXml,leaseXml.replace('22000000','23000000'),leaseXml.replace('63000000','64000000'),leaseXml.replace('123','124'),leaseXml.replace('USD','EUR')]){
  const row=buildAnnual(sub,leaseData).years[0];
  require('../lib/scanner-annual.cjs').debtExtension(leaseData,row)(sample);
  assert.deepEqual([row.fields.debtCP.value,row.fields.debtLP.value],(sample===leaseXml||sample===repeated)?[20,60]:[null,null]);
 }
 const groupedDebt=balances({AccountsPayableAndAccruedLiabilitiesCurrent:60,LiabilitiesCurrent:100,DebtCurrent:40,LongTermDebt:80,LongTermDebtNoncurrent:60});
 assert.equal(resolve(groupedDebt).debtCP.value,40);
 for(const [key,n] of Object.entries({LiabilitiesCurrent:101,FinanceLeaseLiabilityCurrent:5,LongTermDebt:110,CommercialPaper:51}))assert.equal(resolve({...groupedDebt,[key]:balance(n)}).debtCP.value,null,key);
 const listed=balances({AssetsCurrent:100,CashAndCashEquivalentsAtCarryingValue:10,AccountsReceivableNetCurrent:20,InventoryNet:30,OtherAssetsCurrent:15,AvailableForSaleSecuritiesDebtSecuritiesCurrent:25,MarketableSecurities:4});
 assert.equal(resolve(listed).marketable.value,25);
 for(const [key,n] of Object.entries({AssetsCurrent:101,MarketableSecurities:26,HeldToMaturitySecuritiesCurrent:2}))assert.equal(resolve({...listed,[key]:balance(n)}).marketable.value,null,key);
 const unlisted=balances({AssetsCurrent:75,CashAndCashEquivalentsAtCarryingValue:10,AccountsReceivableNetCurrent:20,InventoryNet:30,OtherAssetsCurrent:15});
 assert.equal(resolve(unlisted).marketable.separateLine,false);
 assert.equal(resolve(unlisted).marketable.value,null);
 const bank=balances({AssetsCurrent:100,CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents:30,RestrictedCashCurrent:5,RestrictedCashNoncurrent:3,RestrictedInvestmentsCurrent:8,TimeDepositsAtCarryingValue:3,MarketableSecuritiesCurrent:0,AccountsNotesAndLoansReceivableNetCurrent:35,InventoryNet:30,PrepaidExpenseCurrent:10});
 assert.equal(resolve(bank).cash.value,22);
 assert.equal(resolve(bank).marketable.value,3);
 assert.equal(resolve({...bank,RestrictedCashCurrent:balance(6)}).cash.value,null);
 const commodity=balances({AssetsCurrent:100,CashAndCashEquivalentsAtCarryingValue:10,AccountsReceivableNetCurrent:20,NotesAndLoansReceivableNetCurrent:10,ReceivablesNetCurrent:30,EnergyRelatedInventory:35,InventoryPartsAndComponentsNetOfReserves:5,OtherAssetsCurrent:20});
 assert.equal(resolve(commodity).inventory.value,40);
 for(const [key,n] of Object.entries({AssetsCurrent:101,NotesAndLoansReceivableNetCurrent:11,MaterialsSuppliesAndOther:5}))assert.equal(resolve({...commodity,[key]:balance(n)}).inventory.value,null,key);
 const service=balances({AccountsReceivableGrossCurrent:undefined,TradeReceivablesHeldForSaleAmount:40,OtherReceivablesNetCurrent:50,PrepaidExpenseCurrent:10,OtherAssetsCurrent:100});
 assert.equal(resolve(service).receivables.value,40);
 assert.equal(resolve({...service,OtherAssetsCurrent:balance(101)}).receivables.value,null);
 for(const tag of ['AccountsNotesAndLoansReceivableNetCurrent','ReceivablesNetCurrent','AccountsAndOtherReceivablesNetCurrent']){
  const result=resolve({...service,[tag]:balance(90)});
  assert.equal(result.receivables.value,null);
  assert.equal(result.receivablesBroad.value,90);
 }
 const operations={Revenues:rows(fact(100)),GrossProfit:rows(fact(60)),CostOfGoodsAndServicesSold:rows(fact(40)),SellingGeneralAndAdministrativeExpense:rows(fact(15)),ResearchAndDevelopmentExpense:rows(fact(20)),RestructuringCharges:rows(fact(5)),OtherNonoperatingIncomeExpense:rows(fact(-2)),IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest:rows(fact(18)),NetIncomeLoss:rows(fact(14))};
 assert.equal(resolve(operations).ebit.value,20);
 for(const variant of [{OtherNonoperatingIncomeExpense:rows(fact(2))},{RestructuringCharges:undefined},{GrossProfit:rows(fact(59))},{ResearchAndDevelopmentExpense:rows(fact(20,{start:'2025-01-03'}))},{RestructuringCharges:rows(fact(5),fact(6))}]){
  assert.equal(resolve({...operations,...variant}).ebit.value,null);
 }
 assert.equal(resolve({...operations,OperatingIncomeLoss:rows(fact(19))}).ebit.value,19);
 const equalNotes=balances({LiabilitiesCurrent:100,AccountsPayableCurrent:30,AccruedLiabilitiesCurrent:50,OtherLiabilitiesCurrent:10,ShortTermBorrowings:10,LongTermDebtCurrent:10});
 assert.equal(resolve(equalNotes).debtCP.value,10);
 assert.equal(resolve({...equalNotes,LiabilitiesCurrent:balance(110)}).debtCP.value,20);
 assert.equal(resolve({...equalNotes,LiabilitiesCurrent:balance(105)}).debtCP.value,null);
 const loans=balances({LiabilitiesCurrent:21281,AccountsPayableAndAccruedLiabilitiesCurrent:14813,NotesAndLoansPayable:1551,CommercialPaper:1495,OtherShortTermBorrowings:56,AccruedIncomeTaxesCurrent:525,LiabilitiesOfDisposalGroupIncludingDiscontinuedOperation:2570,LongTermDebtAndCapitalLeaseObligations:42119,LongTermDebtAndCapitalLeaseObligationsCurrent:1822,LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities:43941,LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths:1822});
 assert.equal(resolve(loans).debtCP.value,3373);
 const note={...loans,...balances({LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo:4817,LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree:2923})};
 assert.equal(resolve(note).debtLP.value,42119);
 assert.equal(resolve({...note,FinanceLeaseLiabilityNoncurrent:balance(5)}).debtLP.value,null);
 assert.equal(resolve({...note,LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities:balance(43942)}).debtLP.value,null);
 assert.equal(resolve({...loans,CommercialPaper:balance(1494)}).debtCP.value,null);
 assert.equal(resolve({...loans,FinanceLeaseLiabilityCurrent:balance(4)}).debtCP.value,null);
 const debt={LongTermDebt:balance(100),LongTermDebtNoncurrent:balance(80),ShortTermBorrowings:balance(7),DebtCurrent:balance(27)};
 assert.equal(resolve(debt).debtCP.value,27);
 assert.equal(resolve({...debt,DebtCurrent:balance(28)}).debtCP.value,null);
 assert.equal(resolve({...debt,CommercialPaper:balance(8)}).debtCP.value,null);
 assert.equal(resolve({LongTermDebt:balance(100),LongTermDebtCurrent:balance(20)}).debtLP.value,80);
 assert.equal(resolve({LongTermDebt:balance(10),LongTermDebtCurrent:balance(20)}).debtLP.value,null);
 const group={StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest:balance(40),MinorityInterest:balance(2),ProfitLoss:amt(9),NetIncomeLossAttributableToNoncontrollingInterest:amt(-1)};
 assert.equal(resolve(group).equity.value,38);
 assert.equal(resolve(group).netIncome.value,null);
 assert.equal(resolve({...group,MinorityInterest:undefined}).equity.value,null);
 assert.equal(resolve({...group,NetIncomeLoss:amt(8)}).netIncome.value,8);
 assert.equal(resolve({...group,NetIncomeLossAttributableToNoncontrollingInterest:rows(fact(1,{start:'2025-01-02'}))}).netIncome.value,null);
 const clean=resolve({});
 assert.equal(clean.cost.value,60);assert.equal(clean.receivables.value,18);
 assert.equal(clean.receivables.source,clean.revenue.source);
 assert.equal(resolve({AccountsReceivableNetCurrent:balance(17)}).receivables.value,17);
 assert.equal(resolve({AllowanceForDoubtfulAccountsReceivableCurrent:balance(20)}).receivables.value,0);
 assert.equal(resolve({AllowanceForDoubtfulAccountsReceivableCurrent:balance(21)}).receivables.value,null);
 assert.equal(resolve({AllowanceForDoubtfulAccountsReceivableCurrent:rows(fact(2,{start:undefined,accn:'other'}))}).receivables.value,null);
 assert.equal(resolve({ReceivablesNetCurrent:balance(12)}).receivables.value,null);
 assert.equal(resolve({CostOfRevenue:rows(fact(60),fact(70))}).cost.value,null);
 assert.equal(resolve({GrossProfit:rows(fact(40,{start:'2025-01-02'}))}).cost.value,null);
 assert.equal(resolve({GrossProfit:undefined,CostOfRevenue:rows(fact(110))}).grossProfit.value,-10);
 const cap=(all,ppe,intangible)=>resolve({PaymentsToAcquireProductiveAssets:all,PaymentsToAcquirePropertyPlantAndEquipment:ppe,PaymentsToAcquireIntangibleAssets:intangible}).capexTotal;
 
 assert.equal(cap(amt(6042)).value,6042);
 assert.equal(cap(undefined,amt(6435)).value,null);
 assert.equal(cap(amt(10),amt(8),amt(2)).value,10);
 assert.equal(cap(undefined,amt(8),amt(2)).value,10);
 assert.equal(cap(undefined,amt(8),amt(0)).value,8);
 assert.equal(cap(amt(9),amt(8),amt(2)).value,null);
 assert.equal(cap(undefined,amt(8),rows(fact(2,{accn:'other'}))).value,null);
 assert.equal(cap(amt(-10)).value,null);
 assert.equal(cap(undefined,amt(8),rows(fact(2,{start:'2025-01-02'}))).value,null);
 assert.equal(resolve({PaymentsOfDividends:amt(974)}).dividendsTotal.value,974);
 const totals={CashCashEquivalentsAndShortTermInvestments:balance(62556),CashAndCashEquivalentsAtCarryingValue:balance(10605),InventoryNet:balance(21403),AccountsReceivableNetCurrent:balance(38466),PrepaidExpenseAndOtherAssetsCurrent:balance(3180),AssetsCurrent:balance(125605),DebtCurrent:balance(999),LongTermDebtCurrent:balance(999),AccountsPayableCurrent:balance(9812),OtherLiabilitiesCurrent:balance(21352),LiabilitiesCurrent:balance(32163)};
 assert.equal(resolve(totals).marketable.value,51951);
 assert.equal(resolve(totals).debtCP.value,999);
 assert.equal(resolve({...totals,AssetsCurrent:balance(125604)}).marketable.value,null);
 assert.equal(resolve({...totals,LiabilitiesCurrent:balance(32162)}).debtCP.value,null);
 console.log('Scanner reconciliation OK');
}

{
 const {extensionBalance}=require('../lib/scanner-annual.cjs');
 const r=expected.years[0].report;
 const xml='<xbrl xmlns:iso4217="http://www.xbrl.org/2003/iso4217" xmlns:example="https://example.com"><unit id="u"><measure>iso4217:USD</measure></unit><context id="x"><entity><identifier>123</identifier></entity><period><instant>2025-12-31</instant></period></context><example:MarketableSecuritiesAndEquitySecuritiesFVNI contextRef="x" unitRef="u">51951000000</example:MarketableSecuritiesAndEquitySecuritiesFVNI></xbrl>';
 const resolve=x=>extensionBalance(x,r,51951000000);
 assert.equal(resolve(xml).value,51951);
 for(const invalid of [xml.replace('123','125'),xml.replace('USD','EUR'),xml.replace('2025','2024'),xml.replace('51951','51950'),xml.replace('<entity>','<entity><segment/>'),xml.replaceAll('MarketableSecuritiesAndEquitySecuritiesFVNI','NonMarketableSecurities')])assert.equal(resolve(invalid),null);
}
