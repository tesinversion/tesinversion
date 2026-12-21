'use strict';
// Controlled, read-only access to three SEC annual reports; no production traffic or credentials.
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
 {ticker:'AMZN',cik:'1018724',end:'2025-12-31',ebit:79975,da:65756,capex:131819,tax:19087,interest:2107,fcf:70130,delta:-7135},
 {ticker:'AAPL',cik:'320193',end:'2026-09-26',ebit:158063,da:13423,capex:9041,tax:27062,interest:null,fcf:null,delta:471}
];
const val=(row,k)=>{const f=row?.fields?.[k];return f?.state==='imported'&&Number.isFinite(f.value)?f.value:null;};
const balance=(row,amzn)=>{const r=amzn?row?.wcCommercial:row;return Object.fromEntries(['inventory','receivables','payables'].map(k=>[k,val(r,k)]));};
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
  if(t.interest===null)assert.ok(result.missing.includes('Intereses netos del P&L'));
  if(t.ticker==='META'){
   const h=p.years.find(x=>x.end==='2024-12-31');assert.ok(h,'FY24');
   assert.equal(h.fields.da?.statement,'cash-flow-operating','historical D&A statement');assert.equal(val(h,'da'),15498);
   assert.equal(val(h,'capexTotal'),37256);assert.equal(h.fields.interestNet?.statement,'income-statement','historical interest statement');
   const historical=calculate({ebit:val(h,'ebit'),da:val(h,'da'),total:val(h,'capexTotal'),interest:val(h,'interestNet'),tax:val(h,'tax'),withWC:false,scale:1e6});
   assert.ok(Number.isFinite(historical.value),'historical FCF');console.log('META FY24 verified',JSON.stringify(historical));
  }
  if(!p.fcfHistoryInterruption)captures.push({cik:String(t.cik).padStart(10,'0'),ticker:t.ticker,capturedAt:new Date().toISOString(),profile:p});
 }catch(e){failures.push(t.ticker+': '+e.message);}
 }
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
