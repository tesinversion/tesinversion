const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict');
(async()=>{const b=await chromium.launch({});
try{
const p=await b.newPage({viewport:{width:320,height:760}});
await p.route('**/*',route=>{let path=new URL(route.request().url()).pathname;return route.fulfill(path.startsWith('/assets/capex-')?{path:'.'+path}:{contentType:'text/html',body:path==='/calc'?fs.readFileSync('calculadoras/index.html','utf8'):'<script src="/assets/capex-rule.js"></script><script src="/assets/capex-analysis.js"></script><section id="reinversion-capex"></section>'})});
p.setDefaultTimeout(2500);
await p.goto('https://example.org/calc');let w=p.locator('ai-capex');
await w.locator('summary').click();await w.locator('#total').fill('101');await w.locator('#da').fill('100');await w.locator('#aggressive').check();
assert.match(await w.locator('.results').innerText(),/Crecimiento estimado/);
await w.locator('#split').check();await w.locator('#maintenance').fill('80');await w.locator('#growth').fill('21');assert.match(await w.locator('.results').innerText(),/80 USD/);
for(const [ticker,end,checked] of [['X','2025',false],['Y','2025',false],['X','2024',false],['X','2025',true]]){
 await p.goto('https://example.org/scan');
 const scanner=fs.readFileSync('assets/scanner-universal.js','utf8');
 const mount=scanner.split('report.innerHTML=markup;')[1].split("const copy=report.querySelector")[0];
 await p.addScriptTag({content:`const ticker='${ticker}',end='${end}',report=document,company={kind:'live',ticker,profile:{years:[{end,fields:{da:{start:'a'},cashFlow:{start:'a'},capexTotal:{start:'a'}}}]}},get=k=>({da:100,cashFlow:300,capexTotal:100.000001})[k],finite=Number.isFinite;
 ${mount}`});
 await w.locator('summary').click();assert.equal(await w.locator('#aggressive').isChecked(),checked);await w.locator('#aggressive').check();
 assert.match(await w.locator('.results').innerText(),/0,000001/);
 assert(await w.evaluate(e=>e.shadowRoot.querySelector('details').scrollWidth<=e.clientWidth+1));
}
console.log('Browser OK')
}finally{await b.close()}})();