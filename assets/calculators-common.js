/* Shared calculator input, CSV syntax and display helpers. No network or storage. */
(function(root){
'use strict';
function readNumber(input){const s=String(input.value).trim();return s===''?NaN:Number(s);}
function numberFormat(){return new Intl.NumberFormat('es-ES',{maximumFractionDigits:2,useGrouping:'always'});}
function percentFormat(minimumFractionDigits=2){return new Intl.NumberFormat('es-ES',{minimumFractionDigits,maximumFractionDigits:2});}
function parseCSV(content,allowed,opts={}){
 const lines=content.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 if(lines.shift()!=='campo,valor')throw Error(opts.headerError||'Usa la plantilla CSV.');
 const data={};
 for(const line of lines){
  const c=line.split(',');
  if(c.length!==2||!allowed.includes(c[0])||Object.hasOwn(data,c[0])||!c[1].trim()||!Number.isFinite(Number(c[1]))||(opts.nonnegative&&Number(c[1])<0))throw Error(opts.fieldError||'Campos inválidos o repetidos. Usa punto decimal.');
  data[c[0]]=Number(c[1]);
 }
 return data;
}
function setCSVMode(get,on){get('importBox').classList.toggle('hide',!on);for(const [id,active] of [['manualTab',!on],['importTab',on]]){get(id).classList.toggle('active',active);get(id).setAttribute('aria-pressed',String(active));}}
// Presentation only. Amounts already use the scale chosen in the form.
function amountLabel(amount,scale,currency){
 const name=currency==='Otra'?'en la moneda seleccionada':currency;
 if(scale==='unidades')return amount+' '+name;
 const units=scale==='millones'?(amount==='1'?'millón':'millones'):'mil';
 return amount+' '+units+' '+(currency!=='Otra'&&scale==='millones'?'de ':'')+name;
}
function fiscalLabel(mode,period,year){
 const balance=mode==='posicion-financiera'||mode==='working-capital';
 if(mode==='cagr')return 'Ejercicios fiscales '+year;
 if(period==='FY')return (balance?'Cierre fiscal de ':'Ejercicio fiscal ')+year;
 const quarter={Q1:'primer',Q2:'segundo',Q3:'tercer',Q4:'cuarto'}[period];
 if(!quarter)return 'Período pendiente';
 const title=quarter+' trimestre fiscal de '+year+' ('+period+')';
 return balance?'Cierre del '+title:title[0].toUpperCase()+title.slice(1);
}
function markManual(tag){
 if(!tag)return;
 tag.textContent=tag.textContent.startsWith('Datos CSV')?'Datos CSV + cambios manuales':'Datos manuales · editables';
}
const api=Object.freeze({fiscalLabel,amountLabel,markManual,readNumber,numberFormat,percentFormat,parseCSV,setCSVMode});
if(typeof module==='object'&&module.exports)module.exports=api;
else {
 root.AICalcCommon=api;
 // Group reference cards beside the relevant task on desktop, without changing
 // any calculation, preserving the existing source order on small screens.
 function arrangeCalculator(){
  const workspace=document.querySelector('.ai-calculator .workspace');
  const below=document.querySelector('.ai-calculator .below');
  const inputs=workspace?.querySelector('#tus-datos');
  const results=workspace?.querySelector('#resultados');
  const jump=workspace?.querySelector('.ai-mobile-result');
  const formula=below?.querySelector('.ai-formula-panel');
  const guide=below?.querySelector('.ai-source-guide');
  if(!inputs||!results||!jump||!formula||!guide)return;
  const wcNote=!document.querySelector('#wc-history')&&document.querySelector('.wc-note-after');
  const note=results.querySelector('.ai-metric-note')||wcNote;
  const noteParent=note?.parentNode,noteNext=note?.nextSibling;
  const shortForm=/\/(?:ebitda|cagr|posicion-financiera)\/?$/.test(location.pathname);
  const isROIC=/\/roic\/?$/.test(location.pathname);
  const query=matchMedia('(min-width: 721px)');
  const left=document.createElement('div'),right=document.createElement('div');
  left.className=right.className='ai-calc-stack';
  const update=()=>{
   const active=document.activeElement;
   if(query.matches){
    if(left.parentNode===workspace)return;
    workspace.prepend(left);workspace.append(right);
    left.append(inputs,guide);right.append(results,formula);
    if(shortForm&&note)left.append(note);
    else if(isROIC&&note)right.append(note);
    else if(wcNote)(left.offsetHeight<right.offsetHeight?left:right).append(wcNote);
    below.hidden=true;
   }else{
    if(left.parentNode!==workspace)return;
    workspace.insertBefore(inputs,jump);workspace.append(results);
    if(note&&(shortForm||isROIC||wcNote))noteParent.insertBefore(note,noteNext);
    below.append(formula,guide);below.hidden=false;
    left.remove();right.remove();
   }
   if(active&&active!==document.body&&document.activeElement!==active&&active.isConnected)active.focus({preventScroll:true});
  };
  update();query.addEventListener('change',update);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',arrangeCalculator,{once:true});
 else arrangeCalculator();
}
})(typeof globalThis==='object'?globalThis:this);
