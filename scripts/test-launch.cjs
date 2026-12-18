const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');
fs.mkdirSync('launch-shots',{recursive:true});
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
 if(await page.locator('[data-cookie="reject"]:visible').count())await page.locator('[data-cookie="reject"]:visible').first().click();
 let a=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.querySelectorAll('h1').length,links:[...document.links].filter(x=>x.origin===location.origin).map(x=>x.pathname),warn:document.body.innerText.match(/.{0,25}(?:vista de prueba|próximamente|borrador|escáner|iniciar sesión|importar SEC|premium|Mariana,|prueba privada).{0,40}/ig),buttons:[...document.querySelectorAll('button')].filter(e=>e.offsetWidth).map(x=>x.innerText).slice(0,8)}));
 let bad=a.links.filter(l=>!routes.includes(l));if(a.w>width||(a.h!==1&&route!=='/diccionario/')||bad.length||a.warn?.some(x=>!x.includes('Mariana,')))fail(width,route,a.w,a.h,[...new Set(bad)].slice(0,6),a.warn?.slice(0,3));
 const clipping=await page.evaluate(()=>[...document.querySelectorAll('h1,h2,h3,p,button,a,label,summary')].filter(el=>el.clientWidth>10&&el.scrollWidth-el.clientWidth>4&&getComputedStyle(el).overflowX==='hidden').map(el=>el.innerText.trim().slice(0,45)).filter(Boolean));
 if(clipping.length)console.log('CLIP',width,route,clipping.slice(0,4));
 if(width!==320)await page.screenshot({path:'launch-shots/page'+width+'-'+routes.indexOf(route)+'.png',fullPage:true,animations:'disabled'});
}
await page.goto(base+'/');
if(width<=375){await page.locator('.ai-menu-toggle').click({timeout:3000});if(!await page.locator('.ai-site-nav a[href="/diccionario/"]').isVisible())fail('menu');}
for(const r of routes.filter(x=>/^\/calculadoras\/.+\/$/.test(x))){
 await page.goto(base+r);
 if(await page.locator('#secTab:visible,#secBox:visible').count())fail('SEC',r);
 const button=page.locator('#ai-report-download');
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
}finally{await b.close();server.close()}
});