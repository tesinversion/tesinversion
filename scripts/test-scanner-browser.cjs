// Isolated browser regression, no actual SEC or Supabase calls.
const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const host='https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const cik='0000000123',rawCik='123';
const report=(y)=>({form:'10-K',cik:rawCik,accession:'0000000123-'+String(y).slice(2)+'-000001',end:y+'-12-31',filed:(y+1)+'-02-01',url:'https://www.sec.gov/Archives/edgar/data/123/0000000123'+String(y).slice(2)+'000001/test-'+y+'.htm',amendments:[]});
function row(y,values){const r=report(y);return {end:r.end,report:r,fields:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v===null?{state:'review',value:null,reason:'Pendiente de prueba',hints:[{label:'Deuda financiera corriente'}]}:{state:'imported',value:v,original:v,unit:'USD',scale:'millones',tag:k,accession:r.accession,end:r.end,source:r.url}]))};}
const profile={schema:'scanner-annual-v1',company:{cik:rawCik,name:'Example Company',tickers:['TEST'],sic:'3571'},currency:'USD',scale:'millones',eligibility:'eligible',years:[row(2025,{revenue:100,ebit:20,netIncome:10,cash:25,equity:40,marketable:5,debtCP:null,debtLP:null,capexPPE:8}),row(2024,{revenue:90,ebit:-10,netIncome:-5}),row(2023,{revenue:80,ebit:0,netIncome:2}),row(2022,{revenue:70,ebit:null,netIncome:2})],metrics:{margin:{value:999},netMargin:{value:999},cagr:{value:999}}};
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage();let malformed=false,calls=[];
 await page.route('**/*',async route=>{const u=new URL(route.request().url());
 if(u.origin==='https://cdahthwehsffvvpjmery.supabase.co'&&u.pathname.endsWith('/scanner-preview')){
 const action=route.request().postDataJSON().action;calls.push(action);let data;
 if(action==='catalog')data={companies:[{cik,ticker:'TEST',name:'Example Company'}]};
 else if(action==='scanner'){data=JSON.parse(JSON.stringify(profile));if(malformed)data.years[0].fields.revenue.source='https://www.sec.gov/Archives/edgar/data/456/another.htm';}
 else if(action==='segments')data={end:profile.years[0].end,accession:profile.years[0].report.accession,views:[{axis:'ProductOrServiceAxis',axisLabel:'Productos y servicios',basis:'net_sales',base:90,method:'xbrl',items:[{label:'Producto A',value:60},{label:'Producto B',value:30}]},{axis:'StatementGeographicalAxis',axisLabel:'Regiones geográficas',basis:'revenue',base:100,method:'xbrl',items:[{label:'Región A',value:80},{label:'Región B',value:20}]}]};else throw Error(action);
 return route.fulfill({headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},json:{mode:'live-preview',data}});}
 if(u.origin!==host)return route.abort();
 if(u.pathname==='/assets/account-nav.js')return route.fulfill({contentType:'application/javascript',body:"window.AIAccountSession={getClient:async()=>({auth:{getSession:async()=>({data:{session:{access_token:'mock.test.token'}}})}})};"});
 let file=u.pathname.slice(1);if(!file||file.endsWith('/'))file+='index.html';return fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:path.resolve(file)}):route.fulfill({status:404,body:''});
 });
 await page.goto(host+'/escaner/?ticker=TEST');
 await page.locator('#scanner-report .atlas-title').waitFor();await page.locator('.atlas-segment-views figure').nth(1).waitFor();assert.equal(await page.locator('.atlas-segment-views figure').count(),2);assert.match(await page.locator('.atlas-segment-views figure').first().innerText(),/ventas netas/);assert.match(await page.locator('.atlas-segment-views figure').nth(1).innerText(),/ingresos totales/);
 assert.match(await page.locator('#scanner-report .atlas-kpis').innerText(),/20%/);assert.doesNotMatch(await page.locator('#scanner-report .atlas-kpis').innerText(),/999/);
 assert.equal(await page.locator('#scanner-report .atlas-series-track.atlas-signed i[data-sign="negative"]').count()>=1,true);
 const negative=await page.locator('#scanner-report .atlas-series-track.atlas-signed i[data-sign="negative"]').first().evaluate(e=>({left:parseFloat(e.style.left),width:parseFloat(e.style.width)}));assert.ok(negative.width>0&&Math.abs(negative.left+negative.width-50)<1e-8);
 assert.equal(await page.locator('#scanner-report .atlas-series-track.atlas-signed i[data-sign="zero"]').count()>=1,true);
 assert.equal(await page.locator('#scanner-report .atlas-series-track.atlas-missing i').count(),0);
 const diag=page.getByText('Ver cobertura y origen de los datos',{exact:true});await diag.click();assert.match(await page.locator('#scanner-report').innerText(),/partidas de esta tabla verificadas/);assert.match(await page.locator('#scanner-report').innerText(),/Posibles partidas para revisar: Deuda financiera corriente/);assert.match(await page.locator('#scanner-report').innerText(),/Beneficio neto atribuible/);
 await page.setViewportSize({width:375,height:812});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 malformed=true;await page.reload();await page.getByText('La procedencia de las cifras principales requiere revisión. No se mostrarán resultados incompatibles.',{exact:true}).waitFor();assert.equal(await page.locator('#scanner-report').isVisible(),false);
 console.log('SCANNER: signed, zero and missing bars; verified ratios, traceability, invalid source rejection and mobile passed');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
