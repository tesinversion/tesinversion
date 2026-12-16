'use strict';
// Pure annual normalization, shared across issuers; no I/O or FCF formula.
const {reports,chooseReport,selectField,CONCEPTS}=require('./sec-facts.cjs');
const FIELDS=Object.freeze({...Object.fromEntries(['revenue','ebit','netIncome','grossProfit','cost','cashFlow','cash','equity','marketable','capexPPE','capexIntangibles','dividends','repurchases','pretax','tax','debtCP','debtLP','inventory','receivables','payables'].map(k=>[k,CONCEPTS[k]])),receivablesBroad:{tags:['ReceivablesNetCurrent','AccountsAndOtherReceivablesNetCurrent'],kind:'instant',nonnegative:true}});
const review=reason=>({state:'review',value:null,reason});
const valid=f=>f?.state==='imported'&&Number.isFinite(f.value);
const cik=s=>String(s??'').replace(/^0+/,'');
const dateAnnual=(s,e)=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&/^\d{4}-\d{2}-\d{2}$/.test(e||'')&&((Date.parse(e)-Date.parse(s))/86400000)>=350&&((Date.parse(e)-Date.parse(s))/86400000)<=380;
// Only reconstruct missing totals from compatible facts in this filing.
function resolveTotals(facts,r,fields){
 if(r.amendments?.length)return;
 const instant=tag=>selectField(facts,r,{tags:[tag],kind:'instant',nonnegative:true});
 function difference(key,left,right,label,allowLoss=false){
  const target=fields[key];
  if(valid(target)||target?.candidates?.length||!valid(left)||!valid(right))return;
  if(left.start!==right.start||left.end!==right.end||left.accession!==right.accession||
     left.unit!==right.unit||left.scale!==right.scale||left.source!==right.source)return;
  const value=(Math.round(left.value*1e6)-Math.round(right.value*1e6))/1e6;
  if(!Number.isFinite(value)||(!allowLoss&&value<0))return;
  fields[key]={...left,tag:left.tag+' − '+right.tag,value,original:value,
   reconciliation:'Calculado en millones de USD. '+label+' = '+left.value+' − '+right.value+' = '+value+'.',method:'difference'};
 }
 const {revenue,cost,grossProfit}=fields;
 difference('cost',revenue,grossProfit,'Ingresos menos beneficio bruto');
 difference('grossProfit',revenue,cost,'Ingresos menos costo de ventas',true);
 if(!valid(fields.receivables)){
  const gross=instant('AccountsReceivableGrossCurrent'),allowance=instant('AllowanceForDoubtfulAccountsReceivableCurrent');
  const broad=fields.receivablesBroad;
  if(!valid(broad)||!valid(gross)||!valid(allowance)||gross.value-allowance.value<=broad.value+1e-8)
   difference('receivables',gross,allowance,'Clientes brutos menos provisión para cuentas incobrables');
 }
}
function buildAnnual(sub,facts){
 if(!/^\d{1,10}$/.test(cik(sub?.cik))||cik(sub.cik)!==cik(facts?.cik))throw Error('Identidad SEC inconsistente.');
 const sic=String(sub.sic??'');
 const out={schema:'scanner-annual-v1',company:{cik:cik(sub.cik),name:sub.name||facts.entityName||'',tickers:sub.tickers||[],sic},currency:'USD',scale:'millones',eligibility:'review',reason:'Clasificación pendiente.',years:[],metrics:{fcf:review('Metodología pendiente.'),roic:review('Conciliar deuda e inversiones.'),score:review('Pilares incompletos.')}};
 const sectorRestricted=!/^\d{4}$/.test(sic)||(+sic>=6000&&+sic<7000);
 const all=reports(sub).filter(x=>x.form==='10-K');
 // The SEC's recent submissions may contain only three annual reports. Use
 // comparative annual facts in the available original filings, never quarters.
 const originals=all.flatMap(r=>{try{return [chooseReport(sub,r.accession)];}catch{return [];}}),known=new Set(originals.map(r=>r.accession));
 const datesFromFacts=new Set();
 for(const tag of new Set([...FIELDS.ebit.tags,...FIELDS.revenue.tags]))for(const f of Array.isArray(facts?.facts?.['us-gaap']?.[tag]?.units?.USD)?facts.facts['us-gaap'][tag].units.USD:[]){
  if(f&&typeof f==='object'&&f.form==='10-K'&&known.has(f.accn)&&dateAnnual(f.start,f.end)&&f.end<=originals[0]?.end)datesFromFacts.add(f.end);
 }
 const ends=[...new Set([...all.map(r=>r.end),...datesFromFacts])].sort((a,b)=>b.localeCompare(a)).slice(0,5);
 for(const end of ends){
  const candidates=originals.filter(x=>x.end===end);
  if(candidates.length>1){out.years.push({end,fields:{},reason:'Cierres duplicados.'});continue;}
  const choices=candidates.length?candidates:originals.filter(x=>x.end>end&&((Date.parse(x.end)-Date.parse(end))/86400000)<=760);
  let report=null,fields=null;
  for(const choice of choices){
   const candidate={...choice,reportEnd:choice.end,end,comparative:choice.end!==end};
   const selected=Object.fromEntries(Object.entries(FIELDS).map(([k,s])=>[k,selectField(facts,candidate,s)]));
   resolveTotals(facts,candidate,selected);
   if(!report||['revenue','ebit','netIncome'].every(k=>valid(selected[k]))){report=candidate;fields=selected;}
   if(['revenue','ebit','netIncome'].every(k=>valid(selected[k])))break;
  }
  if(!report){out.years.push({end,fields:{},reason:'No hay comparativo anual verificable.'});continue;}
  // A comparative observation explicitly keeps its source accession and actual filing close.
  if(report.comparative&&reports(sub).some(x=>x.end===end&&x.form==='10-K/A'))report.amendments=[...report.amendments,'period-amended'];
  const primaryStart=valid(fields.revenue)?fields.revenue.start:null;const primaryPeriods=new Set(['revenue','ebit','netIncome'].map(k=>fields[k]).filter(f=>valid(f)&&f.start).map(f=>f.start));
  for(const [k,f] of Object.entries(fields)){
   if(valid(f)&&(report.amendments.length||(f.start&&(primaryPeriods.size>1||primaryStart&&f.start!==primaryStart))))fields[k]=review('Enmienda o inicio fiscal incompatible: revisar.');
   else if(f.candidates)f.candidates=f.candidates.slice(0,5);
  }
  out.years.push({end,report,fields});
 }
 const latest=out.years[0]?.fields||{};
 if(!['revenue','ebit','netIncome'].every(k=>valid(latest[k]))){out.reason='Partidas esenciales pendientes: '+['revenue','ebit','netIncome'].filter(k=>!valid(latest[k])).map(k=>({revenue:'ingresos',ebit:'EBIT',netIncome:'beneficio neto'})[k]+': '+(latest[k]?.reason||'sin dato')).join(' · ');if(!out.years.length)out.reason='No hay un 10-K compatible; 20-F/IFRS pendiente.';return out;}
 if(sectorRestricted){out.eligibility='excluded';out.reason='Sector financiero, inmobiliario, holding o clasificación pendiente: metodología de pilares no aplicable sin adaptación.';return out;}
 if(!['revenue','ebit','netIncome'].every(k=>latest[k].value>0)){out.eligibility='excluded';out.reason='Último ejercicio sin ingresos, EBIT y beneficio neto positivos.';return out;}
 out.eligibility='eligible';out.reason='Filtro preliminar no financiero y rentable.';
 out.metrics.margin={state:'calculated',value:latest.ebit.value/latest.revenue.value*100,unit:'%'};
 out.metrics.netMargin={state:'calculated',value:latest.netIncome.value/latest.revenue.value*100,unit:'%'};
 const dates=out.years.map(y=>Date.parse(y.end));
 const first=out.years[4]?.fields?.revenue;
 if(dates.length===5&&dates.slice(0,-1).every((v,j)=>(v-dates[j+1])/86400000>=350&&(v-dates[j+1])/86400000<=380)&&valid(first)&&first.value>0)out.metrics.cagr={state:'calculated',value:((latest.revenue.value/first.value)**.25-1)*100,unit:'%'};
 else out.metrics.cagr=review('Se requieren cinco cierres fiscales consecutivos.');
 return out;
}
module.exports={FIELDS,buildAnnual};
