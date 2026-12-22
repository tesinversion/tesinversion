(function(){
'use strict';
const $=id=>document.getElementById(id);
const ids=['ebit','da','total','interest','tax','reportedNetIncome','maintenance','growth','inv','rec','pay','deferred','invPrev','recPrev','payPrev','deferredPrev'];
const required=['ebit','da','interest','tax'];
const balances=['inv','rec','pay','deferred','invPrev','recPrev','payPrev','deferredPrev'];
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
function mode(on){window.AICalcCommon.setCSVMode($,on);}
$('manualTab').addEventListener('click',()=>mode(false));
$('importTab').addEventListener('click',()=>mode(true));
$('pickCsv').addEventListener('click',()=>$('fcf-csv').click());
function mark(text){$('ai-origin-label').textContent=text;}
function clear(){
 ids.forEach(id=>$(id).value='');$('company').value='';$('year').value='';$('split').checked=false;$('wc-mode').value='';$('fcf-csv').value='';$('fcf-csv-status').textContent='';mark('Datos manuales');update();
}
$('fcf-example').addEventListener('click',()=>{clear();$('company').value='Empresa de ejemplo';$('year').value='2025';$('currency').value='USD';$('scale').value='1000000';$('wc-mode').value='no';for(const [id,v] of Object.entries({ebit:100,da:20,total:30,interest:-5,tax:20,reportedNetIncome:80}))$(id).value=v;mark('Cifras de ejemplo');update();});
$('fcf-csv-template').addEventListener('click',()=>{const physical=$('wc-mode').value==='yes',split=$('split').checked;
 const rows={ebit:100,da:20,total:30,interest:-5,tax:20,reportedNetIncome:80,scale:Number($('scale').value),withWC:physical?1:0,reportedSplit:split?1:0,...(split?{maintenance:15,growth:15}:{}),...(physical?{inv:30,rec:20,pay:25,deferred:5,invPrev:24,recPrev:19,payPrev:23,deferredPrev:4}:{})};const blob=new Blob(['campo,valor\n'+Object.entries(rows).map(x=>x.join(',')).join('\n')+'\n'],{type:'text/csv'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='plantilla-fcf.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('fcf-csv').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{
 if(file.size>100000)throw Error('El CSV supera 100 KB.');
 const d=window.AICalcCommon.parseCSV(await file.text(),[...ids,'scale','withWC','reportedSplit']);
 const valid=(id)=>Number.isFinite(d[id]);if(!required.every(valid)||![1,1000,1000000].includes(d.scale)||![0,1].includes(d.withWC)||![0,1].includes(d.reportedSplit)||(!d.reportedSplit&&!valid('total'))||(d.reportedSplit&&!['maintenance','growth'].every(valid))||(d.withWC&&!balances.every(valid)))throw Error('Revisa las cifras, la escala y las opciones de capital de trabajo y CAPEX de la plantilla.');
 if(ids.some(id=>valid(id)&&!['ebit','interest','tax','reportedNetIncome'].includes(id)&&d[id]<0))throw Error('Los importes de inventarios, cuentas comerciales, CAPEX y D&A no pueden ser negativos.');
 const test=window.AIFCF.calculate({ebit:d.ebit,da:d.da,total:d.total,interest:d.interest,tax:d.tax,reportedNetIncome:d.reportedNetIncome,scale:d.scale,reportedSplit:!!d.reportedSplit,...(d.reportedSplit?{maintenance:d.maintenance,growth:d.growth}:{}),withWC:!!d.withWC,current:{inventory:d.inv,receivables:d.rec,payables:d.pay,deferredRevenue:d.deferred,deferredRevenueState:'imported'},previous:{inventory:d.invPrev,receivables:d.recPrev,payables:d.payPrev,deferredRevenue:d.deferredPrev,deferredRevenueState:'imported'}});
 if(test.value===null)throw Error('Revisa: '+test.missing.join(' · '));
 if($('company').value==='Empresa de ejemplo'){$('company').value='';$('year').value='';}
 ids.forEach(id=>$(id).value=d[id]??'');$('scale').value=String(d.scale);$('split').checked=!!d.reportedSplit;$('wc-mode').value=d.withWC?'yes':'no';mark('Datos CSV');$('fcf-csv-status').textContent='CSV importado. Revisa empresa, moneda y ejercicio.';update();
 }catch(err){$('fcf-csv-status').textContent=err.message;}finally{e.target.value='';}});
$('fcf-form').addEventListener('input',e=>{if(e.target.id!=='fcf-csv')mark('Datos manuales');});
$('fcf-form').addEventListener('submit',e=>e.preventDefault());$('fcf-form').addEventListener('input',update);$('fcf-form').addEventListener('change',update);
$('fcf-form').addEventListener('reset',()=>setTimeout(clear,0));update();
})();
