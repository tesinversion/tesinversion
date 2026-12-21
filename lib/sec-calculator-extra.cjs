'use strict';
// Extra calculator maps use the shared concept catalog.
const {CONCEPTS,reports,chooseReport,selectField,selectDeferredRevenue}=require('./sec-facts.cjs');
const {canonicalCik}=require('./sec-client.cjs');
const {wcPolicy}=require('../assets/fcf-rule.js');
const {verifyStatements,verifyDeferredRevenue,verifyCommercialWC}=require('./scanner-fcf-source.cjs');
const {InputError,createService}=require('./sec-service.cjs');
const EXTRA={
 'posicion-financiera':{short:CONCEPTS.debtCP,long:CONCEPTS.debtLP,cash:CONCEPTS.cash,securities:CONCEPTS.marketable},
 'beneficio-neto':{revenue:CONCEPTS.revenue,ebit:CONCEPTS.ebit,interestNet:{manual:'Verificar intereses netos en el P&L.'},tax:CONCEPTS.tax,da:{manual:'Verificar D&A en el flujo de caja operativo.'},reported:CONCEPTS.consolidatedNet},
 'working-capital':{inventory:CONCEPTS.inventory,receivables:CONCEPTS.receivables,payables:CONCEPTS.payables,sales:CONCEPTS.revenue,deferredRevenue:{manual:'Confirmar ingresos diferidos corrientes.'}}
};
const CALCULATORS=['roic','ebitda',...Object.keys(EXTRA),'cagr'];
const review=reason=>({state:'review',value:null,reason});
function selected(facts,report,spec){return report.amendments.length?review('Hay una enmienda 10-K/A; revisar el informe.'):selectField(facts,report,spec);}
function extractExtra(mode,sub,facts,accession,startAccession){
 const report=chooseReport(sub,accession);
 if(canonicalCik(facts?.cik)!==canonicalCik(sub?.cik))throw Error('Identidad SEC inconsistente.');
 const result={calculator:mode,company:facts.entityName||sub.name||'',report,unit:'USD',scale:'millones'};
 if(mode==='cagr'){
  const startReport=chooseReport(sub,startAccession);
  const years=Number(report.end.slice(0,4))-Number(startReport.end.slice(0,4));
  const days=(Date.parse(report.end)-Date.parse(startReport.end))/86400000;
  if(years<=0||days<350*years||days>380*years)throw new InputError('Selecciona dos ejercicios anuales comparables, en orden.');
  const fields={initial:selected(facts,startReport,CONCEPTS.revenue),final:selected(facts,report,CONCEPTS.revenue)};
  for(const k of Object.keys(fields))if(fields[k].state==='imported'&&fields[k].value<=0)fields[k]=review('El CAGR requiere ingresos positivos en ambos ejercicios.');
  return {...result,startReport,metric:'Ingresos',fields};
 }
 const fields=Object.fromEntries(Object.entries(EXTRA[mode]).map(([k,s])=>[k,selected(facts,report,s)]));
 if(mode==='working-capital'){const d=selectDeferredRevenue(facts,report);fields.deferredRevenue=d.state==='imported'?d:review(d.reason||'Ingresos diferidos pendientes.');if(String(report.cik).replace(/^0+/,'')==='1018724')for(const key of ['receivables','payables'])fields[key]=review('Verificar saldo comercial de Amazon en las notas del 10-K.');}
 const periods=new Set(Object.values(fields).filter(f=>f.state==='imported'&&f.start).map(f=>f.start));
 if(periods.size>1)for(const [k,f] of Object.entries(fields))if(f.state==='imported'&&f.start)fields[k]=review('Los flujos no comparten inicio fiscal.');
 // Interest and D&A require original statement evidence; no broad nonoperating substitution.
 return {...result,fields};
}
// A WC import reuses one submissions/facts pair. No extra EDGAR request for each year.
// Keep the explicitly selected period, then up to nine recent distinct annual periods.
function extractWCHistory(sub,facts,accession){
 const selectedReport=chooseReport(sub,accession),all=reports(sub).filter(r=>r.form==='10-K');
 const chosen=[selectedReport],seen=new Set([selectedReport.end.slice(0,4)]);
 const counts=new Map();for(const r of all){const y=r.end.slice(0,4);counts.set(y,(counts.get(y)||0)+1);}
 for(const r of all){const y=r.end.slice(0,4);if(chosen.length>=10)break;if(seen.has(y)||counts.get(y)!==1)continue;try{chosen.push(chooseReport(sub,r.accession));seen.add(y);}catch{}}
 return chosen.map(report=>{
  const row=extractExtra('working-capital',sub,facts,report.accession);
  let cost=selected(facts,report,CONCEPTS.cost),sales=row.fields.sales;
  if(cost.state==='imported'&&(sales.state!=='imported'||cost.start!==sales.start||cost.value<0))cost=review('Coste de ventas sin período comparable confirmado.');
  for(const f of [...Object.values(row.fields),cost])if(f.candidates)f.candidates=f.candidates.slice(0,5);
  return {...row,cost};
 });
}
function createAccountService(client){
 const base=createService(client);
 return async p=>{
  if(p.action!=='import'||['roic','ebitda'].includes(p.calculator))return base(p);
  if(!CALCULATORS.includes(p.calculator)||!/^\d{10}-\d{2}-\d{6}$/.test(p.accession||'')||(p.calculator==='cagr'?!/^\d{10}-\d{2}-\d{6}$/.test(p.startAccession||''):p.startAccession!==undefined))throw new InputError('Selecciona calculadora e informes válidos.');
  let cik;try{cik=canonicalCik(p.cik)}catch{throw new InputError('CIK inválido.');}
  const sub=await client.submissions(cik);
  if(canonicalCik(sub?.cik)!==cik)throw Error('Identidad SEC inconsistente.');
  try{chooseReport(sub,p.accession);if(p.calculator==='cagr')chooseReport(sub,p.startAccession)}catch{throw new InputError('El informe no corresponde a la empresa seleccionada.');}
  if(p.calculator==='working-capital'&&wcPolicy(sub)===false)throw new InputError('Working Capital no aplica a esta empresa según nuestra metodología de negocios con inventario físico.');
  const facts=await client.facts(cik),result=extractExtra(p.calculator,sub,facts,p.accession,p.startAccession);
  if(p.calculator==='beneficio-neto'&&client.statement&&!result.report.amendments.length&&result.fields.ebit.state==='imported'){
   try{const verified=verifyStatements(await client.statement(result.report),result.report,facts);for(const key of ['da','interestNet'])if(verified[key]?.state==='imported'&&verified[key].start===result.fields.ebit.start)result.fields[key]=verified[key];}catch(error){for(const key of ['da','interestNet'])result.fields[key]=review('No se pudo verificar el estado financiero original; completa manualmente.');}
  }
  if(p.calculator==='working-capital'){
   result.history=extractWCHistory(sub,facts,p.accession);
   // Reuse standard current balance facts. Only unresolved disclosures (or Amazon
   // commercial notes) require original documents; at most three per import.
   const amzn=String(cik).replace(/^0+/,'')==='1018724';let budget=3;
   for(const row of result.history){
    if(!client.statement||budget<=0||row.report.amendments.length||(!amzn&&row.fields.deferredRevenue.state==='imported'))continue;
    budget--;
    try{
     const html=await client.statement(row.report),d=verifyDeferredRevenue(html,row.report,facts);
     row.fields.deferredRevenue=d.state==='imported'||d.state==='not_reported'&&d.balanceVerified===true?d:review(d.reason||'Ingresos diferidos pendientes.');
     if(amzn){const proof=verifyCommercialWC(html,row.report,facts).find(x=>x.end===row.report.end&&x.report.accession===row.report.accession);if(proof)for(const k of ['inventory','receivables','payables'])if(proof.fields[k]?.state==='imported')row.fields[k]=proof.fields[k];}
    }catch{break;}
   }
   const current=result.history.find(r=>r.report.accession===result.report.accession);if(current)result.fields=current.fields;
  }
  for(const f of Object.values(result.fields))if(f.candidates)f.candidates=f.candidates.slice(0,5);
  return result;
 };
}
module.exports={EXTRA,CALCULATORS,extractExtra,extractWCHistory,createAccountService};
