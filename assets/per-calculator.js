/* Manual per-share valuation. No automatic forecasts, network requests, or market recommendations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.AIPER=api;api.mount();}})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const finite=x=>positive(x)?x:null;
function evaluate(price,eps,multiple){return {marketPER:positive(price)&&positive(eps)?finite(price/eps):null,estimatedPrice:positive(eps)&&positive(multiple)?finite(eps*multiple):null};}
function mount(){
 const $=id=>document.getElementById(id),ids=['marketPrice','eps0','targetPER','eps1','eps2','eps3','eps4','eps5'];
 if(!$('perResult'))return;
 const read=id=>AICalcCommon.readNumber($(id)),nf=new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
 const fmt=x=>x===null||!Number.isFinite(x)?'—':x>0&&(x<0.005||x>=1e12)?x.toExponential(4):nf.format(x);
 const mult=x=>x===null?'—':fmt(x)+'x';
 function calc(){
  const price=read('marketPrice'),eps=read('eps0'),target=read('targetPER'),year=read('year'),validYear=Number.isInteger(year)&&year>=1900&&year<=2196,currency=$('currency').value;
  const now=evaluate(price,eps,target);
  $('per-value').textContent=fmt(now.estimatedPrice);
  $('actual-per').textContent=mult(now.marketPER);$('target-per-display').textContent=mult(positive(target)?target:null);
  $('resultCompany').textContent=$('company').value.trim().slice(0,120);$('per-unit').textContent=currency+' · por acción';
  $('f1').textContent=now.estimatedPrice===null?'':fmt(eps)+' × '+fmt(target)+' = '+fmt(now.estimatedPrice)+' '+currency;
  for(let i=1;i<=5;i++){
   const label=validYear?String(year+i-1):'Año '+i;
   $('eps-year-'+i).textContent=validYear?label:'año '+i;
   $('result-year-'+i).textContent=label;
   const r=evaluate(price,read('eps'+i),target);
   $('forward-'+i).textContent=mult(r.marketPER);$('price-'+i).textContent=fmt(r.estimatedPrice);
  }
  const warnings=[];
  if($('marketPrice').value!==''&&!positive(price))warnings.push('Introduce un precio actual positivo.');
  if($('targetPER').value!==''&&!positive(target))warnings.push('Introduce un PER objetivo positivo.');
  if($('year').value!==''&&!validYear)warnings.push('Introduce un primer ejercicio fiscal válido.');
  if(ids.slice(1).filter(id=>id.startsWith('eps')).some(id=>$(id).value!==''&&read(id)<=0))warnings.push('Un EPS igual a cero o negativo no admite valoración por PER.');
  $('status').textContent=warnings.join(' ');
 }
 window.calc=calc;
 document.addEventListener('input',e=>{if(['company','year',...ids].includes(e.target.id))calc();});
 $('currency').addEventListener('change',calc);
 $('clear').addEventListener('click',()=>{ids.forEach(id=>$(id).value='');calc();});
 calc();
}
return Object.freeze({evaluate,mount});
});
