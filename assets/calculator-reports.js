/* Explicit local report selection; no automatic persistence or data upload. */
(()=>{'use strict';
const PDF=window.AIReportPDF;if(!PDF)return;
const $=id=>document.getElementById(id),mode=location.pathname.split('/').filter(Boolean)[1],KEY='ai-financial-reports-session-v1';
const configs={
 'free-cash-flow':{title:'Free Cash Flow (FCF)',main:['Free Cash Flow','fcf-result'],inputs:[['EBIT','ebit'],['D&A del flujo operativo','da'],['Intereses netos P&L','interest'],['Impuestos P&L','tax'],['CAPEX total','total']],metrics:[['Beneficio neto metodológico','net-result'],['Conversión FCF','conversion-result']],formula:'FCF = EBIT + D&A - CAPEX mantenimiento + intereses netos - impuestos - variación WC aplicable',equation:'fcf-status'},
 roic:{title:'Retorno sobre capital invertido (ROIC)',main:['ROIC','roic'],inputs:[['EBIT','ebit'],['Tasa impositiva (%)','tax'],['Patrimonio neto','equity'],['Deuda financiera CP','short'],['Deuda financiera LP','long'],['Valores negociables CP','invest']],metrics:[['NOPAT','nopat'],['Capital invertido','average']],formula:'ROIC = NOPAT / capital invertido x 100',equation:'formulaROIC'},
 ebitda:{title:'EBITDA y margen operativo',main:['EBITDA','ebitda'],inputs:[['Ingresos','revenue'],['EBIT','ebit'],['Depreciación y amortización','da']],metrics:[['Margen EBITDA','ebitdaMargin'],['Margen operativo','ebitMargin']],formula:'EBITDA = EBIT + D&A',equation:'f1'},
 'posicion-financiera':{title:'Posición financiera',main:['Posición financiera neta','net'],inputs:[['Deuda financiera CP','short'],['Deuda financiera LP','long'],['Efectivo y equivalentes','cash'],['Inversiones líquidas CP','securities']],metrics:[['Deuda financiera total','debt'],['Caja total','liquid']],formula:'Posición financiera = deuda financiera total - caja total',equation:'f3'},
 'beneficio-neto':{title:'Beneficio neto y margen neto',main:['Beneficio neto metodológico','net'],inputs:[['Ingresos','revenue'],['EBIT','ebit'],['Intereses netos P&L','interestNet'],['Impuesto sobre beneficios','tax'],['D&A del flujo operativo','da'],['Beneficio neto reportado','reported']],metrics:[['Margen neto','netMargin'],['Beneficio metodológico antes de impuestos','pretax']],formula:'Beneficio neto metodológico = EBITDA - D&A + intereses netos - impuestos',equation:'f1'},
 cagr:{title:'Crecimiento anual compuesto (CAGR)',main:['CAGR','cagr'],inputs:[['Valor inicial','initial'],['Valor final','final'],['Ejercicio inicial','startYear'],['Ejercicio final','endYear']],metrics:[['Crecimiento acumulado','totalGrowth'],['Años transcurridos','years']],formula:'CAGR = [(valor final / valor inicial)^(1/n) - 1] x 100',equation:'f1'},
 'working-capital':{title:'Working Capital operativo',main:['Working Capital operativo','wc'],inputs:[['Inventarios','inventory'],['Cuentas por cobrar','receivables'],['Cuentas por pagar','payables'],['Ingresos diferidos corrientes (0 si no reportados)','deferredRevenue'],['Ventas anuales','sales']],metrics:[['Working Capital / ventas','ratio'],['Inventarios + cuentas por cobrar','assets']],formula:'Working Capital = inventarios + cuentas por cobrar - cuentas por pagar - ingresos diferidos corrientes',equation:'f1'}
};
const config=configs[mode],panel=$('ai-report-panel'),basket=$('ai-report-basket');if(!panel&&!basket)return;
const trim=(s,n=120)=>String(s??'').trim().replace(/\s+/g,' ').slice(0,n);
const val=id=>trim($(id)?.value,140),out=id=>trim($(id)?.textContent,420),pending=s=>!s||s==='—'?'Pendiente':s;
// Preserve entered precision, localize separators, keep scientific notation explicit.
function inputValue(id){const s=val(id);if(!s)return 'Pendiente';if(['startYear','endYear'].includes(id))return s;const m=s.match(/^([+-]?)(\d+)(?:\.(\d+))?$/);return m?m[1]+m[2].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(m[3]===undefined?'':','+m[3]):s.replace('.',',');}
function snapshot(){
 if(!config)throw Error('Calculadora no disponible.');
 if(typeof window.calc==='function')window.calc();
 const primary=out(config.main[1]),company=val('company');
 if(!primary||primary==='—')throw Error('Completa el cálculo antes de descargarlo.');
 if(!company||company.length>120)throw Error('Indica el nombre de la empresa.');
 const year=mode==='cagr'?val('startYear')+'–'+val('endYear'):val('year'),period=mode==='cagr'?'Ejercicios fiscales':val('period')||'FY';
 if(mode==='cagr'&&!val('metric'))throw Error('Indica la métrica del CAGR.');
 if(mode==='free-cash-flow'&&(!/^\d{4}$/.test(year)||Number(year)<1900||Number(year)>2100))throw Error('Indica un ejercicio fiscal válido.');
 const currency=val('currency'),scale=trim($('scale')?.selectedOptions?.[0]?.textContent||val('scale'));
 const context=[mode==='cagr'?val('metric'):'',window.AICalcCommon.fiscalLabel(mode,period,year),currency,scale].filter(Boolean).join(' · ');
 const origin=out('ai-origin-label')||trim(document.querySelector('.intro .tag')?.textContent||'Datos del formulario');
 const label=mode==='posicion-financiera'?out('resultLabel'):config.main[0];
 const sources=$('secSources')&&!$('secSources').hidden?[...new Set([...$('secFields').querySelectorAll('a[href]')].map(a=>a.href).filter(x=>/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//.test(x)))].slice(0,2):[];
 const exampleLink=$('ai-result-origin')?.querySelector('a[href]');
 if(!sources.length&&exampleLink&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//.test(exampleLink.href))sources.push(exampleLink.href);
 const r={mode,key:JSON.stringify([mode,company.toLowerCase(),year,period,currency,scale,mode==='cagr'?val('metric').toLowerCase():'']),title:config.title,company,context,origin,primary:[label,primary],inputs:config.inputs.map(([label,id])=>[label,inputValue(id)]),metrics:config.metrics.map(([label,id])=>[label,pending(out(id))]),formulas:[config.formula,out(config.equation)].filter(Boolean),interpretation:out('interpretation'),check:mode==='beneficio-neto'?out('checkText'):'',sources};
 if(mode==='free-cash-flow'){
  r.inputs.push([out('capex-label'),pending(out('capex-result'))],['Variación WC',pending(out('delta-result'))]);
  if(val('wc-mode')==='yes')r.check='WC = inventarios + clientes - proveedores - ingresos diferidos. Variación entre cierres consecutivos.';
  r.formulas=[config.formula];
  r.interpretation='Estimación con la metodología de Arquitectura de la Inversión. El FCF no es una cifra reportada.';
 }
 if(!PDF.validReport(r))throw Error('Revisa el nombre, las cifras y la longitud de los campos.');
 // Verify layout before saving; a stored report is an immutable snapshot of the click.
 PDF.makePDF([r]);return r;
}
function read(){try{const a=JSON.parse(sessionStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(PDF.validReport).slice(0,18):[];}catch{return [];}}
function write(rows){try{if(rows.length)sessionStorage.setItem(KEY,JSON.stringify(rows));else sessionStorage.removeItem(KEY);}catch{throw Error('El navegador bloquea la selección temporal. Puedes descargar el PDF individual.');}}
function safeFile(s){return String(s).normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^a-zA-Z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,70)||'informe';}
function download(rows,name){const blob=new Blob([PDF.makePDF(rows)],{type:'application/pdf'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
const status=$('ai-report-status'),message=s=>{if(status)status.textContent=s;};
function refresh(){
 const rows=read(),list=$('ai-report-list'),count=$('ai-report-count'),button=$('ai-report-download-all'),clear=$('ai-report-clear');if(count)count.textContent=rows.length+' '+(rows.length===1?'informe seleccionado':'informes seleccionados');if(button)button.disabled=!rows.length;if(clear)clear.disabled=!rows.length;
 if(list){list.replaceChildren();rows.forEach((r,i)=>{const item=document.createElement('li'),desc=document.createElement('span'),remove=document.createElement('button');desc.textContent=r.title+' · '+r.company+' · '+r.context+' · '+r.primary[1];remove.type='button';remove.textContent='Quitar';remove.setAttribute('aria-label','Quitar '+r.title+' de '+r.company);remove.addEventListener('click',()=>{try{const next=read();next.splice(i,1);write(next);refresh();message('Informe retirado.');}catch(e){message(e.message);}});item.append(desc,remove);list.append(item);});}
}
function act(fn){try{fn();}catch(e){message(e.message||'No se pudo generar el PDF.');}}
$('ai-report-download')?.addEventListener('click',()=>act(()=>{const r=snapshot();download([r],safeFile(r.company)+'-'+safeFile(r.mode));message('PDF generado.');}));
$('ai-report-add')?.addEventListener('click',()=>act(()=>{const r=snapshot(),rows=read(),i=rows.findIndex(x=>x.key===r.key);if(i>=0)rows[i]=r;else{if(rows.length>=18)throw Error('La selección admite hasta 18 informes. Quita alguno antes de añadir otro.');rows.push(r);}write(rows);refresh();message(i>=0?'Informe actualizado.':'Informe añadido a la selección.');}));
$('ai-report-download-all')?.addEventListener('click',()=>act(()=>{const rows=read();if(!rows.length)throw Error('Añade al menos un informe.');download(rows,'arquitectura-informe-consolidado');message('PDF consolidado generado.');}));
$('ai-report-clear')?.addEventListener('click',()=>act(()=>{write([]);refresh();message('Selección eliminada.');}));
window.addEventListener('pageshow',refresh);refresh();
})();
