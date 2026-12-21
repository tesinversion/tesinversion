// Browser regression with mocked same-origin service and session; no SEC or Supabase calls.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const host='https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const report={cik:'320193',form:'10-K',accession:'0000320193-25-000079',end:'2025-09-27',filed:'2025-10-31',url:'https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/aapl-20250927.htm',amendments:[]};
const first={...report,accession:'0000320193-23-000106',end:'2023-09-30',filed:'2023-11-03',url:'https://www.sec.gov/Archives/edgar/data/320193/000032019323000106/aapl-20230930.htm'};
// Synthetic newer filing tests sorting; not a claim about the real 2026 filing.
const newer={...report,accession:'0000320193-26-000099',end:'2026-09-26',filed:'2026-10-30',url:'https://www.sec.gov/Archives/edgar/data/320193/000032019326000099/aapl-20260926.htm'};
const fact=(value,tag,r=report)=>({state:'imported',value,original:value,unit:'USD',scale:'millones',tag,end:r.end,accession:r.accession,source:r.url});
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const mode of ['ebitda','roic','posicion-financiera','beneficio-neto','cagr','working-capital']){
   const key=({ 'posicion-financiera':'cash',cagr:'final','working-capital':'sales'})[mode]||'ebit',amount=({'posicion-financiera':35934,cagr:416161,'working-capital':416161})[mode]||133050;
   const pending=({ebitda:'da',roic:'tax','posicion-financiera':'short','beneficio-neto':'interestNet'})[mode];
   const page=await browser.newPage();let calls=[],disabled=false,delay=false,release,used=false;const quota=()=>({limit:3,remaining:used?0:3,status:used?'daily_limit':'available',reset_at:new Date(Date.now()+86400000).toISOString()});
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
     if(action==='status')json={enabled:true,quota:quota()};
     else if(action==='catalog')json={companies:[{cik:'0000320193',ticker:'AAPL',name:'Apple Inc.'},{cik:'0000789019',ticker:'MSFT',name:'Microsoft Corporation'},{cik:'0000000001',ticker:'APP',name:'App Example Inc.'}]};
     else if(action==='reports')json={cik:'0000320193',reports:['cagr','working-capital'].includes(mode)?[report,first,newer]:[report,newer]};
     else if(action==='import'){assert.equal(route.request().method(),'POST');if(used)return route.fulfill({status:429,json:{code:'account_daily_limit',error:'Has utilizado tu importación de hoy.',quota:quota()}});if(delay)await new Promise(r=>release=r);const missing={state:'review',value:null,reason:'Pendiente'};const map={
       ebitda:{revenue:fact(416161,'Revenue'),ebit:fact(133050,'OperatingIncomeLoss'),da:missing},
       roic:{ebit:fact(133050,'OperatingIncomeLoss'),equity:fact(73733,'StockholdersEquity'),invest:fact(18763,'MarketableSecuritiesCurrent'),short:missing,long:missing,tax:missing},
       'posicion-financiera':{short:missing,long:missing,cash:fact(35934,'Cash'),securities:fact(18763,'MarketableSecuritiesCurrent')},
       'beneficio-neto':{revenue:fact(416161,'Revenue'),ebit:fact(133050,'OperatingIncomeLoss'),interestNet:missing,tax:fact(10000,'IncomeTaxExpenseBenefit'),da:missing,reported:missing},
       cagr:{initial:fact(383285,'Revenue',first),final:fact(416161,'Revenue')},
       'working-capital':{inventory:fact(5718,'InventoryNet'),receivables:fact(39777,'AccountsReceivableNetCurrent'),payables:fact(69860,'AccountsPayableCurrent'),deferredRevenue:fact(9055,'ContractWithCustomerLiabilityCurrent'),sales:fact(416161,'Revenue')}
      };if(mode==='cagr')assert.equal(u.searchParams.get('startAccession'),first.accession);
      used=true;json={calculator:mode,company:'Apple Inc.',report,unit:'USD',scale:'millones',quota:quota(),fields:map[mode],...(mode==='cagr'?{startReport:first,metric:'Ingresos'}:{}),...(mode==='working-capital'?{history:[{calculator:mode,company:'Apple Inc.',report:first,unit:'USD',scale:'millones',fields:{inventory:fact(6331,'InventoryNet',first),receivables:fact(29508,'AccountsReceivableNetCurrent',first),payables:fact(62611,'AccountsPayableCurrent',first),deferredRevenue:fact(8061,'ContractWithCustomerLiabilityCurrent',first),sales:{...fact(383285,'Revenue',first),start:'2022-09-25'}},cost:{...fact(214137,'CostOfRevenue',first),start:'2022-09-25'}},{calculator:mode,company:'Apple Inc.',report,unit:'USD',scale:'millones',fields:map[mode],cost:missing}]}:{})};}

     else return route.fulfill({status:400,json:{}});
     return route.fulfill({json});
    }
    let name=u.pathname.slice(1);if(!name||name.endsWith('/'))name+='index.html';
    if(!fs.existsSync(name)||!fs.statSync(name).isFile())return route.fulfill({status:404,body:''});
    return route.fulfill({path:path.resolve(name)});
   });
   await page.goto(host+'/calculadoras/'+mode+'/');
   const original=await page.locator('#'+key).inputValue();
   await page.locator('#secTab').click();await page.waitForFunction(()=>document.getElementById('secQuotaText')?.textContent==='3 de 3 disponibles');assert.deepEqual(calls,['status']);
   assert.equal(await page.locator('#secQuery,#secApply,#secLive,#secLiveCompany,#secLiveSearch').count(),0);
   assert.equal(await page.locator('#secUndo').isVisible(),false);
   const query=page.locator('#secLiveQuery');await query.fill('App');await page.locator('#secLiveSuggestions [role="option"]').filter({hasText:'Apple Inc.'}).waitFor({state:'visible'});assert.deepEqual(calls,['status','catalog']);assert.equal(await query.getAttribute('aria-expanded'),'true');assert.equal(await page.locator('#secLiveReport').isDisabled(),true);
   await query.fill('AAP');await page.waitForFunction(()=>document.querySelectorAll('#secLiveSuggestions [role="option"]').length===1);await query.fill('AAPL');await page.waitForFunction(()=>document.querySelector('#secLiveSuggestions [role="option"]')?.textContent.includes('AAPL'));assert.deepEqual(calls,['status','catalog']);
   await query.press('Escape');assert.equal(await page.locator('#secLiveSuggestions').isVisible(),false);await query.press('ArrowDown');await page.locator('#secLiveSuggestions [role="option"]').waitFor({state:'visible'});
   if(mode==='ebitda'){await query.press('ArrowDown');assert.equal(await query.getAttribute('aria-activedescendant'),'secLiveOption-0');await query.press('Enter');}else{await page.locator('#secLiveSuggestions [role="option"]').filter({hasText:'Apple Inc.'}).click();}
   assert.equal(await query.inputValue(),'AAPL · Apple Inc.');assert.equal(await page.locator('#secLiveSuggestions').isVisible(),false);await page.waitForFunction(()=>!document.getElementById('secLiveReport').disabled);assert.match(await page.locator('#secLiveReport option').nth(1).innerText(),/FY 2026.*Más reciente/);if(mode==='cagr'){await page.locator('#secLiveStart').selectOption(first.accession);}await page.locator('#secLiveReport').selectOption(report.accession);await page.waitForFunction(()=>!document.getElementById('secLiveApply').disabled);
   assert.deepEqual(calls,['status','catalog','reports']);assert.equal(await page.locator('#secReport').isVisible(),true);assert.match(await page.locator('#secReport').innerText(),/Cierre: 2025-09-27 · Presentado: 2025-10-31/);if(mode==='cagr')assert.match(await page.locator('#secReport').innerText(),/Cierre: 2023-09-30 · Presentado: 2023-11-03/);
   await page.locator('#secLiveApply').click();await page.waitForFunction(()=>document.getElementById('secLiveApply').textContent==='Confirmar importación'&&!document.getElementById('secLiveApply').disabled);
   assert.equal(await page.locator('#'+key).inputValue(),original);assert.equal(await page.locator('#secQuotaText').innerText(),'0 de 3 disponibles');
   page.once('dialog',d=>d.dismiss());await page.locator('#secLiveApply').click();assert.equal(await page.locator('#'+key).inputValue(),original);
   page.once('dialog',d=>d.accept());await page.locator('#secLiveApply').click();await page.waitForFunction(({k,v})=>document.getElementById(k).value===String(v),{k:key,v:amount});
   if(mode==='working-capital'){await page.locator('#wc-clear-history').click();await page.locator('#wc-save-year').click();const before=calls.filter(x=>x==='import').length;await page.locator('#wc-new-year').fill('2023');await page.locator('#wc-add-year').click();await page.waitForFunction(()=>document.querySelectorAll('#wc-history-rows tr').length===2);const row=page.locator('#wc-history-rows tr').first();assert.equal(await row.locator('[data-key="year"]').inputValue(),'2023');assert.equal(await row.locator('[data-key="inventory"]').inputValue(),'6331');assert.equal(await row.locator('[data-key="cost"]').inputValue(),'214137');assert.equal(await row.locator('[data-key="deferredRevenue"]').inputValue(),'8061');assert.equal(await row.locator('a').getAttribute('href'),first.url);assert.equal(calls.filter(x=>x==='import').length,before);}
   if(pending)assert.equal(await page.locator('#'+pending).inputValue(),'');if(mode==='cagr'){assert.equal(await page.locator('#startYear').inputValue(),'2023');assert.equal(await page.locator('#endYear').inputValue(),'2025');assert.equal(await page.locator('#initial').inputValue(),'383285');assert.equal(await page.locator('#metric').inputValue(),'Ingresos');}assert.match(await page.locator('.intro .tag').innerText(),/SEC dinámicos/);
   assert.equal(await page.locator('#secUndo').isVisible(),true);
   if(pending)assert.match(await page.locator('#secSummary').innerText(),/Pendientes/);
   await page.locator('#'+key).fill('123');assert.match(await page.locator('#ai-origin-label').innerText(),/SEC con cambios manuales/);await page.locator('#ai-result-origin button').click();assert.ok(await page.locator('#secSources').evaluate(el=>el.open));assert.match(await page.locator('#secFields').innerText(),/Editado manualmente/);
   await page.locator('[data-field="'+key+'"]').click();assert.equal(await page.locator('#'+key).inputValue(),String(amount));
   await page.locator('#secUndo').click();assert.equal(await page.locator('#'+key).inputValue(),original);
   assert.equal(await page.locator('#secUndo').isVisible(),false);
   assert.equal(await page.locator('#secLiveApply').isDisabled(),true);assert.equal(await page.locator('#secLiveApply').innerText(),'Límite diario alcanzado');
   // Simulate a renewed quota on a later day; delayed response still cannot overwrite edits.
   used=false;await page.locator('#manualTab').click();await page.locator('#secTab').click();await page.waitForFunction(()=>document.getElementById('secQuotaText')?.textContent==='3 de 3 disponibles');
   delay=true;await page.locator('#secLiveApply').click();await page.waitForFunction(()=>document.getElementById('secStatus').textContent==='Consultando SEC…');
   for(let i=0;i<100&&!release;i++)await new Promise(r=>setTimeout(r,10));assert.ok(release);
   await page.locator('#'+key).fill('123');release();delay=false;await page.waitForTimeout(100);
   assert.equal(await page.locator('#'+key).inputValue(),'123');assert.equal(await page.locator('#secLivePreview').isVisible(),false);assert.equal(await page.locator('#secLiveApply').innerText(),'Límite diario alcanzado');
   disabled=true;await query.fill('AAPL');await page.locator('#secLiveSuggestions [role="option"]').filter({hasText:'Apple Inc.'}).click();await page.waitForFunction(()=>document.getElementById('secStatus').textContent.includes('no disponible'));
   assert.equal(await page.locator('#'+key).inputValue(),'123');
   assert.equal(await page.locator('#secLiveApply').isDisabled(),true);
   if(mode==='working-capital'){disabled=false;used=true;const imports=calls.filter(x=>x==='import').length;await page.reload();await page.locator('#wc-clear-history').click();await page.locator('#company').fill('Apple Inc.');await page.locator('#wc-new-year').fill('2023');await page.locator('#wc-add-year').click();await page.waitForFunction(()=>document.querySelectorAll('#wc-history-rows tr').length===1);assert.equal(await page.locator('#wc-history-rows tr [data-key="inventory"]').inputValue(),'6331');assert.equal(calls.filter(x=>x==='import').length,imports);}
   await page.close();console.log('SEC ACCOUNT BROWSER '+mode+' ok');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
