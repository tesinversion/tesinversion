'use strict';
const routes=__ROUTES__;
const fixtures={
 per:[{marketPrice:100,eps0:5,targetPER:25,eps1:6,eps2:7,eps3:8,eps4:9,eps5:10},{'per-value':125,'actual-per':20,'forward-5':10,'price-5':250}],
 roic:[{year:2025,ebit:200,tax:25,equity:500,short:50,long:120,invest:70},{roic:25,nopat:150}],
 ebitda:[{year:2025,revenue:200,ebit:80,da:20},{ebitda:100,ebitdaMargin:50,ebitMargin:40}],
 'posicion-financiera':[{year:2025,short:20,long:40,cash:100,securities:10},{net:50,debt:60,liquid:110}],
 cagr:[{metric:'Ingresos',initial:100,final:150,startYear:2023,endYear:2025},{cagr:22.47,totalGrowth:50}],
 'working-capital':[{year:2025,inventory:20,receivables:10,payables:5,sales:200,deferredRevenue:1},{wc:24,ratio:12}],
 'free-cash-flow':[{year:2025,ebit:100,da:20,total:30,interest:-5,tax:20,reportedNetIncome:80,'wc-mode':'no'},{'fcf-result':75,'conversion-result':93.75}]
};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const by=id=>document.getElementById(id);
const visible=e=>e&&e.getClientRects().length>0&&e.ownerDocument.defaultView.getComputedStyle(e).visibility!=='hidden';
function num(s){return Number(s.trim().replace(/[^0-9.,−-]/g,'').replace(/\./g,'').replace(',','.').replace('−','-'))}
async function inspect(route,width){
 const frame=document.createElement('iframe');frame.title='Diagnóstico '+route+' '+width;frame.style.width=width+'px';
 const errors=[],warnings=[],start=performance.now();let duration=null,bytes=null,ttfb=null;
 const check=(ok,msg)=>{if(!ok)errors.push(msg)};
 try{
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Tiempo agotado')),18000);frame.onload=()=>{clearTimeout(timer);resolve()};frame.src=route;document.body.append(frame)});
  const d=frame.contentDocument,w=frame.contentWindow;
  await pause(120);
  const reject=d.querySelector('[data-cookie="reject"]');if(visible(reject))reject.click();
  await pause(80);
  const get=id=>d.getElementById(id);
  const set=(id,val)=>{const el=get(id);if(!el)throw Error('Campo ausente '+id);el.value=String(val);el.dispatchEvent(new w.Event('input',{bubbles:true}));el.dispatchEvent(new w.Event('change',{bubbles:true}))};
  const result=(id,expected)=>{const el=get(id),actual=el?num(el.textContent):NaN;check(Number.isFinite(actual)&&Math.abs(actual-expected)<0.025,id+' esperado '+expected+' / '+(el?.textContent||'ausente'))};
  check(w.innerWidth===width,'Marco '+w.innerWidth+' px');
  check(d.documentElement.scrollWidth<=w.innerWidth+1,'Desbordamiento '+d.documentElement.scrollWidth+' px');
  const h1=[...d.querySelectorAll('h1')].filter(visible);check(h1.length===1,'H1 visible: '+h1.length);
  check(d.documentElement.lang==='es','Idioma');
  check(!!d.querySelector('a.ai-skip-link'), 'Enlace saltar contenido');
  for(const el of d.querySelectorAll('input:not([type=hidden]),select,textarea')){
   if(!visible(el)||el.closest('[aria-hidden=true]'))continue;
   if(!(el.labels?.length||el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')||el.title))errors.push('Campo sin etiqueta: '+(el.id||el.name||el.tagName));
  }
  for(const img of d.querySelectorAll('img'))if(visible(img)&&!img.hasAttribute('alt'))errors.push('Imagen sin alt');
  for(const el of d.querySelectorAll('button,a[href]'))if(visible(el)&&!el.textContent.trim()&&!el.getAttribute('aria-label')&&!el.getAttribute('aria-labelledby')&&!el.title&&!el.querySelector('img[alt]:not([alt=""])'))warnings.push('Control sin texto: '+(el.id||el.className));
  for(const el of d.querySelectorAll('a[href^="/"]')){const path=new URL(el.href).pathname;if(!routes.includes(path)&&!path.startsWith('/assets/'))errors.push('Ruta interna '+path)}
  if(width<=375){const toggle=d.querySelector('.ai-menu-toggle');if(visible(toggle)){toggle.click();check(visible(d.querySelector('.ai-site-nav a[href="/diccionario/"]')),'Menú móvil no abre');toggle.click()}}
  if(route==='/'){
    set('home-per-eps',5);set('home-per-multiple',25);set('home-per-growth',10);result('home-per-today',125);result('home-per-future',201.31);
  }
  if(route==='/calculadoras/')check(d.querySelector('.ai-catalog-card')?.getAttribute('href')==='/calculadoras/per/','PER no primero');
  if(route==='/diccionario/'){check(!!get('dictionary-calculators-title'),'Enlaces calculadoras');check(!!get('searchInput'),'Buscador');set('searchInput','PER');await pause(100);check(d.body.textContent.includes('P/E'),'PER en buscador')}
  const slug=route.split('/')[2];
  if(fixtures[slug]){
   const [fields,expected]=fixtures[slug];check(!get('company')?.value,'Empresa precargada');
   check(!!d.querySelector('.ai-source-guide'),'Guía de cifras ausente');
   check(get('ai-report-download')?.disabled,'PDF inicial habilitado');
   check(!d.querySelector('input[type=file],#importTab,#fcf-example'),'Importación o ejemplo visible');
   set('company','Empresa de prueba');Object.entries(fields).forEach(([id,val])=>set(id,val));await pause(250);Object.entries(expected).forEach(([id,val])=>result(id,val));
   check(!get('ai-report-download')?.disabled,'PDF no habilitado al calcular');
   let pdf=null;const original=w.URL.createObjectURL;w.URL.createObjectURL=function(blob){if(blob?.type==='application/pdf')pdf=blob;return original.call(this,blob)};d.addEventListener('click',e=>{if(e.target.closest('a[download]'))e.preventDefault()},true);get('ai-report-download')?.click();await pause(80);check(pdf&&pdf.size>1000&&await pdf.slice(0,5).text()==='%PDF-','PDF real no generado');w.URL.createObjectURL=original;
   if(slug==='per'){get('eps-mode-growth').click();set('eps-growth',10);result('price-5',201.31);get('eps-mode-manual').click();result('price-5',250);set('eps3',-1);check(get('price-3').textContent.trim()==='—','EPS negativo admite valoración')}
   if(slug==='free-cash-flow'){set('reportedNetIncome','');check(get('conversion-result').textContent.trim()==='—','Conversión sin beneficio');set('wc-mode','yes');check(get('fcf-result').textContent.trim()==='—','FCF sin WC completo')}
  }
  const nav=w.performance.getEntriesByType('navigation')[0];duration=Math.round(nav?.duration||performance.now()-start);ttfb=Math.round(nav?.responseStart||0);bytes=w.performance.getEntriesByType('resource').reduce((s,e)=>s+(e.transferSize||0),nav?.transferSize||0);
 }catch(e){errors.push(e.message)}
 finally{frame.remove()}
 return {route,width,errors:[...new Set(errors)],warnings:[...new Set(warnings)],duration,ttfb,bytes};
}
by('run').onclick=async()=>{
 by('run').disabled=true;by('rows').replaceChildren();by('summary').textContent='';const results=[];
 const selected=by('scope').value==='calculators'?routes.filter(x=>/^\/calculadoras\/.+\/$/.test(x)):routes;
 for(const route of selected){
  const measured=await Promise.all([320,375,1366].map(width=>inspect(route,width)));
  for(const item of measured){results.push(item);const tr=document.createElement('tr');for(const value of [item.route,item.width,item.errors.length?'FALLO: '+item.errors.join(' | '):'OK'+(item.warnings.length?' · '+item.warnings.join(' | '):''),item.duration??'—']){const td=document.createElement('td');td.textContent=value;tr.append(td)}tr.className=item.errors.length?'fail':'pass';by('rows').append(tr)}
  by('progress').textContent=results.length+' / '+selected.length*3+' comprobaciones';
 }
 const failed=results.filter(x=>x.errors.length),times=results.map(x=>x.duration).filter(Number.isFinite).sort((a,b)=>a-b);
 by('summary').textContent=JSON.stringify({total:results.length,passed:results.length-failed.length,failed:failed.map(x=>({route:x.route,width:x.width,errors:x.errors})),warnings:results.filter(x=>x.warnings.length).map(x=>({route:x.route,width:x.width,warnings:x.warnings})),medianLoadMs:times[Math.floor(times.length/2)],maxLoadMs:times.at(-1),results:results.map(({route,width,duration,ttfb,bytes})=>({route,width,duration,ttfb,bytes}))},null,2);
 by('progress').textContent='Finalizado: '+(results.length-failed.length)+' / '+results.length+' correctas';by('run').disabled=false;
};