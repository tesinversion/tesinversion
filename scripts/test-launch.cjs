const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
fs.mkdirSync('launch-shots',{recursive:true});
// Test inputs are confined to CI; no demo data is exposed by the website.
const manualFixtures={
 'roic':{company:'Empresa de prueba',year:2025,ebit:200,tax:25,equity:500,short:50,long:120,invest:70},
 'ebitda':{company:'Empresa de prueba',year:2025,revenue:200,ebit:80,da:20},
 'posicion-financiera':{company:'Empresa de prueba',year:2025,short:20,long:40,cash:100,securities:10},
 'cagr':{company:'Empresa de prueba',metric:'Ingresos',initial:100,final:150,startYear:2023,endYear:2025},
 'working-capital':{company:'Empresa de prueba',year:2025,inventory:20,receivables:10,payables:5,sales:200,deferredRevenue:1},
 'free-cash-flow':{company:'Empresa de prueba',year:2025,ebit:100,da:20,total:30,interest:-5,tax:20,reportedNetIncome:80}
};
async function fillManual(page,slug){
 for(const [id,value] of Object.entries(manualFixtures[slug]))await page.locator('#'+id).fill(String(value));
 if(slug==='free-cash-flow')await page.locator('#wc-mode').selectOption('no');
}

const fail=(...x)=>{process.exitCode=1;console.error(...x)};
const dir='public-launch',routes=[...fs.readFileSync(dir+'/sitemap.xml','utf8').matchAll(/<loc>https:\/\/tesinversion.com([^<]+)/g)].map(m=>m[1]);
const server=http.createServer((req,res)=>{let p=new URL(req.url,'http://localhost').pathname;if(p.endsWith('/'))p+='index.html';let file=dir+p;if(!fs.existsSync(file)){res.writeHead(404);res.end();return}res.setHeader('Content-Type',({'.html':'text/html; charset=UTF-8','.js':'application/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp'})[path.extname(p)]||'text/plain');res.end(fs.readFileSync(file))}).listen(0,'127.0.0.1',async()=>{
const base='http://127.0.0.1:'+server.address().port,b=await chromium.launch({});
try{
for(let width of [375,1366,320]){
let page=await b.newPage({viewport:{width,height:900}}),route;
await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
page.on('pageerror',e=>fail('ERROR',route,e.message.slice(0,120)));page.on('response',r=>{if(r.status()===404)fail('404',r.url())});
for(route of routes){
 await page.goto(base+route);
 if(width===375){
  const problems=await page.evaluate(route=>{
   const expected='https://tesinversion.com'+route,errors=[];
   const meta=k=>{const nodes=document.querySelectorAll('meta[property="'+k+'"],meta[name="'+k+'"]');if(nodes.length!==1||!nodes[0].content)errors.push(k);return nodes[0]?.content};
   if(document.querySelectorAll('link[rel=canonical]').length!==1||document.querySelector('link[rel=canonical]').href!==expected||meta('og:url')!==expected)errors.push('canonical');
   if(meta('robots')!=='noindex,nofollow')errors.push('preview');
   if(meta('og:title')!==meta('twitter:title')||meta('description')!==meta('og:description')||meta('twitter:description')!==meta('description'))errors.push('texto');
   if(meta('og:image')!=='https://tesinversion.com/assets/logo-ai.png'||meta('twitter:image')!==meta('og:image'))errors.push('imagen');
   for(const el of document.querySelectorAll('script[type="application/ld+json"]'))JSON.parse(el.textContent);
   return errors;
  },route);
  if(problems.length)fail('SEO',route,problems);
 }
 if(await page.locator('[data-cookie="reject"]:visible').count())await page.locator('[data-cookie="reject"]:visible').first().click();
 let a=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.querySelectorAll('h1').length,links:[...document.links].filter(x=>x.origin===location.origin).map(x=>x.pathname),warn:document.body.innerText.match(/.{0,25}(?:vista de prueba|próximamente|borrador|esta versión admite|todavía no interpreta|consumo de cupo|escáner|iniciar sesión|importar SEC|premium|Mariana,|prueba privada).{0,40}/ig),buttons:[...document.querySelectorAll('button')].filter(e=>e.offsetWidth).map(x=>x.innerText).slice(0,8)}));
 let bad=a.links.filter(l=>!routes.includes(l));if(a.w>width||(a.h!==1&&route!=='/diccionario/')||bad.length||a.warn?.some(x=>!x.includes('Mariana,')))fail(width,route,a.w,a.h,[...new Set(bad)].slice(0,6),a.warn?.slice(0,3));
 const clipping=await page.evaluate(()=>[...document.querySelectorAll('h1,h2,h3,p,button,a,label,summary')].filter(el=>el.clientWidth>10&&el.scrollWidth-el.clientWidth>4&&getComputedStyle(el).overflowX==='hidden').map(el=>el.innerText.trim().slice(0,45)).filter(Boolean));
 if(clipping.length)console.log('CLIP',width,route,clipping.slice(0,4));
 if(width!==320)await page.screenshot({path:'launch-shots/page'+width+'-'+routes.indexOf(route)+'.png',fullPage:true,animations:'disabled'});
}
await page.goto(base+'/');
if(width<=375){await page.locator('.ai-menu-toggle').click({timeout:3000});if(!await page.locator('.ai-site-nav a[href="/diccionario/"]').isVisible())fail('menu');}
// Check the real FCF calculation, incomplete WC and CSV import in the public build.
await page.goto(base+'/calculadoras/free-cash-flow/');
if((await page.locator('#fcf-result').textContent())!=='—'||await page.locator('#company').inputValue()!=='')fail('FCF inicial sin ejemplo');
if(!await page.locator('#tus-datos').isVisible()||!await page.locator('#resultados').isVisible())fail('FCF plantilla común');
if(await page.locator('#importBox').isVisible())fail('FCF importación visible inicialmente');
await page.locator('#importTab').click();
if(!await page.locator('#importBox').isVisible()||!(await page.locator('#importTab').getAttribute('aria-pressed')==='true'))fail('FCF pestaña CSV');
await page.locator('#manualTab').click();
if(await page.locator('#importBox').isVisible())fail('FCF pestaña manual');
await fillManual(page,'free-cash-flow');
if((await page.locator('#fcf-result').textContent())!=='75')fail('FCF manual');
if((await page.locator('#conversion-result').textContent())!=='93,75 %')fail('FCF conversion reported');
await page.locator('#reportedNetIncome').fill('');
if((await page.locator('#conversion-result').textContent())!=='—'||(await page.locator('#fcf-result').textContent())!=='75')fail('FCF missing reported income');
if(await page.locator('#delta-block').isVisible())fail('FCF WC no aplicable visible');
await page.locator('#wc-mode').selectOption('yes');
if(!await page.locator('#wc-fields').isVisible()||!await page.locator('#delta-block').isVisible())fail('FCF WC aplicable oculto');
if((await page.locator('#fcf-result').textContent())!=='—')fail('FCF missing WC');
await page.locator('#fcf-csv').setInputFiles({name:'fcf.csv',mimeType:'text/csv',buffer:Buffer.from('campo,valor\nebit,100\nda,20\ntotal,30\ninterest,-5\ntax,20\nreportedNetIncome,80\nscale,1000000\nwithWC,0\nreportedSplit,0\n')});
await page.waitForFunction(()=>document.getElementById('fcf-result').textContent==='75');
await page.locator('#company').fill('Empresa de prueba CSV');
await page.locator('#year').fill('2025');
await page.locator('#ai-report-add').click();
if(!await page.locator('#ai-report-status').textContent().then(x=>x.includes('añadido')||x.includes('actualizado')))fail('FCF basket');
await page.goto(base+'/calculadoras/');
if(!await page.locator('#ai-report-list').innerText().then(x=>x.includes('Free Cash Flow')))fail('FCF consolidated');
for(const r of routes.filter(x=>/^\/calculadoras\/.+\/$/.test(x))){
 await page.goto(base+r);
 if(await page.locator('#secTab:visible,#secBox:visible').count())fail('SEC',r);
 const button=page.locator('#ai-report-download');
 if(await page.locator('#company').inputValue()!=='')fail('Empresa de ejemplo precargada',r);
 if(await button.isEnabled())fail('PDF disponible sin cifras',r);
 if(r.includes('working-capital')&&await page.locator('#wc-history-rows tr').count())fail('Histórico precargado',r);
 if(await page.locator('#reset,#fcf-example,#wc-add-year').count())fail('Control de ejemplo',r);
 if(/cargar ejemplo|cargar año de apple|cifras de ejemplo/i.test(await page.locator('main').innerText()))fail('Texto de ejemplo',r);
 const slug=r.split('/')[2];
 await page.locator('#importTab').click();
 const [csvFile]=await Promise.all([page.waitForEvent('download',{timeout:15000}),page.locator(slug==='free-cash-flow'?'#fcf-csv-template':'#download').click({timeout:5000})]);
 const rows=fs.readFileSync(await csvFile.path(),'utf8').trim().split(/\r?\n/);
 if(rows.shift()!=='campo,valor'||rows.some(row=>{const [k,v]=row.split(',');return !['scale','withWC','reportedSplit'].includes(k)&&v!=='';}))fail('Plantilla CSV con datos',r);
 console.log('CSV vacío',width,r);
 await page.locator('#manualTab').click();
 await fillManual(page,slug);
 if(await button.isEnabled({timeout:2500})){
 const download=page.waitForEvent('download',{timeout:5000});await button.click({timeout:3000});
 const pdf=await download;if(!pdf.suggestedFilename().endsWith('.pdf'))fail('PDF',r);else console.log('PDF',width,r);
 }else fail('PDF disabled',r);
}
await page.goto(base+'/diccionario/?q=capital');
if(!await page.locator('body').innerText().then(x=>/capital/i.test(x)))fail('diccionario');
await page.goto(base+'/diccionario/#term=roic');
await page.locator('#term-roic').waitFor({state:'visible',timeout:5000});
if(await page.locator('#ai-cookie-banner').isVisible())fail('preferencia no conservada');
await page.locator('.ai-cookie-manage').first().click({timeout:3000});
await page.locator('#ai-cookie-settings [data-cookie=reject]').click({timeout:3000});
for(const level of ['basico','intermedio','avanzado']){
 await page.goto(base+'/diccionario/#test-'+level);
 await page.locator('.quiz-question-card').first().waitFor({state:'visible',timeout:5000});
 if(await page.locator('.quiz-question-card').count()!==5)fail('test',level);
}
await page.goto(base+'/contacto/');
if(!await page.locator('#contact-send').isEnabled()||!await page.locator('a[href="mailto:info@tesinversion.com"]').count())fail('contacto');
await page.locator('.ai-cookie-manage').first().click({timeout:3000});
if(!await page.locator('#ai-cookie-settings').isVisible())fail('cookies');
await page.close();console.log('checked',width,routes.length)
}
// Serve only the local candidate under the public hostname. Stub every external request.
const probe=await b.newPage();
let analytics=0;
await probe.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(u.hostname==='tesinversion.com')return route.fulfill({response:await probe.request.get(base+u.pathname)});
 if(u.hostname==='www.googletagmanager.com')analytics++;
 return route.fulfill({status:200,contentType:'application/javascript',body:''});
});
const origin='https://tesinversion.com';
await probe.goto(origin+'/');
if(analytics)fail('medición previa');
await probe.click('#ai-cookie-banner [data-cookie=accept]',{timeout:4000});
await probe.waitForLoadState('networkidle');
if(analytics!==1)fail('aceptación',analytics);
await probe.click('a.ai-cookie-manage[href="/privacidad/"]',{timeout:4000});
await probe.waitForURL(origin+'/privacidad/',{timeout:4000});
await probe.goto(origin+'/contacto/');
if(await probe.locator('script[src*="googletagmanager"]').count()||!await probe.locator('#contacto-form a[href="/privacidad/"]').count())fail('privacidad contacto');
await probe.goto(origin+'/diccionario/?q=privacidad-prueba');
if(await probe.locator('script[src*="googletagmanager"]').count())fail('privacidad diccionario');
await probe.goto(origin+'/?q=privacidad-prueba');
const config=await probe.evaluate(()=>Array.from(window.dataLayer||[]).find(x=>x[0]==='config')?.[2]);
if(config?.page_location!==origin+'/'||config?.page_referrer?.includes('?'))fail('URL analítica sin búsqueda', config);
await probe.goto(origin+'/');
await probe.evaluate(()=>document.cookie='_ga=test; Path=/');
await probe.click('button.ai-cookie-manage');
await probe.click('#ai-cookie-settings [data-cookie=reject]');
if(await probe.evaluate(()=>document.cookie.includes('_ga=')||document.querySelector('script[src*="googletagmanager"]')!==null))fail('retirada');
await probe.evaluate(()=>{localStorage.setItem('ai-cookie-consent-v1',JSON.stringify({version:1,analytics:true,at:Date.now()-181*86400000}));document.dispatchEvent(new Event('visibilitychange'))});
if(!await probe.isVisible('#ai-cookie-banner'))fail('vencimiento');
await probe.close();
}finally{await b.close();server.close()}
});