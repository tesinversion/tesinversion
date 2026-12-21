'use strict';
// Controlled, read-only access to four SEC issuers; no production traffic or credentials.
const assert=require('node:assert/strict');
const {createClient}=require('../lib/sec-client.cjs');
const {createService}=require('../lib/sec-service.cjs');
const {calculate,wcPolicy}=require('../assets/fcf-rule.js');
const {chooseReport}=require('../lib/sec-facts.cjs');
const {verifyStatements}=require('../lib/scanner-fcf-source.cjs');
const allocate=require('../assets/capex-rule.js');
const client=createClient({timeout:18000});
const dispatch=createService(client);
const tests=[
 {ticker:'META',cik:'1326801',end:'2025-12-31',ebit:83276,da:18616,capex:69691,tax:25474,interest:958,fcf:58760},
 {ticker:'AMZN',cik:'1018724',end:'2025-12-31',ebit:79975,da:65756,capex:131819,tax:19087,interest:2107,fcf:72603,delta:-9608,deferred:[20576,18103]},
 {ticker:'AAPL',cik:'320193',end:'2026-09-26',ebit:158063,da:13423,capex:9041,tax:27062,interest:null,fcf:null,delta:-110,deferred:[9636,9055]}
];
const val=(row,k)=>{const f=row?.fields?.[k];return f?.state==='imported'&&Number.isFinite(f.value)?f.value:null;};
const balance=(row,amzn)=>{const r=amzn?row?.wcCommercial:row;const f=row?.fields?.deferredRevenue;return {...Object.fromEntries(['inventory','receivables','payables'].map(k=>[k,val(r,k)])),deferredRevenue:val(row,'deferredRevenue'),deferredRevenueState:f?.state==='imported'?'imported':f?.state==='not_reported'&&f.balanceVerified===true?'not_reported':'review'};};
(async()=>{const failures=[],captures=[];for(const t of tests){
 const p=await dispatch({action:'scanner',cik:t.cik});
 if(p.interruption)throw Error(t.ticker+' SEC interruption '+p.interruption+'; no further requests');
 const row=p.years[0],prev=p.years[1],f=row.fields,amzn=t.ticker==='AMZN';
 const args={ebit:val(row,'ebit'),da:f.da?.statement==='cash-flow-operating'?val(row,'da'):null,total:val(row,'capexTotal'),maintenance:val(row,'capexMaintenance'),growth:val(row,'capexGrowth'),reportedSplit:!!f.capexSplitReview,interest:f.interestNet?.statement==='income-statement'?val(row,'interestNet'):null,tax:val(row,'tax'),withWC:wcPolicy(p.company),current:balance(row,amzn),previous:balance(prev,amzn),scale:1e6};
 const result=calculate(args);
 if(args.interest===null&&t.interest!==null){const facts=await client.facts(t.cik);const tags=Object.entries(facts.facts['us-gaap']).filter(([k,v])=>/Interest|InvestmentIncome/.test(k)).map(([k,v])=>[k,(v.units?.USD||[]).filter(x=>x.accn===row.report.accession&&x.end===row.end&&x.start).map(x=>x.val/1e6)]).filter(([,v])=>v.length);console.log('INTEREST_TAGS',t.ticker,JSON.stringify(tags));}

 console.log(JSON.stringify({ticker:t.ticker,period:row.end,source:row.report.url,args,actual:result,fieldStates:Object.fromEntries(['da','capexTotal','capexPPE','capexIntangibles','interestNet'].map(k=>[k,f[k]||null])),wcCommercial:row.wcCommercial?.fields,previousCommercial:prev?.wcCommercial?.fields}));
 try{
  assert.equal(row.end,t.end,'reference fiscal period changed; review benchmark');
  for(const [k,expected] of Object.entries({ebit:t.ebit,da:t.da,total:t.capex,tax:t.tax,interest:t.interest}))assert.equal(args[k],expected,k);
  assert.equal(result.value,t.fcf,'FCF');if(t.delta!=null)assert.equal(result.delta,t.delta,'WC delta');
  if(t.deferred)assert.deepEqual([args.current.deferredRevenue,args.previous.deferredRevenue],t.deferred,'current deferred revenue');
  const annual=p.years.map((r,i)=>{const f=r.fields,prior=p.years[i+1]||p.wcOpening;return calculate({ebit:val(r,'ebit'),da:f.da?.statement==='cash-flow-operating'?val(r,'da'):null,total:val(r,'capexTotal'),maintenance:val(r,'capexMaintenance'),growth:val(r,'capexGrowth'),reportedSplit:!!f.capexSplitReview,interest:f.interestNet?.statement==='income-statement'?val(r,'interestNet'):null,tax:val(r,'tax'),withWC:wcPolicy(p.company),current:balance(r,amzn),previous:balance(prior,amzn),scale:1e6})});
  const cumulative=annual.length===5&&annual.every(r=>Number.isFinite(r.value)&&Number.isFinite(r.netIncome))?annual.reduce((n,r)=>n+r.value,0)/annual.reduce((n,r)=>n+r.netIncome,0)*100:null;
  console.log('HISTORY',t.ticker,JSON.stringify({years:p.years.map((r,i)=>({end:r.end,fcf:annual[i].value,delta:annual[i].delta,netIncome:annual[i].netIncome,missing:annual[i].missing})),opening:p.wcOpening?.end,openingWC:balance(p.wcOpening,amzn),cumulative}));
  if(p.wcOpening){assert.equal(p.years.length,5);assert.equal(p.wcOpening.end,new Date(Date.parse(p.years[4].fields.ebit.start)-86400000).toISOString().slice(0,10));}
  if(t.interest===null)assert.ok(result.missing.includes('Intereses netos del P&L'));
  if(t.ticker==='AMZN'){
   const h=p.years.find(x=>x.end==='2023-12-31');
   assert.equal(val(h?.wcCommercial,'receivables'),34100,'historical commercial receivables');
   assert.equal(val(h?.wcCommercial,'payables'),null,'unverified historical vendor payables');
  }
  if(t.ticker==='META'){
   const h=p.years.find(x=>x.end==='2024-12-31');assert.ok(h,'FY24');
   assert.equal(h.fields.da?.statement,'cash-flow-operating','historical D&A statement');assert.equal(val(h,'da'),15498);
   assert.equal(val(h,'capexTotal'),37256);assert.equal(h.fields.interestNet?.statement,'income-statement','historical interest statement');
   const historical=calculate({ebit:val(h,'ebit'),da:val(h,'da'),total:val(h,'capexTotal'),interest:val(h,'interestNet'),tax:val(h,'tax'),withWC:false,scale:1e6});
   assert.ok(Number.isFinite(historical.value),'historical FCF');
   const oldest=p.years[4];assert.equal(oldest?.end,'2021-12-31','fifth fiscal period');
   assert.equal(val(oldest,'ebit'),46753);assert.equal(val(oldest,'da'),7967);assert.equal(val(oldest,'interestNet'),461);assert.equal(val(oldest,'tax'),7914);
   assert.equal(annual[4].value,39300);assert.ok(Number.isFinite(cumulative),'five-year cumulative FCF conversion');console.log('META FY24 verified',JSON.stringify(historical));
  }
  if(!p.fcfHistoryInterruption)captures.push({cik:String(t.cik).padStart(10,'0'),ticker:t.ticker,capturedAt:new Date().toISOString(),profile:p});
 }catch(e){failures.push(t.ticker+': '+e.message);}
 }
 const cost=await dispatch({action:'scanner',cik:'909832'});
 if(cost.interruption)throw Error('COST SEC interruption '+cost.interruption);
 assert.equal(wcPolicy(cost.company),true);assert.equal(cost.years[0].end,'2026-08-30');
 assert.deepEqual(cost.years.slice(0,2).map(r=>val(r,'deferredRevenue')),[3006,2854],'COST deferred membership fees');
 assert.deepEqual(cost.years.slice(0,3).map(r=>val(r,'interestNet')),[456,315,364],'COST net interest, excluding FX and other income');
 console.log('COST',JSON.stringify({years:cost.years.map(r=>({end:r.end,balance:balance(r,false),interest:val(r,'interestNet'),da:val(r,'da')})),opening:cost.wcOpening?.end,openingWC:balance(cost.wcOpening,false)}));
 if(!cost.fcfHistoryInterruption)captures.push({cik:'0000909832',ticker:'COST',capturedAt:new Date().toISOString(),profile:cost});
 const caplSub=await client.submissions('1538849'),caplFacts=await client.facts('1538849');
 const report=chooseReport(caplSub,'0001193125-26-071870');
 const capl=verifyStatements(await client.statement(report),report,caplFacts);
 console.log('CAPL split',JSON.stringify(capl));
 assert.equal(capl.capexTotal?.value,35.729);assert.equal(capl.capexMaintenance?.value,8.522);assert.equal(capl.capexGrowth?.value,27.207);
 assert.equal(allocate({total:capl.capexTotal.value,maintenance:capl.capexMaintenance.value,growth:capl.capexGrowth.value,scale:1e6}).selected,8.522);
 if(failures.length)throw Error('FCF comparison failed: '+failures.join(' | '));
 console.log('FCF: real annual statements and reported CAPEX verified; no guessed values');
 if(process.argv.includes('--capture-backup'))for(const p of captures){const encoded=Buffer.from(JSON.stringify(p),'utf8').toString('base64'),chunks=encoded.match(/.{1,6000}/g);chunks.forEach((chunk,i)=>console.log('BACKUP_CHUNK '+p.ticker+' '+(i+1)+'/'+chunks.length+' '+chunk));}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
