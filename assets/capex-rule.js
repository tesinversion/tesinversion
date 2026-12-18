// Shared rule. All amounts must refer to one fiscal period and scale.
(function(root){
'use strict';
function allocate({total,da,maintenance,growth,aggressive=false,scale=1}){
 const valid=x=>Number.isFinite(x)&&x>=0;
 if(![1,1000,1000000].includes(scale))throw RangeError('Escala');
 const cents=x=>Math.round(x*scale*100);
 const amount=x=>x/(100*scale);
 const hasSplit=maintenance!=null||growth!=null;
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
 if(aggressive!==true)return {...base,method:'total'};
 if(da==null)return {...base,method:'pending',selected:null};
 const delta=cents(total)-cents(da);
 if(delta<100)return {...base,method:'total'};
 return {total,method:'proxy',maintenance:da,growth:amount(delta),selected:da};
}
if(typeof module!=='undefined'&&module.exports)module.exports=allocate;
else root.allocateCapex=allocate;
})(globalThis);
