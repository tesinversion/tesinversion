const assert=require('node:assert/strict'),rule=require('../assets/capex-rule.js'),{calculate,wcPolicy}=require('../assets/fcf-rule.js');
const check=(a,method,selected)=>{const r=rule(a);assert.equal(r.method,method);assert.equal(r.selected,selected);if(r.growth!=null)assert.ok(Math.abs(r.total-r.maintenance-r.growth)<1e-8)};
check({total:150,da:100},'proxy',100);
check({total:100,da:100},'proxy',100);
check({total:80,da:100},'proxy',80);
check({total:100.01,da:100},'proxy',100);
check({total:100.000001,da:100,scale:1e6},'proxy',100);
check({total:500},'fallback',500);
check({total:0,da:200},'proxy',0);
check({total:150,maintenance:70,growth:80},'reported',70);
check({total:150,maintenance:70,growth:90},'conflict');
check({total:150,reportedSplit:true},'incomplete');
check({total:-50,da:10},'invalid');
const x={ebit:1000,da:200,total:180,interest:-50,tax:220,withWC:true,current:{inventory:40,receivables:50,payables:30},previous:{inventory:20,receivables:30,payables:20}};
for(const [a,n] of [[x,720],[{...x,withWC:false},750],[{...x,interest:50},820],[{...x,previous:null},null],[{...x,da:null},null],[{...x,tax:null},null],[{...x,withWC:null},null],[{...x,maintenance:100,growth:80},800],[{...x,maintenance:100,growth:90},null],[{...x,current:x.previous,previous:x.current},780],[{...x,interest:0},770],[{...x,tax:-20},960],[{...x,reportedSplit:true},null]])assert.equal(calculate(a).value,n);
for(const cik of ['1018724','320193'])assert.equal(wcPolicy({cik}),true);
for(const cik of ['1326801','789019','1652044'])assert.equal(wcPolicy({cik}),false);
assert.equal(wcPolicy({sic:'3571'}),true);assert.equal(wcPolicy({sic:'7372'}),false);assert.equal(wcPolicy({sic:'9999'}),null);
console.log('CAPEX, FCF y clasificación WC OK');

// Valores de 10-K contrastados manualmente (USD millones); no prueba de extracción automática.
// META 2025: https://www.sec.gov/Archives/edgar/data/1326801/000162828026003942/meta-20251231.htm
const meta={ebit:83276,da:18616,total:69691,interest:2123-1165,tax:25474,withWC:wcPolicy({cik:'1326801'}),scale:1e6};
assert.equal(calculate(meta).capex.selected,18616);assert.equal(calculate(meta).value,58760);assert.equal(calculate(meta).delta,null);
// AMZN 2025: https://www.sec.gov/Archives/edgar/data/1018724/000101872426000004/amzn-20251231.htm
// Escenarios de control: clientes de nota (redondeados a millones), AP reportado vs AP sin equipos pendientes de pago. No son política aprobada.
const amzn={ebit:79975,da:65756,total:131819,interest:4381-2274,tax:19087,withWC:wcPolicy({cik:'1018724'}),scale:1e6,current:{inventory:38325,receivables:40400,payables:121909},previous:{inventory:34214,receivables:34300,payables:94363}};
assert.equal(calculate(amzn).capex.selected,65756);assert.equal(calculate(amzn).delta,-17335);assert.equal(calculate(amzn).value,80330);
const amznOperating={...amzn,current:{...amzn.current,payables:121909-27000},previous:{...amzn.previous,payables:94363-16800}};assert.equal(calculate(amznOperating).delta,-7135);assert.equal(calculate(amznOperating).value,70130);
// AAPL 2026: https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm
// No sustituir intereses netos por Other income/(expense), net ni por cero.
const apple={ebit:158063,da:13423,total:9041,interest:null,tax:27062,withWC:wcPolicy({cik:'320193'}),scale:1e6,current:{inventory:14541,receivables:43817,payables:82252},previous:{inventory:5718,receivables:39777,payables:69860}};
assert.equal(calculate(apple).capex.selected,9041);assert.equal(calculate(apple).delta,471);assert.equal(calculate(apple).value,null);assert.deepEqual(calculate(apple).missing,['Intereses netos del P&L']);
console.log('10-K: casos de control META, AMZN y AAPL OK');
