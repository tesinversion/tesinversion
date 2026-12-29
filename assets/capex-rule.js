// Shared rule. All amounts must refer to one fiscal period and scale.
(function(root){
'use strict';
function allocate({total,da,maintenance,growth,reportedSplit=false,scale=1}){
 const valid=x=>Number.isFinite(x)&&x>=0;
 if(![1,1000,1000000].includes(scale))throw RangeError('Escala');
 const cents=x=>Math.round(x*scale*100);
 const amount=x=>x/(100*scale);
 const hasSplit=reportedSplit===true||maintenance!=null||growth!=null;
 const data=[total,da,maintenance,growth].filter(x=>x!=null);
 if(data.some(x=>!valid(x)||!Number.isSafeInteger(cents(x))))return {method:'invalid'};
 if(hasSplit){
  if(maintenance==null||growth==null)return {method:'incomplete'};
  const sum=cents(maintenance)+cents(growth);
  if(!Number.isSafeInteger(sum)||total!=null&&sum!==cents(total))return {method:'conflict'};
  return {method:'reported',total:total??amount(sum),maintenance,growth,selected:maintenance};
 }
 if(total==null)return {method:'missing'};
 const base={total,maintenance:null,growth:null,selected:total};
 if(da==null)return {...base,method:'fallback'};
 const delta=cents(total)-cents(da);
 const m=delta>0?da:total;
 return {total,method:'proxy',maintenance:m,growth:amount(Math.max(0,delta)),selected:m};
}
if(typeof module!=='undefined'&&module.exports)module.exports=allocate;
else root.allocateCapex=allocate;
})(globalThis);
