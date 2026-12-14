// Browser regression with mocked same-origin service and session; no SEC or Supabase calls.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const host='https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const report={cik:'320193',form:'10-K',accession:'0000320193-25-000079',end:'2025-09-27',url:'https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/aapl-20250927.htm',amendments:[]};
const fact=(value,tag)=>({state:'imported',value,original:value,unit:'USD',scale:'millones',tag,end:report.end,accession:report.accession,source:report.url});
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const mode of ['ebitda','roic']){
   const page=await browser.newPage();let calls=[],disabled=false,delay=false,release;
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==host)return route.abort();
    if(u.pathname==='/assets/account-nav.js')return route.fulfill({contentType:'application/javascript',body:"window.AIAccountSession={getClient:async()=>({auth:{getSession:async()=>({data:{session:{access_token:'mock.test.token',user:{id:'tester'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}})};"});
    if(u.pathname==='/assets/account-calculator-gate.js')return route.fulfill({contentType:'application/javascript',body:"document.documentElement.classList.add('ai-calc-gate-open');"});
    if(u.pathname==='/api/sec-account'){
     assert.equal(route.request().headers().authorization,'Bearer mock.test.token');
     const action=u.searchParams.get('action');calls.push(action);
     if(disabled)return route.fulfill({status:503,json:{code:'disabled'}});
     let json;
     if(action==='search')json={companies:[{cik:'0000320193',ticker:'AAPL',name:'Apple Inc.'}]};
     else if(action==='reports')json={cik:'0000320193',reports:[report]};
     else if(action==='import'){if(delay)await new Promise(r=>release=r);json={calculator:mode,company:'Apple Inc.',report,unit:'USD',scale:'millones',fields:mode==='ebitda'?{revenue:fact(416161,'Revenue'),ebit:fact(133050,'OperatingIncomeLoss'),da:{state:'review',value:null,reason:'Pendiente'}}:{ebit:fact(133050,'OperatingIncomeLoss'),equity:fact(73733,'StockholdersEquity'),invest:fact(18763,'MarketableSecuritiesCurrent'),short:{state:'review',reason:'Pendiente'},long:{state:'review',reason:'Pendiente'},tax:{state:'review',reason:'Pendiente'}}};}
     else return route.fulfill({status:400,json:{}});
     return route.fulfill({json});
    }
    let name=u.pathname.slice(1);if(!name||name.endsWith('/'))name+='index.html';
    if(!fs.existsSync(name)||!fs.statSync(name).isFile())return route.fulfill({status:404,body:''});
    return route.fulfill({path:path.resolve(name)});
   });
   await page.goto(host+'/calculadoras/'+mode+'/');
   const original=await page.locator('#ebit').inputValue();
   await page.locator('#secTab').click();assert.equal(calls.length,0);
   assert.equal(await page.locator('#secQuery,#secApply,#secLive').count(),0);
   assert.equal(await page.locator('#secUndo').isVisible(),false);
   await page.locator('#secLiveQuery').fill('AAPL');await page.locator('#secLiveSearch').click();await page.waitForFunction(()=>!document.getElementById('secLiveApply').disabled);
   assert.deepEqual(calls,['search','reports']);assert.equal(await page.locator('#secReport').isVisible(),true);
   await page.locator('#secLiveApply').click();await page.waitForFunction(()=>document.getElementById('secLiveApply').textContent==='Confirmar importación'&&!document.getElementById('secLiveApply').disabled);
   assert.equal(await page.locator('#ebit').inputValue(),original);
   page.once('dialog',d=>d.dismiss());await page.locator('#secLiveApply').click();assert.equal(await page.locator('#ebit').inputValue(),original);
   page.once('dialog',d=>d.accept());await page.locator('#secLiveApply').click();await page.waitForFunction(()=>document.getElementById('ebit').value==='133050');
   assert.equal(await page.locator(mode==='ebitda'?'#da':'#tax').inputValue(),'');assert.match(await page.locator('.intro .tag').innerText(),/SEC dinámicos/);
   assert.equal(await page.locator('#secUndo').isVisible(),true);
   assert.match(await page.locator('#secSummary').innerText(),/Pendientes/);
   await page.locator('#ebit').fill('123');await page.locator('#secSources summary').click();assert.match(await page.locator('#secFields').innerText(),/Editado manualmente/);
   await page.locator('[data-field="ebit"]').click();assert.equal(await page.locator('#ebit').inputValue(),'133050');
   await page.locator('#secUndo').click();assert.equal(await page.locator('#ebit').inputValue(),original);
   assert.equal(await page.locator('#secUndo').isVisible(),false);
   // Simulated delayed response cannot overwrite edited data or enable stale confirmation.
   delay=true;await page.locator('#secLiveApply').click();await page.waitForFunction(()=>document.getElementById('secStatus').textContent==='Consultando SEC…');
   for(let i=0;i<100&&!release;i++)await new Promise(r=>setTimeout(r,10));assert.ok(release);
   await page.locator('#ebit').fill('123');release();delay=false;await page.waitForTimeout(100);
   assert.equal(await page.locator('#ebit').inputValue(),'123');assert.equal(await page.locator('#secLivePreview').isVisible(),false);assert.equal(await page.locator('#secLiveApply').innerText(),'Importar datos');
   disabled=true;await page.locator('#secLiveSearch').click();await page.waitForFunction(()=>document.getElementById('secStatus').textContent.includes('no disponible'));
   assert.equal(await page.locator('#ebit').inputValue(),'123');
   assert.equal(await page.locator('#secLiveApply').isDisabled(),true);
   await page.close();console.log('SEC ACCOUNT BROWSER '+mode+' ok');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
