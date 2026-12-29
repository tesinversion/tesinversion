// Isolated browser regression, no actual SEC or Supabase calls.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const host='https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const cik='0000000123',rawCik='123';
const report=(y)=>({form:'10-K',cik:rawCik,accession:'0000000123-'+String(y).slice(2)+'-000001',end:y+'-12-31',filed:(y+1)+'-02-01',url:'https://www.sec.gov/Archives/edgar/data/123/0000000123'+String(y).slice(2)+'000001/test-'+y+'.htm',amendments:[]});
function row(y,values){const r=report(y);return {end:r.end,report:r,fields:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v===null?{state:'review',value:null,reason:'Pendiente de prueba',hints:[{label:'Deuda financiera corriente'}]}:{state:'imported',value:v,original:v,unit:'USD',scale:'millones',tag:k==='netIncomeDiluted'?'NetIncomeLossAvailableToCommonStockholdersDiluted':k,start:['revenue','ebit','netIncome','netIncomeDiluted','tax','pretax','cost','da','interestNet','capexTotal'].includes(k)?y+'-01-01':null,accession:r.accession,end:r.end,source:r.url}]))};}
const profile={schema:'scanner-annual-v1',company:{cik:rawCik,name:'Example Company',tickers:['TEST'],sic:'3571'},currency:'USD',scale:'millones',eligibility:'eligible',years:[row(2025,{revenue:100,ebit:20,netIncome:10,netIncomeDiluted:10,cash:25,equity:40,marketable:5,debtCP:10,debtLP:12,tax:5,pretax:20,capexTotal:10,capexPPE:8,capexIntangibles:2,dividendsTotal:3,inventory:10,receivables:15,payables:30,deferredRevenue:2,cost:60,da:4,interestNet:1}),row(2024,{revenue:90,ebit:-10,netIncome:-5,netIncomeDiluted:-5,inventory:9,receivables:12,payables:25,deferredRevenue:1,cost:55}),row(2023,{revenue:80,ebit:0,netIncome:2,netIncomeDiluted:2}),row(2022,{revenue:70,ebit:null,netIncome:2,netIncomeDiluted:2})],metrics:{margin:{value:999},netMargin:{value:999},cagr:{value:999}}};
profile.years[0].fields.da.statement='cash-flow-operating';profile.years[0].fields.interestNet.statement='income-statement';
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage();let admin=true,signedOut=false,malformed=false,incomplete=false,noSegments=false,partial=false,catalogDown=false,openingCase='',calls=[],logoRequests=[];
 await page.route('**/*',async route=>{const u=new URL(route.request().url());
 if(u.origin==='https://cdahthwehsffvvpjmery.supabase.co'&&u.pathname.endsWith('/scanner-preview')){
 const action=route.request().postDataJSON().action;calls.push(action);let data;
 if(action==='catalog'&&catalogDown)return route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},json:{code:'upstream_denied'}});if(action==='catalog')data={companies:[{cik,ticker:'TEST',name:'Example Company'},{cik:'0001058090',ticker:'CMG',name:'CHIPOTLE MEXICAN GRILL INC'}]};
 else if(action==='scanner'&&route.request().postDataJSON().cik==='0001058090'){const backup=JSON.parse(fs.readFileSync('supabase/functions/scanner-preview/verified-backup.json','utf8')).profiles['0001058090'];data={...backup.profile,dataOrigin:'verified-backup',capturedAt:backup.capturedAt};}else if(action==='scanner'){data=JSON.parse(JSON.stringify(profile));if(openingCase){
 data.years=[2025,2024,2023,2022,2021].map(y=>row(y,{revenue:100,ebit:20,netIncome:10,netIncomeDiluted:10,tax:5,da:4,capexTotal:10,interestNet:1,inventory:10,receivables:15,payables:30,deferredRevenue:2,cost:60}));
 for(const r of data.years){r.fields.da.statement='cash-flow-operating';r.fields.interestNet.statement='income-statement';}
 if(openingCase!=='missing')data.wcOpening=row(2020,{inventory:8,receivables:15,payables:30,deferredRevenue:2});
 if(openingCase==='wrong')data.wcOpening.report.cik='999';
 }if(incomplete){data.years[0].fields.inventory={state:'review',value:null};data.years[0].fields.tax.start='2024-01-01';data.years[0].fields.debtCP={state:'review',value:null};}if(partial){data.eligibility='review';data.reason='EBIT pendiente';data.years[0].fields.ebit={state:'review',value:null};data.years[0].fields.marketable={state:'review',value:null,reason:'No se encontró una partida compatible en USD en este 10-K.'};}if(malformed)data.years[0].fields.revenue.source='https://www.sec.gov/Archives/edgar/data/456/another.htm';}
 else if(action==='segments')data=noSegments?{views:[]}:{end:profile.years[0].end,accession:profile.years[0].report.accession,views:[{axis:'ProductOrServiceAxis',axisLabel:'Productos y servicios',basis:'net_sales',base:90,method:'xbrl',items:[{label:'Producto A',value:60},{label:'Producto B',value:30}]},{axis:'StatementGeographicalAxis',axisLabel:'Regiones geográficas',basis:'revenue',base:100,method:'xbrl',items:[{label:'Región A',value:80},{label:'Región B',value:20}]}]};else throw Error(action);
 return route.fulfill({headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},json:{mode:'live-preview',data}});}
 if(u.origin==='https://logoapi.sh'){logoRequests.push(u.pathname+u.search);if(u.pathname==='/icon/chipotle.com.svg'||(u.pathname==='/ticker/TEST.svg'&&!u.search&&!incomplete))return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="12" fill="red"/></svg>'});return route.fulfill({status:404,body:''});}
 if(u.origin!==host)return route.abort();
 if(u.pathname==='/data/sec-company-catalog.json'){const backup=JSON.parse(fs.readFileSync('supabase/functions/scanner-preview/verified-backup.json','utf8'));
 const extra=Object.values(backup.profiles).filter(x=>x.ticker!=='CMG').map(x=>({cik:String(x.profile.company.cik).padStart(10,'0'),ticker:x.ticker,name:x.profile.company.name}));
 const companies=[...extra,{cik,ticker:'TEST',name:'Example Company'},{cik:'0001058090',ticker:'CMG',name:'CHIPOTLE MEXICAN GRILL INC'},...Array.from({length:4998},(_,i)=>({cik:String(i+10000).padStart(10,'0'),ticker:'ZZ'+i,name:'Synthetic Issuer '+i}))];return route.fulfill({json:{source:'https://www.sec.gov/files/company_tickers.json',capturedAt:'2026-12-15T00:00:00Z',count:companies.length,companies}});}
 if(u.pathname==='/assets/account-nav.js')return route.fulfill({contentType:'application/javascript',body:signedOut?"window.AIAccountSession={getClient:async()=>({auth:{getSession:async()=>({data:{session:null}})}})};":"window.AIAccountSession={getClient:async()=>({auth:{getUser:async()=>({data:{user:{app_metadata:{scanner_admin:"+admin+"}}}}),getSession:async()=>({data:{session:{access_token:'mock.test.token'}}})}})};"});
 let file=u.pathname.slice(1);if(!file||file.endsWith('/'))file+='index.html';return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:path.resolve(file)}):route.fulfill({status:404,body:''});
 });
 await page.goto(host+'/escaner/?ticker=TEST');
 await page.locator('#scanner-report .atlas-title').waitFor().catch(async e=>{throw Error(String(e)+'; status: '+await page.locator('#scanner-form').innerText()+'; requests: '+calls.join(','));});await page.locator('#scanner-report .atlas-company-title .atlas-ticker-mark img:not([hidden])').waitFor();assert.match(await page.locator('#scanner-report .atlas-company-title .atlas-ticker-mark img').getAttribute('src'),/logoapi\.sh\/ticker\/TEST\.svg$/);assert.ok(logoRequests.includes('/ticker/TEST.svg?fallback=404'));assert.ok(logoRequests.includes('/ticker/TEST.svg'));await page.locator('.atlas-segment-views figure').nth(1).waitFor();assert.equal(await page.locator('.atlas-segment-views figure').count(),2);assert.match(await page.locator('.atlas-segment-views figure').first().innerText(),/ventas netas/);assert.match(await page.locator('.atlas-segment-views figure').nth(1).innerText(),/ingresos totales/);
 assert.match(await page.locator('#scanner-report .atlas-kpis').innerText(),/20%/);assert.doesNotMatch(await page.locator('#scanner-report .atlas-kpis').innerText(),/999/);const pillars=page.locator('.atlas-pillar-grid .atlas-pillar');assert.match(await pillars.nth(1).innerText(),/5\/5/);assert.match(await pillars.nth(3).innerText(),/5\/5/);assert.match(await pillars.nth(3).innerText(),/-0,40x/);assert.match(await pillars.nth(2).innerText(),/Datos pendientes/);assert.match(await page.locator('.atlas-pillar-average').innerText(),/2 de 4 pilares/);assert.equal(await pillars.nth(2).locator('[data-pending]').count(),1);assert.match(await page.locator('.atlas-grid').innerText(),/Capital invertido: 57 M USD/);const wc=page.locator('#eficiencia-operativa');assert.match(await wc.innerText(),/WC negativo/);assert.match(await wc.innerText(),/-7%/);assert.match(await wc.innerText(),/Impacto teórico en caja: \+2 M USD/);assert.match(await wc.innerText(),/días/);assert.match(await wc.innerText(),/Ingresos diferidos/);assert.match(await page.locator('#conversion-fcf').innerText(),/180%/);const ft=page.locator('#fcf-calculation-template');await ft.locator('summary').click();assert.match(await ft.innerText(),/CAPEX de mantenimiento/);assert.match(await ft.innerText(),/Variación WC/);assert.match(await ft.locator('tr').filter({hasText:'Free Cash Flow'}).last().innerText(),/18/);await wc.locator('summary').click();assert.equal(await wc.locator('tbody tr').count(),4);assert.match(await wc.locator('tbody tr').last().innerText(),/2025.*10.*15.*30/);assert.equal(calls.filter(x=>x==='scanner').length,1);
 assert.equal(await page.locator('#scanner-report .atlas-series-track.atlas-signed i[data-sign="negative"]').count()>=1,true);
 const negative=await page.locator('#scanner-report .atlas-series-track.atlas-signed i[data-sign="negative"]').first().evaluate(e=>({left:parseFloat(e.style.left),width:parseFloat(e.style.width)}));assert.ok(negative.width>0&&Math.abs(negative.left+negative.width-50)<1e-8);
 assert.equal(await page.locator('#scanner-report .atlas-series-track.atlas-signed i[data-sign="zero"]').count()>=1,true);
 assert.equal(await page.locator('#scanner-report .atlas-series-track.atlas-missing i').count(),0);
 const hero=page.locator('#scanner-report .atlas-hero-copy');
 assert.match(await hero.innerText(),/31\/12\/2025/);
 assert.match(await hero.innerText(),/10-K presentado el 01\/02\/2026/);
 assert.equal(await hero.locator('a[href*="sec.gov"]').getAttribute('href'),profile.years[0].report.url);
 assert.match(await hero.innerText(),/Respuesta recibida el .* UTC/);
 await hero.locator('a[href="#scanner-coverage"]').click();
 assert.equal(await page.locator('#scanner-coverage').evaluate(d=>d.open),true);
 await page.locator('#scanner-coverage summary').click();
 assert.match(await page.locator('#reinversion-capex').innerText(),/CAPEX total · M USD/);
 assert.match(await page.locator('#reinversion-capex').innerText(),/desglose ya está incluido/);
 assert.match(await page.locator('#retorno-accionista').innerText(),/Dividendos pagados · total/);
 const diag=page.getByText('Ver cobertura y origen de los datos',{exact:true});await diag.click();assert.match(await page.locator('#scanner-report').innerText(),/partidas de esta tabla verificadas/);assert.match(await page.locator('#scanner-report').innerText(),/Caja neta\s+8/);assert.match(await page.locator('#scanner-report').innerText(),/Beneficio neto reportado · diluido/);
 await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 incomplete=true;noSegments=true;await page.reload();await page.locator('.atlas-pillar-grid .atlas-pillar').nth(1).waitFor();await page.waitForFunction(()=>{const img=document.querySelector('#scanner-report .atlas-company-title .atlas-ticker-mark img');return img&&img.hidden&&img.complete&&img.getAttribute('src')?.endsWith('/ticker/TEST.svg');});assert.equal(await page.locator('#scanner-report .atlas-company-title .atlas-ticker-mark span').innerText(),'TEST');assert.equal(await page.locator('.atlas-pillar-grid .atlas-pillar').nth(1).locator('[data-pending]').count(),1);assert.equal(await page.locator('.atlas-pillar-grid .atlas-pillar').nth(3).locator('[data-pending]').count(),1);assert.match(await page.locator('#eficiencia-operativa').innerText(),/Falta verificar inventarios/);assert.match(await page.locator('.atlas-grid > section').first().innerText(),/Ingresos totales/);incomplete=false;noSegments=true;partial=true;await page.reload();await page.locator('#scanner-report .atlas-title').waitFor();assert.match(await hero.innerText(),/pendiente/);assert.match(await page.locator('.atlas-assumption').innerText(),/Inversiones CP: 0 M/);assert.match(await page.locator('.atlas-grid').innerText(),/0 supuesto · revisar/);assert.match(await page.locator('.atlas-pillar-average').innerText(),/0 de 4 pilares/);partial=false;noSegments=false;malformed=true;await page.reload();await page.getByText('La procedencia de las cifras principales requiere revisión. No se mostrarán resultados incompatibles.',{exact:true}).waitFor();assert.equal(await page.locator('#scanner-report').isVisible(),false);
 malformed=false;
 for(const mode of ['valid','missing','wrong']){
  openingCase=mode;await page.reload();await page.locator('#scanner-report .atlas-title').waitFor();
  const result=await page.locator('.atlas-pillar-grid .atlas-pillar').nth(2).innerText();
  if(mode==='valid'){
   assert.match(result,/156%.*5 años/);assert.match(await page.locator('#conversion-fcf').innerText(),/Saldo inicial de WC.*2020-12-31/);
   await page.locator('#eficiencia-operativa summary').click();assert.equal(await page.locator('#eficiencia-operativa tbody tr').count(),5);
  }else assert.match(result,/Datos pendientes/);
 }
 openingCase='';
 catalogDown=true;await page.goto(host+'/escaner/');await page.locator('#scanner-form input').fill('Chipotle mexicano');await page.locator('.scanner-result').filter({hasText:'CMG'}).waitFor();assert.equal(await page.locator('.scanner-result').filter({hasText:'CMG'}).count(),1);await page.locator('.scanner-result').filter({hasText:'CMG'}).click();await page.locator('#scanner-report .atlas-title').waitFor();assert.match(await page.locator('#scanner-report').innerText(),/Respaldo verificado con informes SEC/);assert.match(await hero.innerText(),/Respaldo guardado el .* UTC/);assert.match(await page.locator('#scanner-report').innerText(),/69,4%/);assert.match(await page.locator('#scanner-report').innerText(),/0 confirmado/);await page.locator('#scanner-report .atlas-company-title .atlas-ticker-mark img:not([hidden])').waitFor();assert.match(await page.locator('#scanner-report .atlas-company-title .atlas-ticker-mark img').getAttribute('src'),/logoapi\.sh\/icon\/chipotle\.com\.svg$/);assert.ok(logoRequests.includes('/ticker/CMG.svg?fallback=404'));assert.ok(logoRequests.includes('/icon/chipotle.com.svg'));
 admin=false;catalogDown=false;malformed=false;
await page.goto(host+'/escaner/?ticker=TEST');
await page.locator('#scanner-report .atlas-title').waitFor();
assert.equal(await page.locator('#scanner-coverage').count(),0);
assert.doesNotMatch(await hero.innerText(),/Respuesta recibida|partidas verificadas|Revisar partidas/);
 await page.locator('#scanner-report .atlas-title').evaluate(el=>el.textContent='International Manufacturing & Technology Holdings Corporation');
 for(const width of [320,375,850,1366]){
  await page.setViewportSize({width,height:812});
  assert.ok(await page.locator('.atlas-hero').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 }
signedOut=true;
 for(const ticker of ['COST','AAPL','MSFT','META','WMT','NKE','TGT','CMG']){
  await page.goto(host+'/escaner/?ticker='+ticker);
  const wc=page.locator('#eficiencia-operativa');
  if(['MSFT','META'].includes(ticker)){assert.equal(await wc.count(),0);assert.match(await page.locator('.atlas-hero-copy').innerText(),/Respaldo guardado/);continue;}
  await wc.waitFor();
  for(const width of [1322,375]){
   await page.setViewportSize({width,height:812});
   assert.equal(await wc.locator('.atlas-wc-grid > :not(.atlas-wc-chart)').count(),0);
   if(await wc.locator('.atlas-wc-grid').count())assert.ok(await wc.locator('.atlas-wc-grid').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.ok(await wc.locator('.atlas-wc-chart').evaluateAll(cards=>cards.every(el=>el.querySelector('.atlas-series-track:not(.atlas-missing) i'))));
   const header=page.locator('.atlas-hero');
   assert.ok(await header.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.ok(await header.locator('.atlas-pillar-meter').evaluateAll(ms=>ms.length===4&&ms.every(m=>m.offsetWidth>m.offsetHeight)));
   if(width>1000)assert.ok(await header.locator('.atlas-pillar-panel').evaluate(el=>el.offsetHeight<230));
   if(ticker==='TGT'){
   const growth=page.locator('.atlas-pillar').first();
   assert.equal(await growth.locator('[data-zero]').count(),1);assert.equal(await growth.locator('strong').innerText(),'0/5');
   assert.match(await growth.innerText(),/-0,3%/);
   assert.match(await page.locator('.atlas-growth-note').innerText(),/bajaron.*2022.*2026/);
   assert.equal(await page.locator('#scanner-coverage').count(),0);
  }

  }
  if(ticker==='COST'||ticker==='TGT'){
   assert.doesNotMatch(await wc.innerText(),/Working Capital provisional|Cuentas por cobrar agregadas/i);
   assert.match(await wc.innerText(),/Falta verificar|Working Capital/);
  }
  assert.match(await wc.innerText(),/Working Capital/);
  assert.match(await page.locator('.atlas-hero-copy').innerText(),/Respaldo guardado/);
  if(await wc.locator('.atlas-wc-kpis').count()){const kpis=await wc.locator('.atlas-wc-kpis').innerText();if(!/Working Capital/.test(kpis)){assert.match(kpis,/CCC/);assert.match(await wc.innerText(),/Falta verificar/);}}
 }
 console.log('PUBLIC BACKUPS OK 8');
 console.log('SCANNER: signed, zero and missing bars; verified ratios, traceability, invalid source rejection and mobile passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
