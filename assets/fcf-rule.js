// Metodología Arquitectura de la Inversión. Una sola fórmula; no imputar faltantes.
(function(root){
'use strict';
const allocate=typeof module!=='undefined'&&module.exports?require('./capex-rule.js'):root.allocateCapex;
const finite=Number.isFinite;
const wc=x=>{
 if(!x||![x.inventory,x.receivables,x.payables].every(v=>finite(v)&&v>=0))return null;
 const d=x.deferredRevenue,state=x.deferredRevenueState;
 if(state!==undefined&&!['imported','not_reported'].includes(state))return null;
 if(state==='imported'&&!finite(d)||state==='not_reported'&&d!=null)return null;
 if(d!=null&&(!finite(d)||d<0))return null;
 const value=x.inventory+x.receivables-x.payables-(d??0);
 return finite(value)?value:null;
};
// Metodología propia: intereses con signo de ingreso (+) o gasto (-).
function netIncome({ebit,da,interest,tax}={}){
 if(![ebit,da,interest,tax].every(finite)||da<0)return null;
 const value=ebit+interest-tax; // (EBIT + D&A) - D&A
 return finite(value)?value:null;
}
function conversion(fcf,net){
 if(!finite(fcf)||!finite(net)||net<=0)return null;
 const value=fcf/net*100;
 return finite(value)?value:null;
}
function calculate({ebit,da,total,maintenance,growth,reportedSplit,interest,tax,withWC,current,previous,scale=1}){
 const capex=allocate({total,da,maintenance,growth,reportedSplit,scale}),missing=[];
 for(const [key,val] of [['EBIT',ebit],['D&A del flujo operativo',da],['Intereses netos del P&L',interest],['Impuesto del P&L',tax]])if(!finite(val)||(key.startsWith('D&A')&&val<0))missing.push(key);
 if(capex.selected==null)missing.push('CAPEX de mantenimiento');
 if(withWC!==true&&withWC!==false)missing.push('Aplicabilidad del Working Capital');
 const curr=withWC===true?wc(current):null,prev=withWC===true?wc(previous):null;
 const delta=withWC===false?0:finite(curr)&&finite(prev)?curr-prev:null;
 if(withWC===true&&!finite(delta))missing.push('Dos cierres de Working Capital');
 const value=missing.length?null:ebit+da-capex.selected+interest-tax-delta;
 const net=netIncome({ebit,da,interest,tax});
 return {value:finite(value)?value:null,netIncome:net,conversion:conversion(value,net),missing,capex,delta:withWC===false?null:delta,currentWC:curr,previousWC:prev,withWC};
}
// Revisión por identidad estable; SIC solo cuando identifica claramente actividad física o digital.
function wcPolicy(company){
 const cik=String(company?.cik??'').replace(/^0+/,'');
 if(['1018724','320193','909832'].includes(cik))return true;
 if(['1326801','789019','1652044'].includes(cik))return false;
 const sic=String(company?.sic??'');if(!/^\d{4}$/.test(sic))return null;
 const n=Number(sic);
 if((n>=2000&&n<=3999)||(n>=5000&&n<=5999))return true;
 if(n>=7370&&n<=7379)return false;
 return null;
}
if(typeof module!=='undefined'&&module.exports)module.exports={calculate,wcPolicy,wc,netIncome,conversion};
else root.AIFCF=Object.freeze({calculate,wcPolicy,wc,netIncome,conversion});
})(globalThis);
