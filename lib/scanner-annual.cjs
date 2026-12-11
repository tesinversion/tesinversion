'use strict';
// Pure annual normalization, shared across issuers; no I/O or FCF formula.
const {reports,chooseReport,selectField}=require('./sec-facts.cjs');
const d=(...tags)=>({tags,kind:'duration'}),i=(...tags)=>({tags,kind:'instant'});
const FIELDS={
 revenue:{...d('RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'),nonnegative:true},
 ebit:d('OperatingIncomeLoss'),netIncome:d('NetIncomeLoss'),grossProfit:d('GrossProfit'),
 cost:{...d('CostOfRevenue','CostOfGoodsAndServicesSold'),nonnegative:true},
 cashFlow:d('NetCashProvidedByUsedInOperatingActivities'),
 cash:{...i('CashAndCashEquivalentsAtCarryingValue'),nonnegative:true},equity:i('StockholdersEquity'),
 marketable:{...i('MarketableSecuritiesCurrent'),nonnegative:true},
 capexPPE:{...d('PaymentsToAcquirePropertyPlantAndEquipment'),nonnegative:true},
 capexIntangibles:{...d('PaymentsToAcquireIntangibleAssets'),nonnegative:true},
 dividends:{...d('PaymentsOfDividendsCommonStock'),nonnegative:true},
 repurchases:{...d('PaymentsForRepurchaseOfCommonStock'),nonnegative:true},
 pretax:d('IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest'),
 tax:d('IncomeTaxExpenseBenefit'),
 debtCP:{manual:'Conciliar deuda financiera CP sin arrendamientos.'},
 debtLP:{manual:'Conciliar deuda financiera LP sin arrendamientos.'}
};
const review=reason=>({state:'review',value:null,reason});
const valid=f=>f?.state==='imported'&&Number.isFinite(f.value);
const cik=s=>String(s??'').replace(/^0+/,'');
function buildAnnual(sub,facts){
 if(!/^\d{1,10}$/.test(cik(sub?.cik))||cik(sub.cik)!==cik(facts?.cik))throw Error('Identidad SEC inconsistente.');
 const sic=String(sub.sic??'');
 const out={schema:'scanner-annual-v1',company:{cik:cik(sub.cik),name:sub.name||facts.entityName||'',tickers:sub.tickers||[],sic},currency:'USD',scale:'millones',eligibility:'review',reason:'Clasificación pendiente.',years:[],metrics:{fcf:review('Metodología pendiente.'),roic:review('Conciliar deuda e inversiones.'),score:review('Pilares incompletos.')}};
 if(!/^\d{4}$/.test(sic))return out;
 if(+sic>=6000&&+sic<7000){out.eligibility='excluded';out.reason='Filtro sectorial preliminar: financiero, inmobiliario o holding.';return out;}
 const all=reports(sub).filter(x=>x.form==='10-K');
 for(const end of [...new Set(all.map(x=>x.end))].slice(0,5)){
  const candidates=all.filter(x=>x.end===end);
  if(candidates.length!==1){out.years.push({end,fields:{},reason:'Cierres duplicados.'});continue;}
  const report=chooseReport(sub,candidates[0].accession);
  const fields=Object.fromEntries(Object.entries(FIELDS).map(([k,s])=>[k,selectField(facts,report,s)]));
  const periods=new Set(Object.values(fields).filter(f=>valid(f)&&f.start).map(f=>f.start));
  for(const [k,f] of Object.entries(fields)){
   if(valid(f)&&(report.amendments.length||(periods.size>1&&f.start)))fields[k]=review('Enmienda o inicio fiscal incompatible: revisar.');
   else if(f.candidates)f.candidates=f.candidates.slice(0,5);
  }
  out.years.push({end,report,fields});
 }
 const latest=out.years[0]?.fields||{};
 if(!['revenue','ebit','netIncome'].every(k=>valid(latest[k]))){out.reason='Faltan ingresos, EBIT o beneficio neto verificables del último 10-K. 20-F/IFRS pendiente.';return out;}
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
