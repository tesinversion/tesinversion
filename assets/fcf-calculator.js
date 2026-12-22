(function(){
'use strict';
const $=id=>document.getElementById(id);
const ids=['ebit','da','total','interest','tax','reportedNetIncome','maintenance','growth','inv','rec','pay','deferred','invPrev','recPrev','payPrev','deferredPrev'];
const money=n=>Number.isFinite(n)?n.toLocaleString('es-ES',{maximumFractionDigits:6}):'—';
function update(){
 const read=id=>$(id).validity.badInput?NaN:$(id).value===''?null:$(id).valueAsNumber;
 const split=$('split').checked,withWC=$('wc-mode').value==='yes'?true:$('wc-mode').value==='no'?false:null;
 $('split-fields').hidden=!split;$('wc-fields').hidden=withWC!==true;
 const r=window.AIFCF.calculate({ebit:read('ebit'),da:read('da'),total:read('total'),reportedSplit:split,interest:read('interest'),tax:read('tax'),reportedNetIncome:read('reportedNetIncome'),withWC,current:{inventory:read('inv'),receivables:read('rec'),payables:read('pay'),deferredRevenue:read('deferred'),deferredRevenueState:'imported'},previous:{inventory:read('invPrev'),receivables:read('recPrev'),payables:read('payPrev'),deferredRevenue:read('deferredPrev'),deferredRevenueState:'imported'},scale:Number($('scale').value),...(split?{maintenance:read('maintenance'),growth:read('growth')}:{})});
 $('fcf-result').textContent=money(r.value);$('net-result').textContent=money(r.netIncome);$('conversion-result').textContent=Number.isFinite(r.conversion)?money(r.conversion)+' %':'—';$('capex-result').textContent=money(r.capex.selected);
 $('capex-label').textContent=r.capex.method==='reported'?'Mantenimiento reportado':r.capex.method==='proxy'?'Mantenimiento estimado':r.capex.method==='fallback'?'CAPEX total (sin D&A)':'CAPEX pendiente';
 $('delta-block').hidden=withWC!==true;$('delta-result').textContent=withWC===false?'No aplica':money(r.delta); $('ai-report-download').disabled=r.value===null;$('ai-report-add').disabled=r.value===null;
 $('unit').textContent=$('currency').value+' · '+$('scale').selectedOptions[0].textContent+' · '+($('year').value?'FY '+$('year').value:'Ejercicio pendiente');
 $('resultCompany').textContent=$('company').value.trim()||'Empresa no indicada';
 $('interpretation').textContent=r.value===null?'Introduce las cifras para calcular el flujo de caja libre.':r.value<0?'El flujo de caja libre calculado es negativo.':r.value===0?'El flujo de caja libre calculado es cero.':'El flujo de caja libre calculado es positivo.';
 $('fcf-equation').textContent=r.value===null?'':money(read('ebit'))+' + '+money(read('da'))+' − '+money(r.capex.selected)+' + ('+money(read('interest'))+') − ('+money(read('tax'))+')'+(withWC===true?' − ('+money(r.delta)+')':'')+' = '+money(r.value);
 $('fcf-status').textContent=ids.every(id=>$(id).value===''&&!$(id).validity?.badInput)?'Introduce las cifras del ejercicio y selecciona el modelo de negocio.':r.missing.length?'Completa o revisa: '+r.missing.join(' · '):'Resultado calculado con la metodología de Arquitectura de la Inversión.';
}
function mark(text){$('ai-origin-label').textContent=text;}
function clear(){
 ids.forEach(id=>$(id).value='');$('company').value='';$('year').value='';$('split').checked=false;$('wc-mode').value='';mark('Datos manuales');update();
}
$('fcf-form').addEventListener('input',e=>{mark('Datos manuales');});
$('fcf-form').addEventListener('submit',e=>e.preventDefault());$('fcf-form').addEventListener('input',update);$('fcf-form').addEventListener('change',update);
$('fcf-form').addEventListener('reset',()=>setTimeout(clear,0));update();
})();
