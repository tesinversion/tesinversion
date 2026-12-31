/* Manual per-share valuation. Compound projections use only the entered growth assumption. No network requests or market recommendations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.AIPER=api;api.mount();}})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const finite=x=>positive(x)?x:null;
function evaluate(price,eps,multiple){return {marketPER:positive(price)&&positive(eps)?finite(price/eps):null,estimatedPrice:positive(eps)&&positive(multiple)?finite(eps*multiple):null};}
// Price-only returns, always benchmarked against today's entered market price.
function potentialReturn(price,estimated,years){
 if(!positive(price)||!positive(estimated)||!Number.isInteger(years)||years<0||years>5)return {cumulative:null,annualized:null};
 const ratio=estimated/price;
 const cumulative=(ratio-1)*100;
 const annualized=years>0?(Math.pow(ratio,1/years)-1)*100:null;
 return {cumulative:Number.isFinite(cumulative)?cumulative:null,annualized:Number.isFinite(annualized)?annualized:null};
}
function projectEPS(eps,rate,n){
 if(!positive(eps)||typeof rate!=='number'||!Number.isFinite(rate)||rate< -100||!Number.isInteger(n)||n<0||n>5)return null;
 const value=eps*Math.pow(1+rate/100,n);return Number.isFinite(value)?value:null;
}
// Presentation only: keep every evaluation on the original, unrounded inputs.
const displayNumber=new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
function formatAmount(x){
 if(typeof x!=='number'||!Number.isFinite(x))return '—';
 return x!==0&&(Math.abs(x)<0.005||Math.abs(x)>=1e12)?x.toExponential(2).replace('.',','):displayNumber.format(x);
}
function mount(){
 const $=id=>document.getElementById(id),ids=['marketPrice','eps0','targetPER','eps1','eps2','eps3','eps4','eps5','eps-growth'];
 if(!$('perResult'))return;
 const read=id=>AICalcCommon.readNumber($(id)),nf=displayNumber;
 const fmt=formatAmount;
 const mult=x=>x===null?'—':fmt(x)+'x';
 const formatEPS=formatAmount;
 const percent=x=>x===null?'—':(x>0?'+':'')+(Math.abs(x)>=1e9?x.toExponential(2).replace('.',','):nf.format(x===0?0:x))+'%';
 function showReturn(id,x){
  const el=$(id);el.textContent=percent(x);
  el.classList.toggle('per-positive',x!==null&&x>0);
  el.classList.toggle('per-negative',x!==null&&x<0);
 }
 function calc(){
  const price=read('marketPrice'),eps=read('eps0'),target=read('targetPER'),year=new Date().getFullYear(),currency=$('currency').value;
  $('year').value=String(year);$('per-base-label').textContent=String(year);
  const growth=$('eps-mode-growth').checked,rate=read('eps-growth');
  $('manual-projection').hidden=growth;$('growth-projection').hidden=!growth;
  const now=evaluate(price,eps,target);
  $('result-year-0').textContent=String(year);$('projected-eps-0').textContent=formatEPS(eps);$('forward-0').textContent=mult(now.marketPER);$('price-0').textContent=fmt(now.estimatedPrice);
  $('per-value').textContent=fmt(now.estimatedPrice);
  $('per-market-display').textContent=fmt(positive(price)?price:null);
  const gap=potentialReturn(price,now.estimatedPrice,0).cumulative;
  showReturn('per-gap',gap);showReturn('return-0',gap);showReturn('annual-0',null);
  $('per-context').textContent=gap===null?'Introduce el precio actual, el EPS y el PER objetivo para comparar ambos valores.':gap>0?'Según tus supuestos, el valor estimado hoy está por encima del precio actual.':gap<0?'Según tus supuestos, el valor estimado hoy está por debajo del precio actual.':'Según tus supuestos, el valor estimado hoy coincide con el precio actual.';
  $('actual-per').textContent=mult(now.marketPER);$('target-per-display').textContent=mult(positive(target)?target:null);
  $('resultCompany').textContent=$('company').value.trim().slice(0,120);$('per-unit').textContent=currency+' · por acción';
  $('f1').textContent=now.estimatedPrice===null?'':fmt(eps)+' × '+fmt(target)+' = '+fmt(now.estimatedPrice)+' '+currency;
  for(let i=1;i<=5;i++){
   const label=String(year+i);
   $('eps-year-'+i).textContent=label;
   $('result-year-'+i).textContent=label;
   const projected=growth?projectEPS(eps,rate,i):read('eps'+i);
   $('projected-eps-'+i).textContent=formatEPS(projected);
   const r=evaluate(price,projected,target);
   $('forward-'+i).textContent=mult(r.marketPER);$('price-'+i).textContent=fmt(r.estimatedPrice);
   const returns=potentialReturn(price,r.estimatedPrice,i);
   showReturn('return-'+i,returns.cumulative);showReturn('annual-'+i,returns.annualized);
  }
  const warnings=[];
  if($('marketPrice').value!==''&&!positive(price))warnings.push('Introduce un precio actual positivo.');
  if($('targetPER').value!==''&&!positive(target))warnings.push('Introduce un PER objetivo positivo.');
  if(growth&&$('eps-growth').value!==''&&(!Number.isFinite(rate)||rate< -100))warnings.push('Introduce una tasa igual o superior a −100%.');
  if(($('eps0').value!==''&&eps<=0)||(!growth&&[1,2,3,4,5].some(i=>$('eps'+i).value!==''&&read('eps'+i)<=0)))warnings.push('Un EPS igual a cero o negativo no admite valoración por PER.');
  $('status').textContent=warnings.join(' ');
 }
 window.calc=calc;
 document.addEventListener('input',e=>{if(['company',...ids].includes(e.target.id))calc();});
 $('currency').addEventListener('change',calc);
 $('eps-mode-manual').addEventListener('change',calc);$('eps-mode-growth').addEventListener('change',calc);
 window.addEventListener('pageshow',calc);document.addEventListener('visibilitychange',()=>{if(!document.hidden)calc();});
 $('clear').addEventListener('click',()=>{ids.forEach(id=>$(id).value='');calc();});
 calc();
}
return Object.freeze({evaluate,projectEPS,potentialReturn,formatAmount,mount});
});
