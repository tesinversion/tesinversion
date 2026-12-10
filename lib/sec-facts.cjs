/* SEC FY pilot: pure selection layer, no network, no writes to user inputs. */
'use strict';
const MAP=Object.freeze({
 ebitda:{revenue:{tags:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'],kind:'duration',nonnegative:true},ebit:{tags:['OperatingIncomeLoss'],kind:'duration'},da:{tags:['DepreciationDepletionAndAmortization'],kind:'duration',nonnegative:true}},
 roic:{ebit:{tags:['OperatingIncomeLoss'],kind:'duration'},equity:{tags:['StockholdersEquity'],kind:'instant'},short:{manual:'Verificar deuda corriente total, incluidos vencimientos y papel comercial sin duplicaciones.'},long:{manual:'Verificar deuda financiera no corriente y arrendamientos financieros sin duplicaciones.'},leaseShort:{tags:['OperatingLeaseLiabilityCurrent'],kind:'instant',nonnegative:true},leaseLong:{tags:['OperatingLeaseLiabilityNoncurrent'],kind:'instant',nonnegative:true},invest:{tags:['ShortTermInvestments','MarketableSecuritiesCurrent'],kind:'instant',nonnegative:true},cash:{tags:['CashAndCashEquivalentsAtCarryingValue'],kind:'instant',nonnegative:true},tax:{manual:'Tasa impositiva operativa: supuesto del usuario.'}}
});
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const accn=s=>typeof s==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(s);
const dayDiff=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const issue=(reason,candidates=[])=>({state:'review',value:null,reason,candidates});
function reports(submissions){
 const r=submissions?.filings?.recent;
 if(!r||!Array.isArray(r.form))return [];
 return r.form.map((form,i)=>({form,accession:r.accessionNumber?.[i],end:r.reportDate?.[i],filed:r.filingDate?.[i],document:r.primaryDocument?.[i]}))
 .filter(x=>['10-K','10-K/A'].includes(x.form)&&accn(x.accession)&&date(x.end)&&date(x.filed)&&x.filed>=x.end)
 .sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed));
}
function chooseReport(submissions,accession){
 const all=reports(submissions),r=all.find(x=>x.accession===accession);
 if(!r||r.form!=='10-K')throw Error('Selecciona un 10-K original de la lista.');
 const cik=String(submissions.cik).replace(/^0+/,'');
 if(!/^\d{1,10}$/.test(cik)||!r.document||!/^[A-Za-z0-9_.-]+\.htm[l]?$/.test(r.document))throw Error('Identidad o documento no válido.');
 return {...r,cik,url:'https://www.sec.gov/Archives/edgar/data/'+cik+'/'+r.accession.replace(/-/g,'')+'/'+r.document,amendments:all.filter(x=>x.end===r.end&&x.form==='10-K/A').map(x=>x.accession)};
}
function selectField(facts,report,spec){
 if(spec.manual)return issue(spec.manual);
 const candidates=[];
 for(const tag of spec.tags){
  const rows=facts?.facts?.['us-gaap']?.[tag]?.units?.USD;
  if(!Array.isArray(rows))continue;
  for(const f of rows){
   if(f.accn!==report.accession||f.form!=='10-K'||f.end!==report.end||!Number.isFinite(f.val))continue;
   if(spec.kind==='instant'?!!f.start:!date(f.start)||dayDiff(f.start,f.end)<350||dayDiff(f.start,f.end)>380)continue;
   candidates.push({tag,value:f.val,start:f.start||null,end:f.end,unit:'USD',accession:f.accn,source:report.url});
  }
 }
 if(!candidates.length)return issue('No se encontró una partida compatible en USD en este 10-K.');
 const distinct=new Set(candidates.map(x=>JSON.stringify([x.value,x.start,x.end])));
 if(distinct.size!==1)return issue('Etiquetas o períodos con valores diferentes. Comprueba el informe.',candidates);
 const c=candidates[0];
 if(spec.nonnegative&&c.value<0)return issue('Importe negativo: revisar signo y significado.',candidates);
 return {state:'imported',value:c.value/1e6,original:c.value/1e6,unit:'USD',scale:'millones',source:c.source,tag:c.tag,start:c.start,end:c.end,accession:c.accession};
}
function extract(calculator,submissions,facts,accession){
 if(!Object.hasOwn(MAP,calculator))throw Error('Calculadora no disponible en piloto.');
 const report=chooseReport(submissions,accession);
 if(String(facts?.cik).replace(/^0+/,'')!==report.cik)throw Error('Los datos no pertenecen a la empresa seleccionada.');
 const fields=Object.fromEntries(Object.entries(MAP[calculator]).map(([key,spec])=>[key,selectField(facts,report,spec)]));
 const periods=new Set(Object.values(fields).filter(f=>f.state==='imported'&&f.start).map(f=>f.start));
 if(periods.size>1)for(const [k,f] of Object.entries(fields))if(f.state==='imported'&&f.start)fields[k]=issue('Los flujos no comparten el mismo inicio fiscal.',[f]);
 // Amendments are not silently ignored: block autofill until the original is reviewed.
 if(report.amendments.length)for(const [k,f] of Object.entries(fields))if(f.state==='imported')fields[k]=issue('Hay un 10-K/A para el ejercicio; revisar el original y la modificación.',[f]);
 return {calculator,company:facts.entityName||submissions.name||'',report,unit:'USD',scale:'millones',fields};
}
function editField(field,value){
 const raw=String(value).trim(),n=raw===''?null:Number(raw);
 if(n!==null&&!Number.isFinite(n))throw Error('Introduce una cifra válida.');
 return {...field,value:n,state:n===null?'review':'manual',reason:n===null?'Pendiente de completar':null};
}
function restoreField(field){
 if(!Number.isFinite(field.original))throw Error('No hay cifra original confirmada.');
 return {...field,value:field.original,state:'imported',reason:null};
}
module.exports={MAP,reports,chooseReport,selectField,extract,editField,restoreField};
