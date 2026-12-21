/* Scanner preview: historical samples and authenticated server-side SEC queries. */
(()=>{'use strict';
const $=id=>document.getElementById(id),q=$('scanner-query'),list=$('scanner-results'),status=$('scanner-status'),report=$('scanner-report');
const ferrari={ticker:'RACE',name:'Ferrari N.V.',kind:'editorial',aliases:'ferrari race',url:'/escaner/?ticker=RACE'};
let cache=null,generation=0,timer=null;const landing=$('scanner-landing');
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const num=v=>finite(v)?new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(v):'—';
function sourceURL(entry){try{const r=entry.report,cik=String(r.cik??'').replace(/^0+/,''),accession=r.accession;if(!/^\d{1,10}$/.test(cik)||!/^\d{10}-\d{2}-\d{6}$/.test(accession)||r.form!=='10-K')return null;const prefix='/Archives/edgar/data/'+cik+'/'+accession.replace(/-/g,'')+'/',u=new URL(r.url);return u.protocol==='https:'&&u.hostname==='www.sec.gov'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.startsWith(prefix)&&/^[A-Za-z0-9_.-]+\.htm[l]?$/.test(u.pathname.slice(prefix.length))?u.href:null}catch{return null}}
function get(field,entry){const f=entry?.fields?.[field],r=entry?.report,src=sourceURL(entry);return f?.state==='imported'&&finite(f.value)&&f.original===f.value&&f.unit==='USD'&&f.scale==='millones'&&f.accession===r?.accession&&f.end===r?.end&&(!entry.end||entry.end===r?.end)&&src&&f.source===src&&!r?.amendments?.length&&typeof f.tag==='string'&&f.tag.trim()?f.value:null;}
function catalog(s){return [ferrari,...(Array.isArray(s?.companies)?s.companies:[]).filter(x=>x.ebitda?.report?.form==='10-K'&&x.roic?.report?.accession===x.ebitda.report.accession&&x.roic?.unit==='USD'&&x.ebitda?.unit==='USD'&&sourceURL(x.ebitda)).map(x=>({ticker:x.ticker,name:x.ebitda.company,kind:'snapshot',data:x,aliases:x.ticker==='META'?'facebook meta':x.ticker==='MSFT'?'microsoft':x.ticker==='AAPL'?'apple':''}))]}
async function load(){if(!cache)cache=Promise.resolve().then(()=>catalog(JSON.parse($('scanner-snapshot').textContent))).catch(()=>{cache=null;throw Error('No se pudo leer la muestra histórica.');});return cache}
function clear(){landing.hidden=false;list.hidden=true;list.replaceChildren();report.hidden=true;report.replaceChildren()}
const SHELL="<div class=\"atlas-hero\"><div class=\"atlas-hero-copy\">[[ hero ]]</div><aside class=\"atlas-pillar-panel\" aria-labelledby=\"pilares-title\">[[ pillars ]]</aside></div><details class=\"atlas-details atlas-pillar-methodology\" id=\"pilares-metodo\">[[ method ]]</details><div class=\"atlas-kpis\">[[ kpis ]]</div><div class=\"atlas-grid\"><section class=\"atlas-card atlas-dark\"><h2>¿De dónde vienen sus ingresos?</h2>[[ s0 ]]</section><section class=\"atlas-card atlas-dark\"><h2>De los ingresos al beneficio operativo</h2>[[ s1 ]]</section><section class=\"atlas-card\"><h2>Evolución de ingresos y EBIT</h2>[[ s2 ]]</section><section class=\"atlas-card\"><h2>¿Qué tan rentable es?</h2>[[ s3 ]]</section><section class=\"atlas-card\"><h2>Deuda y efectivo</h2>[[ s4 ]]</section>[[ wc ]]<section class=\"atlas-card atlas-full\"><h2>Flujo de caja libre</h2>[[ s5 ]]</section><section class=\"atlas-card atlas-full\" id=\"conversion-fcf\"><h2>¿Cuánto del beneficio se convierte en efectivo?</h2>[[ s6 ]]</section><section class=\"atlas-card\" id=\"reinversion-capex\"><h2>¿Cuánto invierte en su negocio?</h2>[[ s7 ]]</section><section class=\"atlas-card\" id=\"retorno-accionista\"><h2>¿Cuánto devuelve a sus accionistas?</h2>[[ s8 ]]</section><section class=\"atlas-card atlas-full\"><h2>¿Qué nos dicen estas cifras?</h2>[[ s9 ]]</section></div><p class=\"atlas-disclaimer\">[[ disclaimer ]]</p>";
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const theme=t=>({RACE:'ferrari',MSFT:'microsoft',AAPL:'apple',META:'meta',NVDA:'nvidia',WMT:'walmart',COST:'costco'}[t]||'default');
const note=s=>'<p class="atlas-note">'+escapeHTML(s)+'</p>';
const sub=s=>'<p class="atlas-sub">'+escapeHTML(s)+'</p>';
const money=v=>finite(v)?num(v)+' M USD':'—';
const pct=v=>finite(v)?num(v)+'%':'—';
const kpi=(l,v,m)=>'<div class="atlas-kpi"><small>'+escapeHTML(l)+'</small><strong>'+escapeHTML(v)+'</strong><small>'+escapeHTML(m)+'</small></div>';
// Signed series share one zero baseline and one scale. Missing values are not zero.
function bar(year,v,max,suffix='',color='var(--atlas-series)',signed=false){
 const ok=finite(v),split=signed||(ok&&v<0),scale=finite(max)&&max>0?max:1,amount=ok?Math.min(1,Math.abs(v)/scale)*(split?50:100):0;
 const left=split?(ok&&v<0?50-amount:50):0;
 const cls='atlas-track atlas-series-track'+(split?' atlas-signed':'')+(!ok?' atlas-missing':'');
 const paint=ok?'<i data-sign="'+(v<0?'negative':v>0?'positive':'zero')+'" style="left:'+left+'%;width:'+amount+'%;background:'+(v<0?'#B85656':color)+'"></i>':'';
 return '<div class="atlas-bars"><div class="atlas-chart-row"><span>'+escapeHTML(year)+'</span><div class="'+cls+'" aria-hidden="true">'+paint+'</div><strong>'+escapeHTML(ok?num(v)+suffix:'—')+'</strong></div></div>';
}
function barSeries(rows,year,value,suffix='',color='var(--atlas-series)',minimum=1){
 const values=rows.map(value),signed=values.some(v=>finite(v)&&v<0),max=Math.max(minimum,...values.map(v=>finite(v)?Math.abs(v):0));
 return rows.map((row,i)=>bar(year(row),values[i],max,suffix,color,signed)).join('');
}
function generic(company){
 const entry=company.data.ebitda,balance=company.data.roic,rev=get('revenue',entry),ebit=get('ebit',entry),equity=get('equity',balance),cash=get('cash',balance),margin=finite(rev)&&rev>0&&finite(ebit)?ebit/rev*100:null,year=entry.report.end.slice(0,4),url=sourceURL(entry),src=url?'<a class="atlas-source" href="'+escapeHTML(url)+'">Fuente: informe 10-K original.</a>':'';
 const name=({MSFT:'Microsoft',AAPL:'Apple',META:'Meta'})[company.ticker]||company.name;
 const s={hero:'<a class="atlas-source" href="/escaner/">← Buscar otra empresa</a><p class="atlas-meta">Escáner · '+escapeHTML(company.ticker)+' · Cierre fiscal del '+fiscalDate(entry.report.end)+'</p><div class="atlas-company-title"><span class="atlas-ticker-mark" aria-hidden="true">'+escapeHTML(company.ticker)+'</span><h1 class="atlas-title">'+escapeHTML(name)+'</h1></div><p class="atlas-lead">'+escapeHTML(company.name)+'</p><p class="atlas-meta">Cifras en millones de USD · Muestra histórica parcial</p>',
 pillars:'<div class="atlas-pillar-heading"><div><h2 id="pilares-title">Pilares del negocio</h2><span>'+escapeHTML(year)+'</span></div><div class="atlas-pillar-average"><small>Promedio</small><div><strong>—</strong><span> / 5</span></div></div></div><div class="atlas-pillar-grid">'+['Crecimiento','Rentabilidad','Conversión FCF','Salud financiera'].map(l=>'<div class="atlas-pillar"><span class="atlas-pillar-label">'+l+'</span><div class="atlas-pillar-meter" data-pending role="img" aria-label="'+l+': no disponible"><i aria-hidden="true"></i></div><strong>—</strong><small>Sin datos</small></div>').join('')+'</div><button type="button" class="atlas-pillar-method">Cómo se calcula · escala 0–5</button>',
 method:'<summary>Metodología de los pilares del negocio</summary>'+note('Cada dimensión pesa 25%. Si falta alguna puntuación no se calcula el promedio. FCF propio pendiente.'),
 kpis:kpi('Ingresos',money(rev),year)+kpi('Margen operativo',pct(margin),year)+kpi('Beneficio neto','—','Pendiente')+kpi('FCF','—','Metodología pendiente'),
 s0:note('Distribución de ingresos por categorías o segmentos pendiente de extracción.')+src,
 s1:note('Ingresos: '+money(rev)+' · EBIT: '+money(ebit))+src,
 s2:sub('Ingresos · M USD')+bar(year,rev,rev)+sub('EBIT · M USD')+bar(year,ebit,ebit,'','#288c80')+note('Un solo ejercicio disponible; no se infiere una tendencia.')+src,
 s3:sub('Margen operativo')+bar(year,margin,100,'%','#288c80')+sub('ROIC')+note('Pendiente de conciliar deuda, valores negociables y tasa efectiva.')+src,
 s4:'<div class="atlas-table-wrap"><table class="atlas-table"><thead><tr><th scope="col">M USD</th><th scope="col">'+escapeHTML(year)+'</th></tr></thead><tbody>'+[['Deuda financiera','—'],['Efectivo',num(cash)],['Deuda neta','—'],['Patrimonio',num(equity)]].map(([l,v])=>'<tr><th scope="row">'+l+'</th><td>'+escapeHTML(v)+'</td></tr>').join('')+'</tbody></table></div>'+src,
 s5:note('Cálculo pendiente de definir. No se aplica una fórmula provisional.'),
 s6:note('Pendiente de la metodología definitiva del FCF.'),
 s7:sub('CAPEX invertido · M USD')+note('Pendiente de extracción de inversiones tangibles e intangibles.'),
 s8:sub('Dividendos pagados y recompras · M USD')+note('Pendiente de extracción. Porcentajes sobre FCF aplazados.')+sub('Acciones ordinarias medias en circulación')+note('Sin datos suficientes.'),
 s9:'<div class="atlas-insights"><div><h3>Cómo crece</h3><p>Históricos pendientes.</p></div><div><h3>Qué explica su rentabilidad</h3><p>'+escapeHTML('Margen operativo '+pct(margin)+'. Desglose pendiente.')+'</p></div><div><h3>Qué conviene vigilar</h3><p>Completar deuda, flujos y reinversión.</p></div></div>'+src,
 disclaimer:'Muestra histórica parcial. Datos pendientes no estimados. Contenido educativo e informativo.'};
 if(finite(rev)&&rev>0&&finite(ebit)&&ebit>=0&&ebit<=rev){const c=rev-ebit;s.s1='<figure class="atlas-figure"><div class="atlas-stack" aria-hidden="true"><span style="width:'+(c/rev*100)+'%;background:#f5ca80"></span><span style="width:'+(ebit/rev*100)+'%;background:#78e0b4"></span></div><div class="atlas-legend"><div class="atlas-row"><span>Costos y gastos operativos netos</span><strong>'+escapeHTML(money(c))+'</strong></div><div class="atlas-row"><span>Beneficio operativo</span><strong>'+escapeHTML(money(ebit))+'</strong></div></div><figcaption class="atlas-note">Ingresos menos EBIT. Desglose pendiente. '+src+'</figcaption></figure>'}
 return s;
}
// Same financial schema for every issuer. Historical inputs are validation fixtures, not a live SEC feed.
function annualData(ticker){try{return JSON.parse($('scanner-annual-data').textContent).companies[ticker]||null}catch{return null}}
function scoreUp(v,levels){return finite(v)?levels.filter((x,i)=>i===0?v>0:v>=x).length:null}
function scoreDown(v){return finite(v)?[4,3,2,1,0].filter(x=>v<=x).length:null}
function logoMarkup(ticker){
 if(ticker==='MSFT')return '<span class="atlas-ticker-mark" role="img" aria-label="Microsoft"><svg viewBox="0 0 21 21" aria-hidden="true"><path fill="#f25022" d="M0 0h10v10H0z"/><path fill="#7fba00" d="M11 0h10v10H11z"/><path fill="#00a4ef" d="M0 11h10v10H0z"/><path fill="#ffb900" d="M11 11h10v10H11z"/></svg></span>';
 if(ticker==='AAPL')return '<span class="atlas-ticker-mark"><img src="https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg" alt="Apple" referrerpolicy="no-referrer" onerror="this.hidden=true"><span>AAPL</span></span>';
 return null;
}
function enrich(company,s){
 const a=annualData(company.ticker);if(!a||!Array.isArray(a.rows)||!a.rows.length)return s;
 const rows=a.rows,last=rows[rows.length-1],first=rows[0],y=String(last[0]),rev=last[1],ebit=last[2],net=last[3],fmtMoney=v=>finite(v)?num(v)+' M':'—';
 const sources=note('Muestra histórica revisada hasta FY2025 · cifras en millones de USD. ')+a.sources.map((u,i)=>'<a class="atlas-source" href="'+escapeHTML(u)+'">Informe anual '+(a.sources.length===1?'2025':i===0?'2023':'2025')+'</a>').join(' · ');
 const series=(index,label,color)=>sub(label)+barSeries(rows,r=>String(r[0]),r=>r[index],'',color);
 const cagr=rows.length===5&&last[0]-first[0]===4&&first[1]>0&&rev>0?(Math.pow(rev/first[1],1/4)-1)*100:null;
 const margin=rev>0?ebit/rev*100:null;
 const debt=finite(a.debtCP)&&finite(a.debtLP)?a.debtCP+a.debtLP:null;
 const liquid=finite(a.cash)&&finite(a.marketable)?a.cash+a.marketable:null;
 const netDebt=finite(debt)&&finite(liquid)?debt-liquid:null;
 const lev=finite(netDebt)&&ebit>0?netDebt/ebit:null;
 const tax=finite(a.taxExpense)&&a.pretax>0?a.taxExpense/a.pretax:null;
 const capital=finite(debt)&&finite(a.equity)&&finite(a.marketable)?a.equity+debt-a.marketable:null;
 const roic=finite(tax)&&capital>0?ebit*(1-tax)/capital*100:null;
 const vals=[cagr,roic,null,lev],scores=[scoreUp(cagr,[0,3,5,10,15]),scoreUp(roic,[0,5,10,15,20]),null,scoreDown(lev)];
 const labels=['Crecimiento','Rentabilidad','Conversión FCF','Salud financiera'];
 s.pillars='<div class="atlas-pillar-heading"><div><h2 id="pilares-title">Pilares del negocio</h2><span>'+first[0]+'–'+last[0]+'</span></div><div class="atlas-pillar-average"><small>Promedio</small><div><strong>—</strong><span> / 5</span></div></div></div><div class="atlas-pillar-grid">'+labels.map((l,i)=>'<div class="atlas-pillar"><span class="atlas-pillar-label">'+l+'</span><div class="atlas-pillar-meter" '+(scores[i]===null?'data-pending ':'')+'role="img" aria-label="'+l+': '+(scores[i]===null?'no disponible':scores[i]+' de 5')+'">'+(scores[i]===null?'':'<span style="--pillar-fill:'+scores[i]*20+'%;--pillar-tone:'+([.83,1,.63,.88][i])+'"></span>')+'<i aria-hidden="true"></i></div><strong>'+(scores[i]===null?'—':scores[i]+'/5')+'</strong><small>'+(finite(vals[i])?escapeHTML(i===3?vals[i].toFixed(2).replace('.',',')+'x':pct(vals[i])):i===2?'FCF pendiente':'Sin datos')+'</small></div>').join('')+'</div><button type="button" class="atlas-pillar-method">Cómo se calcula · escala 0–5</button>';
 s.method='<summary>Metodología de los pilares del negocio</summary>'+note('Umbrales preliminares: crecimiento (CAGR): >0%, 3%, 5%, 10%, 15%; rentabilidad (ROIC): >0%, 5%, 10%, 15%, 20%; salud financiera (deuda financiera neta de efectivo/EBIT, sin arrendamientos): ≤4x, 3x, 2x, 1x, 0x. No se calcula promedio mientras falte FCF. La definición de salud financiera es provisional y puede diferir de las medidas reportadas de Ferrari.');
 s.hero=s.hero.replace('Muestra histórica parcial','Muestra histórica FY2025').replace('<p class="atlas-lead">'+escapeHTML(company.name)+'</p>','<p class="atlas-lead">'+escapeHTML(a.description||company.name)+'</p>');
 const logo=logoMarkup(company.ticker);if(logo)s.hero=s.hero.replace(/<span class="atlas-ticker-mark"[^>]*>[^<]*<\/span>/,logo);
 s.kpis=kpi('Ingresos',fmtMoney(rev),'USD · '+y)+kpi('Margen operativo',pct(margin),y)+kpi('Beneficio neto',fmtMoney(net),'USD · '+y)+kpi('FCF','—','Metodología pendiente');
 const colors=['var(--atlas-category)','#c5b3f2','#f5ca80','#78e0b4','#f29da9'];
 const stack=(items)=>'<figure class="atlas-figure"><div class="atlas-stack" aria-hidden="true">'+items.map(([l,v],i)=>'<span style="width:'+(v/rev*100)+'%;background:'+colors[i%colors.length]+'"></span>').join('')+'</div><div class="atlas-legend">'+items.map(([l,v],i)=>'<div class="atlas-row"><span><i class="atlas-swatch" style="background:'+colors[i%colors.length]+'"></i>'+escapeHTML(l)+'</span><strong>'+escapeHTML(pct(v/rev*100)+' · '+fmtMoney(v))+'</strong></div>').join('')+'</div></figure>';
 if(Array.isArray(a.segments)&&a.segments.every(x=>finite(x[1])&&x[1]>=0)&&Math.abs(a.segments.reduce((z,x)=>z+x[1],0)-rev)<1)s.s0=stack(a.segments)+note('Categorías de ingresos reportadas por la empresa. USD millones.')+sources;
 if(finite(a.cost)&&rev-a.cost-ebit>=0&&ebit>=0)s.s1=stack([['Costo de ventas',a.cost],['Otros gastos operativos netos',rev-a.cost-ebit],['Beneficio operativo',ebit]])+sources;
 s.s2=series(1,'Ingresos · M USD')+series(2,'EBIT · M USD','#288c80')+note(finite(cagr)?'CAGR de ingresos: '+pct(cagr)+' (cuatro intervalos anuales).':'Histórico de cinco ejercicios pendiente.')+sources;
 s.s3=sub('Margen operativo')+barSeries(rows,r=>String(r[0]),r=>finite(r[1])&&r[1]>0&&finite(r[2])?r[2]/r[1]*100:null,'%','#288c80',100)+sub('ROIC · '+y)+bar(y,roic,Math.max(100,roic||0),'%')+(finite(roic)?note('EBIT: '+num(ebit)+'; tasa efectiva: '+pct(tax*100)+'; patrimonio: '+num(a.equity)+'; deuda CP: '+num(a.debtCP)+'; deuda LP: '+num(a.debtLP)+'; valores negociables CP: '+num(a.marketable)+'; capital invertido: '+num(capital)+' M USD. '+a.marketableNote):note('ROIC pendiente de conciliar.'))+sources;
 if(finite(debt))s.s4='<div class="atlas-table-wrap"><table class="atlas-table"><thead><tr><th scope="col">M USD</th><th scope="col">'+y+'</th></tr></thead><tbody>'+[['Deuda financiera CP',a.debtCP],['Deuda financiera LP',a.debtLP],['Deuda financiera total',debt],['Efectivo',a.cash],['Inversiones CP',a.marketable],['Caja total',liquid],['Posición financiera',netDebt],['Patrimonio',a.equity]].map(([l,v])=>'<tr><th scope="row">'+l+'</th><td>'+num(v)+'</td></tr>').join('')+'</tbody></table></div>'+note('Deuda financiera total menos caja total (efectivo e inversiones CP).')+sources;
 if(rows.some(r=>finite(r[4])))s.s7=series(4,'CAPEX tangible identificado · M USD')+sub('CAPEX tangible / ventas')+barSeries(rows,r=>String(r[0]),r=>finite(r[1])&&r[1]>0&&finite(r[4])?r[4]/r[1]*100:null,'%','var(--atlas-series)',100)+note('Solo inversiones pagadas en propiedad, planta y equipo. Intangibles no desglosados de forma suficiente: no se presenta esta cifra como CAPEX total.')+sources;
 if(rows.some(r=>finite(r[5])&&finite(r[6])))s.s8=series(5,'Dividendos pagados · M USD','#b68c51')+series(6,'Recompras pagadas · M USD')+series(7,'Acciones ordinarias medias · millones','#288c80')+note('Porcentajes sobre FCF pendientes. Recompras brutas y acciones promedio ponderado básico.')+sources;
 s.s9='<div class="atlas-insights"><div><h3>Cómo crece</h3><p>'+escapeHTML(finite(cagr)?'Los ingresos crecieron a una tasa compuesta de '+pct(cagr)+' en el período.':'Serie histórica pendiente.')+'</p></div><div><h3>Qué explica su rentabilidad</h3><p>'+escapeHTML('El margen operativo del último ejercicio fue '+pct(margin)+'.')+'</p></div><div><h3>Qué conviene vigilar</h3><p>Reinversión, deuda y evolución del efectivo. El cálculo del FCF está pendiente.</p></div></div>'+sources;
 s.disclaimer='Muestra histórica de validación hasta FY2025, no son necesariamente los últimos resultados publicados. Datos de informes anuales, cálculo propio de ratios. FCF pendiente. Contenido educativo.';
 return s;
}

// Live data adapter: same approved layout, never substitutes missing values.
// Serialize requests across tabs on this origin. Older browsers queue per tab.
let pendingSEC=Promise.resolve();
function liveCall(params,requestId){
 const run=()=>sendSEC(params,requestId);
 if(navigator.locks?.request)return navigator.locks.request('ai-scanner-sec',run);
 const task=pendingSEC.then(run);
 pendingSEC=task.catch(()=>{});
 return task;
}
async function sendSEC(params,requestId,allowRetry=true){
 if(requestId!==undefined&&requestId!==generation)throw Error('superseded');
 if(!window.AIAccountSession)throw Error('session_required');
 const client=await window.AIAccountSession.getClient();
 const session=await client.auth.getSession();
 if(session.error||!session.data.session)throw Error('session_required');
 if(requestId!==undefined&&requestId!==generation)throw Error('superseded');
 const response=await fetch('https://cdahthwehsffvvpjmery.supabase.co/functions/v1/scanner-preview',{method:'POST',headers:{apikey:'sb_publishable_1ECISQduGZiDnbQXN8w9ew_E5yvE4WV',Authorization:'Bearer '+session.data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify(params),signal:AbortSignal.timeout(45000),cache:'no-store'}).catch(error=>{
  if(error instanceof TypeError&&navigator.onLine!==false&&params.action==='scanner')return null;
  throw error;
 });
 if(!response||response.status===546){
  if(allowRetry&&params.action==='scanner'&&requestId===generation){
   status.textContent='La consulta se interrumpió. Reintentando una vez…';
   await new Promise(resolve=>setTimeout(resolve,1500));
   if(requestId!==generation)throw Error('superseded');
   return sendSEC(params,requestId,false);
  }
  throw Error(response?'worker_limit':'connection_interrupted');
 }
 const body=await response.json();
 if(response.status===429&&body.code==='busy'&&allowRetry&&params.action==='scanner'&&requestId===generation){
  status.textContent='Hay otra consulta en curso. Volveremos a intentarlo en unos segundos…';
  await new Promise(resolve=>setTimeout(resolve,2500+Math.random()*1500));
  return sendSEC(params,requestId,false);
 }
 if(!response.ok)throw Error(body.code|| (response.status===401?'session_required':'sec_unavailable'));
 if(body.mode!=='live-preview'||!body.data)throw Error('sec_unavailable');
 return body.data;
}
function liveError(e){return ({connection_interrupted:'Se interrumpió la conexión con el escáner. Inténtalo más tarde.',worker_limit:'El escáner alcanzó su límite de procesamiento. Inténtalo más tarde.',data_review:'La procedencia de las cifras principales requiere revisión. No se mostrarán resultados incompatibles.',session_required:'Inicia sesión con tu cuenta de prueba para consultar empresas en la SEC.',test_account_only:'Esta cuenta todavía no tiene acceso a la consulta SEC de prueba.',verified_account_required:'Verifica tu correo para continuar.',quota_unavailable:'No pudimos comprobar el cupo de consultas. Inténtalo más tarde.',daily_limit:'Se alcanzó el límite diario de consultas SEC.',busy:'Hay otras consultas en curso. Vuelve a intentarlo.',session_validation:'No se pudo verificar la sesión.',upstream_denied:'La SEC rechazó temporalmente la conexión. La empresa existe en el catálogo, pero no hay un análisis reciente guardado.',upstream_unavailable:'No se pudieron recuperar los informes SEC. La empresa existe en el catálogo; el servicio financiero no está disponible temporalmente.'})[e.message]||'No se pudo completar la consulta SEC. Intenta nuevamente.';}
// Identity is independent of the financial model. Verified logos only.
const brands={CMG:{name:'Chipotle Mexican Grill',domain:'chipotle.com',aliases:['chipotle mexicano','chipotle mexicana','chipotle mexican','chipotle']},TGT:{name:'Target',logo:'https://upload.wikimedia.org/wikipedia/commons/c/c5/Target_Corporation_logo_%28vector%29.svg'},NKE:{name:'Nike',logo:'https://upload.wikimedia.org/wikipedia/commons/a/a6/Logo_NIKE.svg'},WMT:{name:'Walmart',logo:'https://upload.wikimedia.org/wikipedia/commons/6/60/Walmart_spark_%282025%29.svg'},COST:{name:'Costco',logo:'https://upload.wikimedia.org/wikipedia/commons/5/59/Costco_Wholesale_logo_2010-10-26.svg'},MSFT:{name:'Microsoft'},AAPL:{name:'Apple'},META:{name:'Meta'},NVDA:{name:'NVIDIA'},RACE:{name:'Ferrari',logo:'https://www.sec.gov/Archives/edgar/data/1648416/000164841626000024/race-20251231_g25.jpg'},MCO:{name:"Moody’s"},GOOGL:{name:'Alphabet'},GOOG:{name:'Alphabet'}};
function displayName(c){const b=brands[c.ticker];if(b)return b.name;let n=String(c.name||c.ticker).trim().replace(/\s*\/\s*(?:NEW|DE|MD|NV)\s*\/?$/i,'').replace(/[,\s]+(?:INCORPORATED|CORPORATION|CORP\.?|INC\.?|PLC|LTD\.?|LIMITED|CO\.?)$/i,'').trim();if(n===n.toUpperCase())n=n.split(/\s+/).map(w=>w.length<=3?w:w[0]+w.slice(1).toLowerCase()).join(' ');return n||c.ticker;}
// Try a catalog logo, then verified domain (when known), then the provider's automatic favicon/name tile.
// Keep the ticker visible until an image actually loads. No speculative domains.
const logoCache=new Map();
function rememberLogo(url,ok){logoCache.delete(url);logoCache.set(url,{ok,until:Date.now()+(ok?3600000:300000)});if(logoCache.size>128)logoCache.delete(logoCache.keys().next().value);}
function identityMarkup(c){
 const ticker=String(c.ticker||'').toUpperCase(),b=brands[ticker];
 if(ticker==='MSFT')return logoMarkup(ticker);
 if(!/^[A-Z][A-Z0-9.-]{0,9}$/.test(ticker))return '<span class="atlas-ticker-mark" aria-hidden="true">'+escapeHTML(ticker)+'</span>';
 const base='https://logoapi.sh/ticker/'+encodeURIComponent(ticker)+'.svg';
 const urls=[b?.logo,ticker==='AAPL'?'https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg':null,base+'?fallback=404',b?.domain?'https://logoapi.sh/icon/'+b.domain+'.svg':null,base].filter(Boolean);
 return '<span class="atlas-ticker-mark atlas-brand-mark"><img hidden decoding="async" referrerpolicy="no-referrer" data-logo-candidates="'+escapeHTML(JSON.stringify(urls))+'" alt="'+escapeHTML(displayName(c))+'"><span>'+escapeHTML(ticker)+'</span></span>';
}
function hydrateIdentity(root){
 for(const img of root.querySelectorAll('img[data-logo-candidates]')){
  const urls=JSON.parse(img.dataset.logoCandidates);delete img.dataset.logoCandidates;
  const now=Date.now(),active=urls.filter(u=>{const c=logoCache.get(u);return !c||c.until<=now||c.ok;});
  active.sort((a,b)=>Number(Boolean(logoCache.get(b)?.ok&&logoCache.get(b).until>now))-Number(Boolean(logoCache.get(a)?.ok&&logoCache.get(a).until>now)));
  let i=0;function next(){if(!img.isConnected||i>=active.length){img.hidden=true;return;}const url=active[i++];img.onload=()=>{rememberLogo(url,true);if(img.isConnected)img.hidden=false;};img.onerror=()=>{rememberLogo(url,false);img.hidden=true;next();};img.src=url;}
  next();
 }
}
let liveCatalog=null,catalogPending=null;
function catalogRows(d){if(!Array.isArray(d?.companies))throw Error('sec_unavailable');const rows=d.companies.filter(x=>typeof x.ticker==='string'&&typeof x.name==='string'&&/^\d{10}$/.test(x.cik)).map(x=>({...x,kind:'live'}));if(!rows.length)throw Error('sec_unavailable');return rows;}
async function getLiveCatalog(refresh=false){
 if(!refresh&&liveCatalog&&Date.now()-liveCatalog.at<3600000)return liveCatalog.rows;
 if(!catalogPending)catalogPending=(async()=>{
  let d,origin='live';
  if(!refresh)try{const res=await fetch('/data/sec-company-catalog.json',{cache:'no-cache',signal:AbortSignal.timeout(8000)});if(!res.ok)throw Error('catalog');d=await res.json();if(d.source!=='https://www.sec.gov/files/company_tickers.json'||!Number.isFinite(Date.parse(d.capturedAt))||d.count!==d.companies?.length||d.count<5000)throw Error('catalog');origin='snapshot';}catch{d=null;}
  if(!d)d=await liveCall({action:'catalog'});
  const rows=catalogRows(d);liveCatalog={at:Date.now(),rows,origin,capturedAt:d.capturedAt};return rows;
 })().finally(()=>{catalogPending=null});return catalogPending;
}
function matchesCatalog(rows,query){
 const exact=rows.find(x=>normalize(x.ticker)===query);if(exact)return [exact];
 const words=s=>normalize(s).replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);
 const ignored=new Set(['inc','corp','corporation','company','co','the','llc','ltd','sa','de','del','la','el']);
 const tokens=words(query).filter(w=>!ignored.has(w));
 const variants=w=>[w,...(w.length>=5&&/[oa]$/.test(w)?[w.slice(0,-1)]:[])];
 return rows.map(x=>{const n=normalize(x.name),d=normalize(displayName(x)),t=normalize(x.ticker),aliases=(brands[x.ticker]?.aliases||[]).map(normalize),all=words([x.name,displayName(x),x.ticker,...aliases].join(' '));const matched=t.includes(query)||n.includes(query)||d.includes(query)||aliases.some(a=>a.includes(query))||(tokens.length>0&&tokens.every(w=>variants(w).some(v=>all.some(a=>a===v||v.length>=4&&a.startsWith(v)))));return {x,matched,rank:t===query?0:d===query||aliases.includes(query)?1:n.startsWith(query)?2:t.startsWith(query)?3:4};}).filter(x=>x.matched).sort((a,b)=>a.rank-b.rank||a.x.ticker.localeCompare(b.x.ticker)).slice(0,12).map(x=>x.x);
}
// WC and FCF use the same commercial balances; Amazon requires the explicit note breakdown.
function commercialEntry(row,issuer){
 if(issuer!=='1018724')return row;
 const e=row?.wcCommercial;
 return e?.end===row?.end&&e.report?.end===row.end&&String(e.report?.cik??'').replace(/^0+/,'')===issuer&&sourceURL(e)?e:null;
}
function commercialRead(row,issuer,k){return get(k,commercialEntry(row,issuer));}
function deferredBalance(row){const f=row?.fields?.deferredRevenue,r=row?.report,v=get('deferredRevenue',row);if(finite(v)&&v>=0)return {deferredRevenue:v,deferredRevenueState:'imported'};if(f?.state==='not_reported'&&f.balanceVerified===true&&f.accession===r?.accession&&f.end===row?.end&&f.source===sourceURL(row)&&!r?.amendments?.length)return {deferredRevenue:null,deferredRevenueState:'not_reported'};return {deferredRevenue:null,deferredRevenueState:'review'};}
// Independent diagnostic; no contribution to pillars.
function workingCapitalSection(profile){
 const issuer=String(profile.company?.cik??'').replace(/^0+/,'');
 const safe=x=>finite(x)?x:null;
 const annual=(a,b)=>{const d=(Date.parse(b)-Date.parse(a))/86400000;return d>=350&&d<=380;};
 const nonneg=x=>finite(x)&&x>=0;
 const rows=[...profile.years].slice(0,5).reverse().map(row=>{
  const r=row.report,read=k=>String(r?.cik??'').replace(/^0+/,'')===issuer?get(k,row):null;
  const inv=commercialRead(row,issuer,'inventory'),rec=commercialRead(row,issuer,'receivables'),pay=commercialRead(row,issuer,'payables'),sales=read('revenue'),cost=read('cost');
  const same=row.fields?.revenue?.start&&row.fields.revenue.start===row.fields?.cost?.start;
  const def=deferredBalance(row),wc=window.AIFCF.wc({inventory:inv,receivables:rec,payables:pay,...def});
  return {end:row.end,year:row.end.slice(0,4),deferred:def.deferredRevenue,deferredState:def.deferredRevenueState,inv:nonneg(inv)?inv:null,rec:nonneg(rec)?rec:null,pay:nonneg(pay)?pay:null,sales:nonneg(sales)?sales:null,cost:same&&nonneg(cost)?cost:null,wc,ratio:finite(wc)&&sales>0?safe(wc/sales*100):null,source:sourceURL(commercialEntry(row,issuer)),reportEnd:commercialEntry(row,issuer)?.report?.reportEnd||row.end};
 });
 const keys=['inv','rec','pay'];
 for(let i=0;i<rows.length;i++){const r=rows[i],p=rows[i-1],adj=p&&annual(p.end,r.end);
  r.delta=adj&&finite(r.wc)&&finite(p.wc)?safe(r.wc-p.wc):null;
  r.ratioDelta=adj&&finite(r.ratio)&&finite(p.ratio)?safe(r.ratio-p.ratio):null;
  r.cash=finite(r.delta)?-r.delta:null;
  r.contributions=finite(r.delta)?[safe(r.inv-p.inv),safe(r.rec-p.rec),safe(p.pay-r.pay),safe((p.deferred??0)-(r.deferred??0))]:null;
  r.ccc=adj&&keys.every(k=>nonneg(r[k])&&nonneg(p[k]))&&r.sales>0&&r.cost>0?safe(365*((r.inv/2+p.inv/2)/r.cost+(r.rec/2+p.rec/2)/r.sales-(r.pay/2+p.pay/2)/r.cost)):null;
  r.cccDelta=adj&&finite(r.ccc)&&finite(p.ccc)?safe(r.ccc-p.ccc):null;
 }
 const latest=rows.at(-1);
 const base=rows.find(r=>r.sales>0&&r.inv>0);
 const index=(r,k)=>base&&r.end>=base.end&&finite(r[k])?safe(r[k]/base[k]*100):null;
 const signed=v=>finite(v)?(v>0?'+':'')+num(v):'—';
 const series=(label,key,suffix='',color='var(--atlas-series)')=>'<div class="atlas-wc-chart">'+sub(label)+barSeries(rows,r=>r.year,r=>r[key],suffix,color)+'</div>';

 const missingWC=[!finite(latest?.inv)&&'inventarios',!finite(latest?.rec)&&'cuentas por cobrar comerciales',!finite(latest?.pay)&&'cuentas por pagar a proveedores',latest?.deferredState==='review'&&'ingresos diferidos'].filter(Boolean);
 const interpretation=!latest||!finite(latest.ratio)?(missingWC.length?'Falta verificar '+missingWC.join(', ')+'.':'Faltan ventas positivas para calcular WC / ventas.'):latest.ratio<0?'WC negativo: puede reflejar financiación de proveedores. Revisa el modelo de negocio y la evolución de las ventas.':latest.ratio>20?'Por encima de la referencia orientativa del 20%. Conviene investigar las partidas y su evolución.':'Dentro de la referencia orientativa de 0–20%. Compara con su sector y su propia evolución.';

 const table='<div class="atlas-table-wrap"><table class="atlas-table atlas-wc-table"><thead><tr><th>Ejercicio</th><th>Inventarios</th><th>Clientes</th><th>Proveedores</th><th>Ingresos diferidos</th><th>Ventas</th><th>Costo de ventas</th><th>WC</th><th>Δ WC</th><th>WC / ventas</th><th>CCC (días)</th>' + '<th>Fuente</th></tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+escapeHTML(r.year)+'</th>'+[num(r.inv),num(r.rec),num(r.pay),r.deferredState==='not_reported'?'No reportado':num(r.deferred),num(r.sales),num(r.cost),num(r.wc),signed(r.delta),pct(r.ratio),num(r.ccc)].map(v=>'<td>'+escapeHTML(v)+'</td>').join('')+'<td>'+(r.source?'<a class="atlas-source" href="'+escapeHTML(r.source)+'">10-K '+escapeHTML(r.reportEnd.slice(0,4))+'</a>':'—')+'</td></tr>').join('')+'</tbody></table></div>';
 const charts=[];
 const add=(title,key,suffix='',color)=>{if(rows.some(r=>finite(r[key])))charts.push(series(title,key,suffix,color))};
 if(base){
  charts.push('<div class="atlas-wc-chart">'+sub('Ventas · base 100 en '+base.year)+barSeries(rows,r=>r.year,r=>index(r,'sales'))+'</div>');
  charts.push('<div class="atlas-wc-chart">'+sub('Inventarios · base 100 en '+base.year)+barSeries(rows,r=>r.year,r=>index(r,'inv'),'','#b68c51')+'</div>');
 }
 add('Inventarios · M USD','inv');
 add('Proveedores · M USD','pay','','#b68c51');
 add('Clientes · M USD','rec','','#288c80');
 add('Ingresos diferidos · M USD','deferred','','#b68c51');
 add('Working Capital comercial / ventas','ratio','%','#288c80');
 add('Ciclo de conversión de efectivo · días','ccc',' días','#288c80');
 const delta=latest.delta;
 const indicators=[];
 if(finite(latest.wc))indicators.push(kpi('Working Capital',money(latest.wc),latest.year));
 const ratio=latest.ratio;
 if(finite(ratio))indicators.push(kpi('WC / ventas',pct(ratio),finite(latest.ratioDelta)?signed(latest.ratioDelta)+' p.p. vs. año anterior':latest.year));
 if(finite(delta))indicators.push(kpi('Variación anual',signed(delta)+' M USD',latest.year+' frente a '+rows.at(-2).year));
 if(finite(latest.ccc))indicators.push(kpi('CCC',num(latest.ccc)+' días',finite(latest.cccDelta)?signed(latest.cccDelta)+' días vs. año anterior':latest.year));
 const limitations=[];
 if(!finite(delta))limitations.push('La variación anual requiere dos cierres consecutivos con saldos comparables.');
 if(!finite(latest.ccc))limitations.push('El ciclo de caja (CCC) requiere dos cierres con saldos comerciales verificados, ventas y costo de ventas positivos.');
 const details=latest?.contributions?.every(finite)?'<div class="atlas-wc-contrib">'+sub('Origen de la variación del último ejercicio')+[['Inventarios',latest.contributions[0]],['Clientes',latest.contributions[1]],['Proveedores (signo invertido)',latest.contributions[2]],['Ingresos diferidos (signo invertido)',latest.contributions[3]]].map(([label,v])=>'<div class="atlas-row"><span>'+escapeHTML(label)+'</span><strong>'+escapeHTML(signed(v))+' M USD</strong></div>').join('')+note('Impacto teórico en caja: '+signed(latest.cash)+' M USD (−Δ WC). No equivale al flujo de caja reportado.')+'</div>':note('Desglose pendiente: se necesitan dos cierres consecutivos con saldos completos.');
 return '<section class="atlas-card atlas-full" id="eficiencia-operativa"><h2>Eficiencia operativa · Working Capital</h2>'+note('Hasta cinco ejercicios del mismo histórico SEC · millones de USD. Especialmente útil en negocios con inventario físico; no forma parte de la puntuación de los pilares.')+(issuer==='1018724'?note('Cuentas comerciales de las notas SEC: clientes netos y proveedores sin activos fijos pendientes de pago. Si no hay desglose verificable, el cálculo queda pendiente.'):'')+(indicators.length?'<div class="atlas-wc-kpis">'+indicators.join('')+'</div>':'')+note(interpretation)+(limitations.length?note(limitations.join(' ')):'')+(charts.length?'<div class="atlas-wc-grid">'+charts.join('')+'</div>':'')+(finite(latest.delta)?details:'')+'<details class="atlas-details"><summary>Ver histórico y fuentes de Working Capital</summary>'+table+note('WC = inventarios + Accounts Receivable (clientes comerciales) − Accounts Payable (proveedores operativos) − ingresos diferidos corrientes reportados. Si no se identifican por separado en un balance verificado, se omiten. Si una nota identifica cuentas de inversión dentro de proveedores se excluyen; no se agregan otras partidas. WC / ventas = WC ÷ ventas anuales × 100. CCC = días de inventario + días de cobro − días de pago; 365 días, saldos medios y costo de ventas como aproximación de compras. Los años no consecutivos y las partidas pendientes no se estiman.')+'</details><a class="atlas-source" href="/calculadoras/working-capital/">Abrir calculadora de Working Capital · hasta 10 ejercicios</a></section>';
}
function fiscalDate(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return '';
 const d=new Date(value+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value?value.split('-').reverse().join('/'):'';
}
function utcStamp(value){
 if(!value)return '';
 const ms=typeof value==='number'?value:Date.parse(value);
 if(!Number.isFinite(ms))return '';
 const iso=new Date(ms).toISOString();
 return fiscalDate(iso.slice(0,10))+' · '+iso.slice(11,16)+' UTC';
}
function freshProfile(entry,now){
 if(!entry||entry.data?.interruption||now<entry.at||now-entry.at>=3600000)return false;
 if(entry.data.dataOrigin!=='verified-backup')return true;
 const age=now-Date.parse(entry.data.capturedAt);
 return age>=-300000&&age<86400000;
}
function liveSlots(company){
 const p=company.profile,latest=p.years[0],f=latest.fields,read=(row,key)=>get(key,row),v=k=>read(latest,k),rev=v('revenue'),ebit=v('ebit'),net=v('netIncome'),margin=finite(rev)&&rev>0&&finite(ebit)?ebit/rev*100:null,year=latest.end.slice(0,4);
 const years=p.years,dates=years.map(row=>Date.parse(row.end)),start=read(years[4],'revenue');
 const consecutive=dates.length===5&&dates.slice(0,-1).every((d,i)=>(d-dates[i+1])/86400000>=350&&(d-dates[i+1])/86400000<=380);
 const cagr=consecutive&&finite(rev)&&rev>0&&finite(start)&&start>0?((rev/start)**.25-1)*100:null;
 const netMargin=finite(net)&&finite(rev)&&rev>0?net/rev*100:null;
 const entry={report:latest.report,fields:f},base=generic({...company,data:{ebitda:entry,roic:entry}});
 const series=(key,label,color)=>sub(label)+barSeries([...p.years].reverse(),row=>row.end.slice(0,4),row=>read(row,key),'',color);
 const source=p.years.map(row=>{const u=sourceURL(row);return u?'<a class="atlas-source" href="'+escapeHTML(u)+'">10-K '+escapeHTML(row.report?.reportEnd||row.end)+(row.report?.comparative?' (comparativo '+escapeHTML(row.end)+')':'')+'</a>':''}).filter(Boolean).join(' · ');
 const cashOnly=finite(v('cash'))&&f.marketable?.state==='review'&&f.marketable.separateLine===false&&
  f.marketable.accession===latest.report.accession&&f.marketable.source===latest.report.url&&
  !latest.report.amendments?.length&&!f.marketable.candidates?.length&&!f.marketable.hints?.length;
 const debtTotal=finite(v('debtCP'))&&finite(v('debtLP'))?v('debtCP')+v('debtLP'):null,cashTotal=cashOnly?v('cash'):finite(v('cash'))&&finite(v('marketable'))?v('cash')+v('marketable'):null,position=finite(debtTotal)&&finite(cashTotal)?debtTotal-cashTotal:null;
 const effectiveTax=row=>{
  const tax=read(row,'tax'),pretax=read(row,'pretax'),e=read(row,'ebit'),f=row?.fields;
  const same=f?.tax?.start&&f.tax.start===f?.pretax?.start&&f.tax.start===f?.ebit?.start;
  const rate=finite(tax)&&finite(pretax)&&pretax>0&&finite(e)&&same?tax/pretax:null;
  return finite(rate)&&rate>=0&&rate<=1?rate:null;
 };
 const profitability=row=>{
  const e=read(row,'ebit'),eq=read(row,'equity'),cp=read(row,'debtCP'),lp=read(row,'debtLP'),inv=read(row,'marketable'),rate=effectiveTax(row);
  const capital=[eq,cp,lp,inv].every(finite)&&cp>=0&&lp>=0&&inv>=0?eq+cp+lp-inv:null;
  const nopat=finite(e)&&finite(rate)?e*(1-rate):null;
  const ratio=finite(capital)&&capital>0&&finite(nopat)?nopat/capital*100:null;
  return {capital,nopat,rate,roic:finite(ratio)?ratio:null};
 };
 const profit=profitability(latest),roic=profit.roic,lev=finite(position)&&finite(ebit)&&ebit>0?position/ebit:null;
 const optionalKeys=['debtCP','debtLP','cash','marketable'];
 const labelsOptional={debtCP:'Deuda financiera CP',debtLP:'Deuda financiera LP',cash:'Efectivo y equivalentes',marketable:'Inversiones CP'};
 const assumptionKeys=optionalKeys.filter(k=>!finite(v(k))&&(!f[k]||f[k].state==='review'&&(finite(f[k].provisionalValue)&&f[k].provisionalValue>=0||!f[k].candidates?.length&&!f[k].hints?.length&&/^No se encontró una partida compatible/.test(f[k].reason||''))));
 const scenarioValue=k=>finite(v(k))?v(k):assumptionKeys.includes(k)?(f[k]?.provisionalValue??0):null;
 const scCP=scenarioValue('debtCP'),scLP=scenarioValue('debtLP'),scCash=scenarioValue('cash'),scInv=scenarioValue('marketable');
 const scDebt=[scCP,scLP].every(finite)?scCP+scLP:null,scLiquid=[scCash,scInv].every(finite)?scCash+scInv:null;
 const scPosition=finite(scDebt)&&finite(scLiquid)?scDebt-scLiquid:null;
 const scLev=finite(scPosition)&&finite(ebit)&&ebit>0?scPosition/ebit:null;
 const scCapital=[v('equity'),scCP,scLP,scInv].every(finite)?v('equity')+scCP+scLP-scInv:null;
 const scRoic=finite(profit.nopat)&&finite(scCapital)&&scCapital>0?profit.nopat/scCapital*100:null;
 const scText=assumptionKeys.length?'<div class="atlas-assumption" role="note"><strong>Escenario provisional · revisar</strong><p>Supuestos: '+escapeHTML(assumptionKeys.map(k=>labelsOptional[k]+': '+num(scenarioValue(k))+' M').join(' · '))+'. Los componentes no identificados se suponen 0 solo para esta simulación; una partida ausente no demuestra saldo cero. Verifica el balance y sus notas. Los pilares verificados no se puntúan con supuestos.</p><p>ROIC provisional: '+escapeHTML(pct(scRoic))+' · Posición financiera provisional: '+escapeHTML(money(scPosition))+' · Posición / EBIT provisional: '+escapeHTML(finite(scLev)?scLev.toFixed(2).replace('.',',')+'x':'—')+'</p></div>':'';
 const fieldDisplay=k=>finite(v(k))?v(k)===0?'<span class="atlas-zero">0 confirmado</span>':num(v(k)):assumptionKeys.includes(k)?'<span class="atlas-assumed">'+num(scenarioValue(k))+' supuesto · revisar</span>':'<span class="atlas-review">— · revisar</span>';
 const wcPolicy=window.AIFCF.wcPolicy(p.company),wcMode=wcPolicy===null?(company.wcOverride??null):wcPolicy;
 const fcfFor=(row,i)=>{
  const a=row?.fields||{},start=a.ebit?.start,prior=years[i+1]||(i===4&&p.wcOpening?.end===new Date(Date.parse(start)-86400000).toJSON()?.slice(0,10)?p.wcOpening:null),days=prior?(Date.parse(row.end)-Date.parse(prior.end))/86400000:0;
  const same=k=>start&&a[k]?.start===start?read(row,k):null;
  const balance=r=>r&&String(r.report?.cik??'').replace(/^0+/,'')===String(p.company?.cik??'').replace(/^0+/,'')?{inventory:commercialRead(r,String(p.company.cik).replace(/^0+/,''),'inventory'),receivables:commercialRead(r,String(p.company.cik).replace(/^0+/,''),'receivables'),payables:commercialRead(r,String(p.company.cik).replace(/^0+/,''),'payables'),...deferredBalance(r)}:null;
  const da=a.da?.statement==='cash-flow-operating'?same('da'):null;
  const interest=a.interestNet?.statement==='income-statement'?same('interestNet'):null;
  return window.AIFCF.calculate({ebit:same('ebit'),da,total:same('capexTotal'),maintenance:same('capexMaintenance'),growth:same('capexGrowth'),reportedSplit:a.capexSplitReview?.state==='review',interest,tax:same('tax'),withWC:wcMode,current:balance(row),previous:days>=350&&days<=380?balance(prior):null,scale:1e6});
 };
 const fcfResults=years.map(fcfFor),currentFCF=fcfResults[0];
 const openingSource=wcMode===true&&p.wcOpening&&String(p.wcOpening.report?.cik??'').replace(/^0+/,'')===String(p.company?.cik??'').replace(/^0+/,'')&&sourceURL(p.wcOpening)?note('Saldo inicial de WC para el primer ejercicio: '+p.wcOpening.end+'.')+'<a class="atlas-source" href="'+escapeHTML(sourceURL(p.wcOpening))+'">10-K del saldo inicial de WC</a>':'';
 const cumulative=consecutive&&fcfResults.every(x=>finite(x.value)&&finite(x.netIncome))?window.AIFCF.conversion(fcfResults.reduce((a,x)=>a+x.value,0),fcfResults.reduce((a,x)=>a+x.netIncome,0)):null;
 const vals=[cagr,roic,cumulative,lev],scores=p.eligibility==='eligible'?[scoreUp(cagr,[0,3,5,10,15]),scoreUp(roic,[0,5,10,15,20]),null,scoreDown(lev)]:[null,null,null,null];
 const labels=['Crecimiento','Rentabilidad','Conversión FCF','Salud financiera'];
 const shown=(i)=>i===2?(finite(cumulative)?pct(cumulative)+' · 5 años':'Datos pendientes'):finite(vals[i])?(i===3?vals[i].toFixed(2).replace('.',',')+'x':pct(vals[i])):i===1&&assumptionKeys.length&&finite(scRoic)?pct(scRoic)+' · provisional':i===3&&assumptionKeys.length&&finite(scLev)?scLev.toFixed(2).replace('.',',')+'x · provisional':'Datos pendientes';
 const ready=scores.filter(x=>x!==null).length;

 const quality=[['Ingresos','revenue'],['EBIT','ebit'],['Beneficio neto','netIncome'],['Costo de ventas','cost'],['Beneficio antes de impuestos','pretax'],['Impuesto sobre beneficios','tax'],['Patrimonio','equity'],['Efectivo','cash'],['Valores negociables CP','marketable'],['Deuda financiera CP','debtCP'],['Deuda financiera LP','debtLP'],...(finite(v('capexTotal'))?[['CAPEX total','capexTotal']]:[['CAPEX tangible','capexPPE'],['CAPEX intangible','capexIntangibles']]),finite(v('dividendsTotal'))?['Dividendos pagados','dividendsTotal']:['Dividendos ordinarios','dividends'],['Recompras','repurchases'],['Inventarios','inventory'],['Clientes comerciales','receivables'],['Proveedores','payables']];
 const coverage=quality.filter(([,key])=>finite(v(key))).length;
 const diagnostics='<details class="atlas-details" id="scanner-coverage"><summary>Ver cobertura y origen de los datos</summary><p>'+coverage+' de '+quality.length+' partidas de esta tabla verificadas. Los datos pendientes no se estiman.</p><div class="atlas-table-wrap"><table class="atlas-table"><thead><tr><th>Concepto</th><th>Ejercicio '+escapeHTML(year)+'</th><th>Origen o motivo</th></tr></thead><tbody>'+quality.map(([label,key])=>{
 const field=f[key],value=v(key),ok=finite(value),src=sourceURL(latest);
 const reason=field?.state==='imported'?'Procedencia, unidad o valor incompatible.':field?.reason||'Sin dato compatible';
 const hints=!ok&&Array.isArray(field?.hints)?field.hints.filter(x=>typeof x?.label==='string').slice(0,5).map(x=>x.label).join(' · '):'';
 const origin=ok?escapeHTML(field.tag)+(field.reconciliation?'<br>'+escapeHTML(field.reconciliation):'')+(src?'<br><a class="atlas-source" href="'+escapeHTML(src)+'">10-K original</a>':''):escapeHTML(reason)+(hints?'<br>'+escapeHTML('Posibles partidas para revisar: '+hints):'');
 return '<tr><th scope="row">'+escapeHTML(label)+'</th><td>'+escapeHTML(ok?num(value)+' M':'—')+'</td><td>'+origin+'</td></tr>';
 }).join('')+'</tbody></table></div></details>';
 const saved=p.dataOrigin==='verified-backup',stamp=utcStamp(saved?p.capturedAt:company.receivedAt);
 const filed=fiscalDate(latest.report.filed);
 const validFiling=filed&&latest.report.filed>=(latest.report.reportEnd||latest.end);
 const origin=saved?'Respaldo verificado con informes SEC':company.reuse?'Consulta SEC guardada en este navegador':'Consulta SEC';
 base.hero=base.hero.replace('Muestra histórica parcial',origin).replace(/<h1 class="atlas-title">[\s\S]*?<\/h1>/,'<h1 class="atlas-title">'+escapeHTML(displayName(company))+'</h1>');
 const filing=validFiling?'10-K presentado el '+filed:'10-K · Fecha de presentación sin confirmar';
 base.hero+='<p class="atlas-meta"><a class="atlas-source" href="'+escapeHTML(sourceURL(latest))+'" target="_blank" rel="noopener noreferrer">'+filing+' ↗</a></p>';
 const admin=company.scannerAdmin===true;
 if(p.interruption)base.hero+=note(p.interruption==='daily_limit'?'Informe parcial. Se alcanzó el límite diario antes de completar la consulta.':'Informe parcial. No pudimos recuperar todos los documentos. Inténtalo más tarde.');
 if(admin||saved) base.hero+=note((saved?'Respaldo guardado':'Respuesta recibida')+(stamp?' el '+stamp:' · Fecha sin confirmar'));
 const pending=quality.length-coverage;
 if(admin) base.hero+=note(coverage+' de '+quality.length+' partidas verificadas.'+(pending?' '+(pending===1?'Una partida pendiente.':pending+' pendientes.')+' El guion (—) indica que falta un dato o cálculo.':''));
 if(!admin)base.hero=base.hero.replace('<p class="atlas-lead">'+escapeHTML(company.name)+'</p>','').replace(' · '+origin,'');
 if(p.eligibility!=='eligible')base.hero+=note('Consulta parcial · '+(p.reason||'Metodología de pilares pendiente.'));base.kpis=kpi('Ingresos',finite(rev)?num(rev)+' M':'—','USD · '+year)+kpi('Margen operativo',pct(margin),year)+kpi('Beneficio neto atribuible',finite(net)?num(net)+' M':'—','USD · '+year)+kpi('FCF','—','Metodología pendiente');
 base.pillars='<div class="atlas-pillar-heading"><div><h2 id="pilares-title">Pilares del negocio</h2><span>'+escapeHTML(year)+'</span></div><div class="atlas-pillar-average"><small>Promedio</small><div><strong>—</strong><span> / 5</span></div><small>'+ready+' de 4 pilares</small></div></div><div class="atlas-pillar-grid">'+labels.map((l,i)=>'<div class="atlas-pillar"><span class="atlas-pillar-label">'+l+'</span><div class="atlas-pillar-meter" '+(scores[i]===null?'data-pending ':scores[i]===0?'data-zero ':'')+'role="img" aria-label="'+l+': '+(scores[i]===null?'no disponible':scores[i]+' de 5')+'">'+(scores[i]===0?'<b aria-hidden="true">0</b>':scores[i]===null?'':'<span style="--pillar-fill:'+scores[i]*20+'%;--pillar-tone:'+([.83,1,.63,.88][i])+'"></span>')+'<i aria-hidden="true"></i></div><strong>'+(scores[i]===null?'—':scores[i]+'/5')+'</strong><small>'+escapeHTML(shown(i))+'</small></div>').join('')+'</div><button type="button" class="atlas-pillar-method">Cómo se calcula · escala 0–5</button>';
 if(finite(cagr)&&scores[0]===0)base.pillars+='<p class="atlas-growth-note">'+(cagr<0?'Los ingresos bajaron un '+escapeHTML(pct(-cagr))+' anual en promedio':'Los ingresos se mantuvieron estables')+' entre '+escapeHTML(years[4].end.slice(0,4))+' y '+escapeHTML(year)+'.</p>';
 const definitions=['CAGR de ingresos, 5 cierres consecutivos','ROIC del último ejercicio','FCF acumulado / beneficio neto metodológico acumulado · 5 ejercicios','Posición financiera / EBIT del último ejercicio'];
 const thresholds=['>0%; ≥3%; ≥5%; ≥10%; ≥15%','>0%; ≥5%; ≥10%; ≥15%; ≥20%','Umbrales de puntuación pendientes','≤4x; ≤3x; ≤2x; ≤1x; ≤0x'];
 base.method='<summary>Metodología de los pilares del negocio</summary>'+note('Escala educativa preliminar. Cada umbral alcanzado suma un punto. El promedio permanece pendiente hasta disponer de los cuatro pilares.')+'<div class="atlas-table-wrap"><table class="atlas-table"><thead><tr><th>Pilar</th><th>Indicador</th><th>Umbrales</th><th>Resultado</th></tr></thead><tbody>'+labels.map((l,i)=>'<tr><th scope="row">'+l+'</th><td>'+escapeHTML(definitions[i])+'</td><td>'+escapeHTML(thresholds[i])+'</td><td>'+escapeHTML(shown(i))+(scores[i]===null?'':' · '+scores[i]+'/5')+'</td></tr>').join('')+'</tbody></table></div>'+note('ROIC: EBIT después de impuestos / (patrimonio + deuda financiera CP y LP − inversiones CP). Tasa efectiva calculada con gasto por impuestos / beneficio antes de impuestos del mismo período. No se resta efectivo del capital invertido. Salud financiera: (deuda financiera total − efectivo − inversiones CP) / EBIT. Se excluyen los arrendamientos identificados por separado. Una posición de caja neta produce un múltiplo negativo.');
 const cost=v('cost');if(finite(cost)&&finite(rev)&&rev>0&&finite(ebit)&&cost>=0&&rev-cost-ebit>=0&&ebit>=0){const parts=[['Costo de ventas',cost,'#f5ca80'],['Otros gastos operativos netos',rev-cost-ebit,'var(--atlas-category)'],['Beneficio operativo',ebit,'#78e0b4']];base.s1='<figure class="atlas-figure"><div class="atlas-stack" aria-hidden="true">'+parts.map(([l,x,c])=>'<span style="width:'+(x/rev*100)+'%;background:'+c+'"></span>').join('')+'</div><div class="atlas-legend">'+parts.map(([l,x,c])=>'<div class="atlas-row"><span><i class="atlas-swatch" style="background:'+c+'"></i>'+l+'</span><strong>'+num(x)+' M · '+pct(x/rev*100)+'</strong></div>').join('')+'</div><figcaption class="atlas-note">Otros gastos operativos netos = ingresos − costo de ventas − EBIT.</figcaption></figure>'+source;}
 base.s2=series('revenue','Ingresos · M USD')+series('ebit','EBIT · M USD','#288c80')+note(finite(cagr)?'CAGR de ingresos: '+pct(cagr):'Histórico insuficiente para CAGR.')+source;
 base.s3=sub('Margen operativo')+barSeries([...p.years].reverse(),row=>row.end.slice(0,4),row=>{const r=read(row,'revenue'),e=read(row,'ebit');return finite(r)&&r>0&&finite(e)?e/r*100:null;},'%','#288c80',100)+sub('ROIC')+barSeries([...p.years].reverse(),row=>row.end.slice(0,4),row=>profitability(row).roic,'%','var(--atlas-series)',100)+note(finite(roic)?'ROIC '+year+': '+pct(roic)+' · Tasa efectiva calculada: '+pct(profit.rate*100)+' · NOPAT: '+num(profit.nopat)+' M USD · Capital invertido: '+num(profit.capital)+' M USD.':'ROIC pendiente: falta conciliar deuda, patrimonio, inversiones CP o impuestos del mismo período.')+source;

 const splitCash=finite(v('shortInvestments'))&&finite(v('currentSecurities'))&&finite(v('marketable'))&&Math.abs(v('shortInvestments')+v('currentSecurities')-v('marketable'))<1e-8;
 const splitDebt=finite(v('currentLoans'))&&finite(v('currentMaturities'))&&finite(v('debtCP'))&&Math.abs(v('currentLoans')+v('currentMaturities')-v('debtCP'))<1e-8;
 base.s4='<div class="atlas-table-wrap"><table class="atlas-table"><thead><tr><th scope="col">M USD</th><th scope="col">'+escapeHTML(year)+'</th></tr></thead><tbody>'+[...(splitDebt?[[ 'Préstamos y pagarés CP',v('currentLoans')],['Vencimientos corrientes de deuda LP',v('currentMaturities')]]:[]),[splitDebt?'Total deuda financiera CP':'Deuda financiera CP',v('debtCP'),'debtCP'],['Deuda financiera LP',v('debtLP'),'debtLP'],['Deuda financiera total',debtTotal],...(cashOnly?[]:[['Efectivo y equivalentes',v('cash'),'cash']]),...(cashOnly?[]:splitCash?[[ 'Inversiones a corto plazo',v('shortInvestments')],['Valores negociables corrientes',v('currentSecurities')]]:[['Inversiones CP',v('marketable'),'marketable']]),[cashOnly?'Caja total (efectivo y equivalentes)':splitCash?'Caja e inversiones corrientes':'Caja total',cashTotal],[position===null?'Posición financiera':position<0?'Caja neta':position>0?'Deuda neta':'Posición equilibrada',position===null?null:Math.abs(position)],['Patrimonio',v('equity')]].map(([l,x,k])=>'<tr><th scope="row">'+l+'</th><td>'+(k?fieldDisplay(k):num(x))+'</td></tr>').join('')+'</tbody></table></div>'+(cashOnly?note('El balance cuadra sin inversiones corrientes separadas. Se excluye el efectivo restringido.'):'')+(f.debtLP?.method==='reported-balance'?note('Deuda a largo plazo según balance. No se identificó un desglose separado de arrendamientos financieros.'):'')+scText+note(position===null?'Posición financiera pendiente: faltan partidas verificadas.':'Deuda financiera total menos caja total. '+(finite(lev)?'Posición financiera / EBIT: '+lev.toFixed(2).replace('.',',')+'x.':''))+source;
 base.wc=wcMode===false?'':wcMode===true?workingCapitalSection(p):'<section class="atlas-card atlas-full"><h2>Working Capital</h2>'+note('Clasificación del negocio pendiente. No se presupone que el capital de trabajo sea cero.')+'</section>';
 const fcfText=currentFCF.value===null?'Datos pendientes':year;
 base.kpis=kpi('Ingresos',finite(rev)?num(rev)+' M':'—','USD · '+year)+kpi('Margen operativo',pct(margin),year)+kpi('Beneficio neto atribuible',finite(net)?num(net)+' M':'—','USD · '+year)+kpi('FCF',money(currentFCF.value),fcfText);
 base.s5=(wcPolicy===null?'<label for="fcf-wc-policy">¿Depende el negocio de inventario físico?</label> <select id="fcf-wc-policy"><option value="">Seleccionar</option><option value="yes"'+(wcMode===true?' selected':'')+'>Sí</option><option value="no"'+(wcMode===false?' selected':'')+'>No</option></select>':'')+(currentFCF.value===null?note('FCF pendiente: '+currentFCF.missing.join(' · ')+'.'):note('FCF '+year+': '+money(currentFCF.value)+' · CAPEX de mantenimiento '+money(currentFCF.capex.selected)+(currentFCF.capex.method==='proxy'?' (estimado)':' (reportado)')+'.'))+barSeries([...years].reverse(),row=>row.end.slice(0,4),row=>fcfResults[years.indexOf(row)].value,'','#288c80')+note('EBIT + D&A del flujo operativo − CAPEX de mantenimiento + intereses netos − impuestos − variación WC aplicable. Metodología propia; no equivale al flujo de caja reportado.')+'<a class="atlas-source" href="/calculadoras/free-cash-flow/">Abrir calculadora de Free Cash Flow</a>'+source;
 base.s6=note('Conversión del último ejercicio: '+pct(currentFCF.conversion)+' · Beneficio neto metodológico: '+money(currentFCF.netIncome)+'.')+barSeries([...years].reverse(),r=>r.end.slice(0,4),r=>fcfResults[years.indexOf(r)].conversion,'%','#288c80')+note('Conversión = FCF / beneficio neto metodológico × 100. El beneficio metodológico = EBITDA − D&A + intereses netos − impuestos. Se mantiene aparte el beneficio neto atribuible reportado. Si el denominador es cero o negativo, el porcentaje no se muestra.')+note('Conversión acumulada de cinco ejercicios: '+pct(cumulative)+'. Puntuación pendiente de aprobación.')+openingSource+source;
 const available=(key,label,color)=>years.some(row=>finite(read(row,key)))?series(key,label,color):'';
 const capex=v('capexTotal'),ppe=v('capexPPE'),intang=v('capexIntangibles');
 const capexNotes=finite(capex)?(f.capexTotal.method==='sum'?'Suma de compras tangibles e intangibles del mismo ejercicio.':'Total de compras de activos productivos reportado en el flujo de inversión.')+
  (finite(ppe)&&finite(intang)?' El desglose ya está incluido.':' El informe consultado no permite verificar aquí el desglose completo.'):
  f.capexTotal?.reason?.includes('conciliación')?f.capexTotal.reason:
  finite(ppe)||finite(intang)?'Solo se muestran las partidas identificadas. El componente que falta no se supone igual a cero.':'No se identificaron compras de activos productivos para este cierre.';
 base.s7=sub('CAPEX · cierre '+year)+note(capexNotes)+
  available('capexTotal','CAPEX total · M USD')+
  available('capexPPE','Compras de propiedad y equipo · M USD')+
  available('capexIntangibles','Compras de intangibles · M USD','#288c80')+
  note('El total incluye mantenimiento y crecimiento. Se excluyen las compras de empresas y los pagos de financiación.')+source;
 base.s8=available('dividendsTotal','Dividendos pagados · total en M USD','#b68c51')+
  (years.some(row=>finite(read(row,'dividends'))&&!finite(read(row,'dividendsTotal')))?available('dividends','Dividendos ordinarios · M USD','#b68c51'):'')+
  available('repurchases','Recompras · M USD')+(admin?note('Porcentajes sobre FCF pendientes.'):'')+source;
 base.s0=sub('Ingresos totales · M USD')+barSeries([...p.years].reverse(),row=>row.end.slice(0,4),row=>read(row,'revenue'),'','var(--atlas-category)')+(admin?note(p.dataOrigin==='verified-backup'?'El respaldo conserva ingresos totales. El desglose por segmentos requiere una nueva consulta SEC disponible.':'El desglose por segmentos requiere las notas XBRL del informe anual. Se intentará consultar después de cargar las cifras principales.'):'')+source;
 base.s9=note('Margen operativo: '+pct(margin)+'. Margen neto atribuible: '+pct(netMargin)+'. ROIC: '+pct(roic)+'. Posición financiera / EBIT: '+(finite(lev)?lev.toFixed(2).replace('.',',')+'x':'—')+'.')+source;
 if(admin) base.s9+=diagnostics;
 if(admin) base.hero+='<a class="atlas-source" href="#scanner-coverage">Revisar partidas y fuentes ↓</a>';
 base.disclaimer='Cifras en millones de USD. Contenido educativo.';
 return base;
}
let publicBackups=null;
async function publicBackup(cik){
 if(!publicBackups)publicBackups=fetch('/data/scanner-public-backups.json',{cache:'no-cache',signal:AbortSignal.timeout(10000)})
 .then(r=>{if(!r.ok)throw Error('backup_unavailable');return r.json()})
 .catch(()=>{publicBackups=null;return null});
 const data=await publicBackups,key=String(cik).padStart(10,'0'),item=data?.profiles?.[key];
 if(!item||!Number.isFinite(Date.parse(item.capturedAt))||String(item.profile?.company?.cik).padStart(10,'0')!==key)return null;
 return {...item.profile,dataOrigin:'verified-backup',capturedAt:item.capturedAt};
}
const profileCache=new Map();
async function selectLive(company,writeHistory=true){
 if(company.ticker==='RACE'){show(ferrari,writeHistory);return;}

 if(company.kind!=='live'){
  const cik=company.data?.ebitda?.report?.cik,profile=cik?await publicBackup(cik):null;
  if(profile){show({...company,kind:'live',cik:String(cik).padStart(10,'0'),profile,receivedAt:Date.now()},writeHistory);return;}
  show(company,writeHistory);return;
 }
 const id=++generation;list.hidden=true;status.textContent='Consultando informes anuales de la SEC…';
 try{const cached=profileCache.get(company.cik);const reuse=freshProfile(cached,Date.now());let profile;
 if(reuse)profile=cached.data;
 else try{profile=await liveCall({action:'scanner',cik:company.cik},id);}
 catch(error){
  if(id!==generation)return;
  const backup=await publicBackup(company.cik);
  if(!backup)throw error;
  profile=backup;
 }
 let scannerAdmin=false;
 try{
  const client=await window.AIAccountSession?.getClient();
  const verified=await client?.auth?.getUser?.();
  scannerAdmin=!verified?.error&&verified?.data?.user?.app_metadata?.scanner_admin===true;
 }catch{ /* Public view by default. */ }
 if(id!==generation)return;
 const pendingMessage=fallback=>scannerAdmin&&profile?.reason?profile.reason:fallback;
 {const latest=profile?.years?.[0],cik=x=>String(x??'').replace(/^0+/,'');if(!latest?.report){if(id===generation)status.textContent=pendingMessage('No hay un informe anual compatible para esta empresa.');return;}if(!fiscalDate(latest.end)||latest.end!==latest.report.end||profile.currency!=='USD'||profile.scale!=='millones'||cik(profile.company?.cik)!==cik(company.cik)||cik(latest.report?.cik)!==cik(company.cik)||!sourceURL(latest)||['revenue','ebit','netIncome'].some(k=>latest.fields?.[k]?.state==='imported'&&!finite(get(k,latest))))throw Error('data_review');if(!['revenue','ebit','netIncome','cash','equity'].some(k=>finite(get(k,latest)))){if(id===generation)status.textContent=profile.interruption?liveError(Error(profile.interruption)):pendingMessage('No pudimos verificar las cifras de esta empresa. Inténtalo más tarde.');return;}if(!reuse)profileCache.set(company.cik,{at:Date.now(),data:profile});if(profileCache.size>20)profileCache.delete(profileCache.keys().next().value);}if(id!==generation)return; show({...company,scannerAdmin,profile,receivedAt:profileCache.get(company.cik).at,reuse},writeHistory);const rendered=generation;if(!report.hidden&&report.dataset.companyTheme===theme(company.ticker)&&!profile.interruption&&profile.dataOrigin!=='verified-backup'&&get('revenue',profile.years[0])>0)loadSegments(company,profile,rendered);}
 catch(e){if(id===generation)status.textContent=liveError(e);}
}
async function loadSegments(company,profile,rendered){
 const block=report.querySelector('.atlas-grid > section:first-child');if(!block)return;
 const fallback=block.innerHTML;const fail=msg=>{if(rendered===generation)block.innerHTML=fallback.replace('Se intentará consultar después de cargar las cifras principales.',escapeHTML(msg));};
 try{
 const result=await liveCall({action:'segments',cik:company.cik},rendered);
 if(rendered!==generation)return;
 const latest=profile.years[0],rev=get('revenue',latest);
 if(!Array.isArray(result.views)||!result.views.length){fail('No se encontró un desglose compatible y conciliado en este informe.');return;}
 if(result.end!==latest.end||result.accession!==latest.report.accession||!finite(rev)||rev<=0||result.views.length>4)throw Error('not_reconciled');
 const views=result.views.filter(v=>['StatementBusinessSegmentsAxis','ProductOrServiceAxis','StatementGeographicalAxis','GeographicalAxis'].includes(v.axis)&&typeof v.axisLabel==='string'&&['xbrl','reviewed_10k'].includes(v.method)&&finite(v.base)&&v.base>0&&(v.basis==='revenue'?Math.abs(v.base-rev)<=0.001:v.basis==='net_sales'&&v.base<rev)&&Array.isArray(v.items)&&v.items.length>=2&&v.items.length<=31&&v.items.every(x=>typeof x.label==='string'&&finite(x.value)&&x.value>=0)&&Math.abs(v.items.reduce((z,x)=>z+x.value,0)-v.base)<=0.001);
 if(!views.length)throw Error('not_reconciled');
 const colors=['var(--atlas-category)','#c5b3f2','#f5ca80','#78e0b4','#f29da9'],source=sourceURL(latest);
 block.innerHTML='<h2>¿De dónde vienen sus ingresos?</h2><div class="atlas-segment-views">'+views.map(v=>'<figure class="atlas-figure"><h3>'+escapeHTML(v.axisLabel)+'</h3><div class="atlas-stack" aria-hidden="true">'+v.items.map((x,i)=>'<span style="width:'+(x.value/v.base*100)+'%;background:'+colors[i%colors.length]+'"></span>').join('')+'</div><div class="atlas-legend">'+v.items.map((x,i)=>'<div class="atlas-row"><span><i class="atlas-swatch" style="background:'+colors[i%colors.length]+'"></i>'+escapeHTML(x.label)+'</span><strong>'+num(x.value)+' M · '+pct(x.value/v.base*100)+'</strong></div>').join('')+'</div><figcaption class="atlas-note">Base: '+(v.basis==='net_sales'?'ventas netas':'ingresos totales')+' · '+num(v.base)+' M USD. '+(company.scannerAdmin?v.method==='reviewed_10k'?'Datos contrastados con el 10-K (nota 11).':'Desglose XBRL conciliado.':'')+' '+(source?'<a class="atlas-source" href="'+escapeHTML(source)+'">Informe original</a>':'')+'</figcaption></figure>').join('')+'</div>';
 }catch(e){fail(e.message==='not_reconciled'?'El desglose disponible no supera la validación contable.':liveError(e));}
}
function show(company,writeHistory=true){
 clearTimeout(timer);
 try{
 const slots=company.kind==='live'?liveSlots(company):company.kind==='editorial'?JSON.parse($('scanner-editorial').textContent):enrich(company,generic(company));
 const markup=SHELL.replace(/\[\[ (\w+) \]\]/g,(_,k)=>{if(k==='wc'&&!Object.hasOwn(slots,k))return '<section class="atlas-card atlas-full" id="eficiencia-operativa"><h2>Eficiencia operativa · Working Capital</h2>'+note('Esta muestra histórica no incluye los saldos necesarios para calcular el capital de trabajo. Consulta el informe anual para completar la información.')+'</section>';if(!Object.hasOwn(slots,k))throw Error('Falta sección '+k);return slots[k]});
 report.innerHTML=markup;
 if(company.kind==='live'){
  report.querySelector('#fcf-wc-policy')?.addEventListener('change',event=>{const v=event.target.value;show({...company,wcOverride:v==='yes'?true:v==='no'?false:null},false);});
  const row=company.profile.years[0],section=report.querySelector('#reinversion-capex');
  if(section){
   const widget=document.createElement('ai-capex');
   widget.setAttribute('ticker',company.ticker);
   widget.setAttribute('period',row.end);
   const total=get('capexTotal',row),da=get('da',row),f=row.fields;
   if(finite(total))widget.setAttribute('total',total);
   if(f.da?.statement==='cash-flow-operating'&&finite(da)&&finite(get('cashFlow',row))&&f.da.start&&f.da.start===f.cashFlow.start&&
      (!finite(total)||f.da.start===f.capexTotal.start))widget.setAttribute('da',da);
   for(const [attr,key] of [['maintenance','capexMaintenance'],['growth','capexGrowth']]){
    const amount=get(key,row);
    if(finite(amount)&&f[key].start&&f[key].start===f.capexMaintenance?.start&&f[key].start===f.capexGrowth?.start&&
       (!finite(total)||f[key].start===f.capexTotal.start))widget.setAttribute(attr,amount);
   }
   if(f.capexSplitReview?.state==='review')widget.setAttribute('reported-split','');
   section.append(widget);
  }
 }
 const copy=report.querySelector('.atlas-hero-copy'),growth=report.querySelector('.atlas-growth-note');
 if(copy&&growth)copy.append(growth);
 const average=report.querySelector('.atlas-pillar-average');
 if(average?.querySelector('strong')?.textContent.trim()==='—'){
  const count=average.querySelector('small:last-child');
  if(count)average.replaceChildren(count);else average.remove();
 }
 report.dataset.companyTheme=theme(company.ticker);const brandMark=report.querySelector('.atlas-company-title .atlas-ticker-mark');if(brandMark&&company.kind!=='editorial')brandMark.outerHTML=identityMarkup(company);hydrateIdentity(report);
 const coverageLink=report.querySelector('a[href="#scanner-coverage"]');
 if(coverageLink)coverageLink.addEventListener('click',e=>{
  e.preventDefault();
  const details=report.querySelector('#scanner-coverage');
  details.open=true;
  details.querySelector('summary').focus({preventScroll:true});
  details.scrollIntoView({block:'center'});
 });
 const method=report.querySelector('.atlas-pillar-method');if(method){method.removeAttribute('onclick');method.addEventListener('click',()=>{const d=report.querySelector('#pilares-metodo');if(d){d.open=true;d.scrollIntoView({block:'nearest'});d.querySelector('summary')?.focus()}})}
 if(writeHistory){const url='/escaner/?ticker='+encodeURIComponent(company.ticker);if(location.search!=='?ticker='+company.ticker)try{history.pushState(null,'',url)}catch(e){console.warn('Historial no disponible',e)}}
 ++generation;list.hidden=true;status.textContent='';q.value=company.ticker;report.hidden=false;landing.hidden=true;window.scrollTo(0,0);
 }catch(e){console.error('Escáner: error de renderizado',e);report.hidden=true;landing.hidden=false;status.textContent='No se pudo mostrar el análisis de '+company.ticker+'. Intenta otra búsqueda.';}
}
async function search(openExact=false,writeHistory=true){
 const id=++generation,query=normalize(q.value);clear();status.textContent='';if(!query)return;
 let local=[];try{local=(await load()).filter(x=>normalize(x.ticker).includes(query)||normalize(x.name).includes(query)||normalize(x.aliases).includes(query));}catch{}
 if(id!==generation)return;
 let match=local,live=false;
 if(query.length>=2||openExact){status.textContent=liveCatalog?'Buscando…':'Cargando catálogo de empresas SEC…';try{const rows=await getLiveCatalog();if(id!==generation)return;match=matchesCatalog(rows,query);live=true;if(!match.length&&openExact&&liveCatalog?.origin==='snapshot'){try{const fresh=await getLiveCatalog(true);if(id!==generation)return;match=matchesCatalog(fresh,query);}catch(e){if(id!==generation)return;status.textContent='No se encontró en el catálogo descargado. '+liveError(e);return;}}}catch(e){if(id!==generation)return;if(!local.length){status.textContent=liveError(e);return;}status.textContent='Muestra histórica: '+liveError(e);}}
 if(id!==generation)return;
 if(!match.length){status.textContent=live?'No se encontraron empresas con ese nombre o ticker.':'Escribe al menos dos caracteres o pulsa Buscar.';return;}
 if(openExact){const exact=match.find(x=>normalize(x.ticker)===query||normalize(x.name)===query||normalize(displayName(x))===query||(brands[x.ticker]?.aliases||[]).some(a=>normalize(a)===query));if(exact||match.length===1){await selectLive(exact||match[0],writeHistory);return;}}
 status.textContent=match.length+' coincidencia'+(match.length===1?'':'s')+(live?(liveCatalog?.origin==='snapshot'?' · Catálogo SEC guardado el '+utcStamp(liveCatalog.capturedAt):' · SEC EDGAR'):' · muestra histórica');
 for(const company of match){const li=el('li'),b=el('button',undefined,'scanner-result');b.type='button';const desc=el('span');desc.append(el('strong',displayName(company)),el('small',company.ticker+' · '+company.name));const mark=el('span',undefined,'scanner-result-mark');mark.innerHTML=identityMarkup(company);const group=el('span',undefined,'scanner-result-identity');group.append(mark,desc);b.append(group,el('span','→'));b.addEventListener('click',()=>selectLive(company,writeHistory));li.append(b);list.append(li)}list.hidden=false;hydrateIdentity(list);
}
$('scanner-form').addEventListener('submit',e=>{e.preventDefault();clearTimeout(timer);search(true)});
q.addEventListener('input',()=>{clearTimeout(timer);++generation;clear();status.textContent='';if(normalize(q.value).length>=2)timer=setTimeout(()=>search(false),250)});
async function openURL(){clearTimeout(timer);const ticker=new URLSearchParams(location.search).get('ticker');if(!ticker){++generation;clear();q.value='';status.textContent='';return}q.value=ticker;await search(true,false);}
window.addEventListener('popstate',openURL);if(new URLSearchParams(location.search).has('ticker'))openURL();
})();