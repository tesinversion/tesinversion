(function(){
'use strict';
const $=id=>document.getElementById(id);
const money=n=>Number.isFinite(n)?n.toLocaleString('es-ES',{maximumFractionDigits:6}):'—';
function update(){
 const read=id=>$(id).validity.badInput?NaN:$(id).value===''?null:$(id).valueAsNumber;
 const split=$('split').checked,withWC=$('wc-mode').value==='yes'?true:$('wc-mode').value==='no'?false:null;
 $('split-fields').hidden=!split;$('wc-fields').hidden=withWC!==true;
 const r=window.AIFCF.calculate({ebit:read('ebit'),da:read('da'),total:read('total'),reportedSplit:split,interest:read('interest'),tax:read('tax'),withWC,current:{inventory:read('inv'),receivables:read('rec'),payables:read('pay')},previous:{inventory:read('invPrev'),receivables:read('recPrev'),payables:read('payPrev')},scale:Number($('scale').value),...(split?{maintenance:read('maintenance'),growth:read('growth')}:{})});
 $('fcf-result').textContent=money(r.value);$('capex-result').textContent=money(r.capex.selected);
 $('capex-label').textContent=r.capex.method==='reported'?'Mantenimiento reportado':r.capex.method==='proxy'?'Mantenimiento estimado':r.capex.method==='fallback'?'CAPEX total (sin D&A)':'CAPEX pendiente';
 $('delta-result').textContent=withWC===false?'No aplica':money(r.delta);
 $('fcf-status').textContent=r.missing.length?'Completa o revisa: '+r.missing.join(' · '):'Resultado calculado con la metodología de Arquitectura de la Inversión.';
}
$('fcf-form').addEventListener('submit',e=>e.preventDefault());$('fcf-form').addEventListener('input',update);$('fcf-form').addEventListener('change',update);
$('fcf-form').addEventListener('reset',()=>setTimeout(update,0));update();
})();
