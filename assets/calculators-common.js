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
const api=Object.freeze({readNumber,numberFormat,percentFormat,parseCSV,setCSVMode});
if(typeof module==='object'&&module.exports)module.exports=api;
else root.AICalcCommon=api;
})(typeof globalThis==='object'?globalThis:this);
