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
 const delta=withWC===false?0:withWC===true?wcChange(current,previous,null,null,null).delta:null;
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
// Shared diagnostics for both manual and SEC inputs. 365 days by convention.
const safe=x=>finite(x)?x:null,nonneg=x=>finite(x)&&x>=0;
function wcMetrics(x,sales){
 const assets=x&&nonneg(x.inventory)&&nonneg(x.receivables)?safe(x.inventory+x.receivables):null;
 const value=wc(x),ratio=value!==null&&finite(sales)&&sales>0?safe(value/sales*100):null;
 return {assets,wc:value,ratio,state:value===null||value===0?'neutral':value<0?'negative':'positive',band:ratio===null?'unavailable':ratio<0?'negative':ratio<=20?'reference':'elevated'};
}
function wcChange(current,previous,sales,cost,previousSales){
 const a=wcMetrics(current,sales),b=wcMetrics(previous,previousSales);
 const delta=a.wc!==null&&b.wc!==null?safe(a.wc-b.wc):null;
 const keys=['inventory','receivables','payables'];
 const ccc=current&&previous&&keys.every(k=>nonneg(current[k])&&nonneg(previous[k]))&&finite(sales)&&sales>0&&finite(cost)&&cost>0?safe(365*((current.inventory/2+previous.inventory/2)/cost+(current.receivables/2+previous.receivables/2)/sales-(current.payables/2+previous.payables/2)/cost)):null;
 const contributions=delta!==null?{inventory:safe(current.inventory-previous.inventory),receivables:safe(current.receivables-previous.receivables),payables:safe(previous.payables-current.payables),deferredRevenue:safe((previous.deferredRevenue??0)-(current.deferredRevenue??0))}:null;
 return {...a,delta,ccc,contributions:contributions&&Object.values(contributions).every(finite)?contributions:null,ratioDelta:a.ratio!==null&&b.ratio!==null?safe(a.ratio-b.ratio):null,cashImpact:delta===null?null:-delta};
}
// Canonical SEC adapter: no financial formula or fallback depends on the issuer.
// A special presentation may change the verified source fields, never the equation.
const issuer=x=>String(x??'').replace(/^0+/,'');
function sourceURL(entry){try{const r=entry.report,cik=issuer(r.cik),acc=r.accession;if(!/^\d{1,10}$/.test(cik)||!/^\d{10}-\d{2}-\d{6}$/.test(acc)||r.form!=='10-K')return null;const prefix='/Archives/edgar/data/'+cik+'/'+acc.replace(/-/g,'')+'/',u=new URL(r.url);return u.protocol==='https:'&&u.hostname==='www.sec.gov'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.startsWith(prefix)&&/^[A-Za-z0-9_.-]+\.htm[l]?$/.test(u.pathname.slice(prefix.length))?u.href:null}catch{return null}}
function readVerified(key,entry){const f=entry?.fields?.[key],r=entry?.report,src=sourceURL(entry);return f?.state==='imported'&&finite(f.value)&&f.original===f.value&&f.unit==='USD'&&f.scale==='millones'&&f.accession===r?.accession&&f.end===r?.end&&(!entry.end||entry.end===r?.end)&&src&&f.source===src&&!r?.amendments?.length&&typeof f.tag==='string'&&f.tag.trim()?f.value:null;}
function commercialEntry(row,cik){
 if(!row||issuer(row.report?.cik)!==cik)return null;
 if(cik!=='1018724')return row;
 const e=row.wcCommercial;
 return e?.end===row.end&&e.report?.end===row.end&&issuer(e.report?.cik)===cik&&sourceURL(e)?e:null;
}
function verifiedBalance(row,cik){
 if(!row||issuer(row.report?.cik)!==cik)return null;
 const entry=commercialEntry(row,cik),f=row.fields?.deferredRevenue,r=row.report,d=readVerified('deferredRevenue',row);
 const absent=f?.state==='not_reported'&&f.balanceVerified===true&&f.accession===r?.accession&&f.end===row.end&&sourceURL(row)&&f.source===sourceURL(row)&&!r?.amendments?.length;
 return {inventory:readVerified('inventory',entry),receivables:readVerified('receivables',entry),payables:readVerified('payables',entry),deferredRevenue:nonneg(d)?d:null,deferredRevenueState:nonneg(d)?'imported':absent?'not_reported':'review'};
}
const day=86400000;
function adjacent(current,previous){
 const start=current?.fields?.ebit?.start||current?.fields?.revenue?.start;
 if(!current?.end||!previous?.end||!start)return false;
 const gap=(Date.parse(current.end)-Date.parse(previous.end))/day;
 return gap>=350&&gap<=380&&Date.parse(start)-Date.parse(previous.end)===day;
}
function profileTemplate(profile,override=null){
 const cik=issuer(profile?.company?.cik),policy=wcPolicy(profile?.company),withWC=policy===null?(override===true||override===false?override:null):policy;
 const years=Array.isArray(profile?.years)?profile.years.slice(0,5):[];
 const read=(row,k)=>issuer(row?.report?.cik)===cik?readVerified(k,row):null;
 const rows=years.map((row,i)=>{
  const f=row?.fields||{},start=f.ebit?.start,priorCandidate=years[i+1]||(i===4?profile.wcOpening:null),prior=adjacent(row,priorCandidate)?priorCandidate:null;
  const same=k=>start&&f[k]?.start===start?read(row,k):null;
  const current=withWC===true?verifiedBalance(row,cik):null,previous=withWC===true?verifiedBalance(prior,cik):null;
  const input={ebit:same('ebit'),da:f.da?.statement==='cash-flow-operating'?same('da'):null,total:same('capexTotal'),maintenance:same('capexMaintenance'),growth:same('capexGrowth'),reportedSplit:f.capexSplitReview?.state==='review',interest:f.interestNet?.statement==='income-statement'?same('interestNet'):null,tax:same('tax'),withWC,current,previous,scale:1e6};
  const result=calculate(input),sales=read(row,'revenue'),cost=f.revenue?.start&&f.revenue.start===f.cost?.start?read(row,'cost'):null;
  const wcData=withWC===true?wcChange(current,previous,sales,cost,read(prior,'revenue')):null;
  return {end:row.end,input,result,workingCapital:wcData,sales,cost,source:sourceURL(row),balanceSource:sourceURL(commercialEntry(row,cik)),balanceReportEnd:commercialEntry(row,cik)?.report?.reportEnd||row.end,priorEnd:prior?.end||null};
 });
 const consecutive=years.length===5&&years.slice(0,-1).every((r,i)=>adjacent(r,years[i+1]));
 const cumulative=consecutive&&rows.every(r=>finite(r.result.value)&&finite(r.result.netIncome))?conversion(rows.reduce((n,r)=>n+r.result.value,0),rows.reduce((n,r)=>n+r.result.netIncome,0)):null;
 return {version:'adi-financial-template-v1',policy,withWC,rows,cumulative};
}
const api={calculate,wcPolicy,wc,netIncome,conversion,wcMetrics,wcChange,sourceURL,readVerified,profileTemplate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.AIFCF=Object.freeze(api);
})(globalThis);
