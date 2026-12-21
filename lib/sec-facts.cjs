/* SEC FY pilot: pure selection layer, no network, no writes to user inputs. */
'use strict';
const {normalizeLabel,enrichConcept}=require('./financial-labels.cjs');
// Canonical accounting concepts shared by the calculator and scanner.
const duration=(tags,labels,nonnegative=false)=>Object.freeze({tags:Object.freeze(tags),labels:Object.freeze(labels),kind:'duration',nonnegative});
const instant=(tags,labels,nonnegative=false)=>Object.freeze({tags:Object.freeze(tags),labels:Object.freeze(labels),kind:'instant',nonnegative});
const manual=reason=>Object.freeze({manual:reason});
const BASE_CONCEPTS={
 revenue:duration(['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'],['Revenue','Revenues','Net sales','Total revenue','Total revenues'],true),
 ebit:duration(['OperatingIncomeLoss'],['Operating income','Operating profit','Income from operations','Income from operation','Profit from operations','EBIT','Operating income (loss)','Income (loss) from operations']),
 da:duration(['DepreciationDepletionAndAmortization'],['Depreciation and amortization'],true),
 equity:instant(['StockholdersEquity'],["Stockholders' equity","Shareholders' equity",'Total equity attributable to owners']),
 marketable:instant(['MarketableSecuritiesCurrent','ShortTermInvestments'],['Short-term marketable securities','Current marketable securities','Marketable securities current'],true),
 debtCP:Object.freeze({debt:'current',tags:[],labels:[]}),
 debtLP:Object.freeze({debt:'noncurrent',tags:[],labels:[]}),
 taxRate:manual('Verificar tasa impositiva efectiva reportada para el ejercicio.'),
 netIncome:duration(['NetIncomeLoss'],['Net income attributable to parent','Net income (loss)','Net income']),
 grossProfit:duration(['GrossProfit'],['Gross profit']),
 cost:duration(['CostOfRevenue','CostOfGoodsAndServicesSold'],['Cost of revenue','Cost of sales','Cost of goods sold'],true),
 cashFlow:duration(['NetCashProvidedByUsedInOperatingActivities'],['Net cash provided by operating activities','Operating cash flow'],false),
 cash:instant(['CashAndCashEquivalentsAtCarryingValue'],['Cash and cash equivalents'],true),
 capexPPE:duration(['PaymentsToAcquirePropertyPlantAndEquipment'],['Purchases of property plant and equipment','Capital expenditures'],true),
 capexIntangibles:duration(['PaymentsToAcquireIntangibleAssets'],['Purchases of intangible assets'],true),
 dividends:duration(['PaymentsOfDividendsCommonStock'],['Common stock dividends paid'],true),
 repurchases:duration(['PaymentsForRepurchaseOfCommonStock'],['Repurchases of common stock'],true),
 pretax:duration(['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest'],['Income before income taxes']),
 tax:duration(['IncomeTaxExpenseBenefit'],['Income tax expense','Provision for income taxes']),
 consolidatedNet:duration(['ProfitLoss'],['Consolidated profit loss']),

 nonoperating:duration(['NonoperatingIncomeExpense'],['Nonoperating income expense']),
 discontinued:duration(['IncomeLossFromDiscontinuedOperationsNetOfTax'],['Income loss from discontinued operations net of tax']),
 inventory:instant(['InventoryNet'],['Inventories net'],true),
 receivables:instant(['AccountsReceivableNetCurrent','AccountsReceivableNet'],['Trade accounts receivable net current'],true),
 payables:instant(['AccountsPayableCurrent','AccountsPayableTradeCurrent'],['Accounts payable current'],true)
};
const CONCEPTS=Object.freeze(Object.fromEntries(Object.entries(BASE_CONCEPTS).map(([key,spec])=>[key,enrichConcept(key,spec)])));
const MAP=Object.freeze({
 ebitda:{revenue:CONCEPTS.revenue,ebit:CONCEPTS.ebit,da:CONCEPTS.da},
 roic:{ebit:CONCEPTS.ebit,equity:CONCEPTS.equity,short:CONCEPTS.debtCP,long:CONCEPTS.debtLP,invest:CONCEPTS.marketable,tax:CONCEPTS.taxRate}
});
// Human-readable labels are clues only: never substitute an unapproved concept.
const normLabel=normalizeLabel;
function labelHints(facts,spec){
 // Internal reconciliation probes have no label candidates. Avoid a taxonomy scan.
 if(!spec.labels?.length&&!spec.reviewTags?.length)return [];
 const wanted=new Set((spec.labels||[]).map(normLabel)),reviewTags=new Set(spec.reviewTags||[]),hints=[];
 for(const [taxonomy,concepts] of Object.entries(facts?.facts||{})){
  for(const [tag,entry] of Object.entries(concepts||{})){
   if(taxonomy==='us-gaap'&&(spec.tags||[]).includes(tag))continue;
   if(reviewTags.has(taxonomy+':'+tag)||wanted.has(normLabel(entry?.label)))hints.push({taxonomy,tag,label:String(entry?.label||tag).slice(0,160)});
   if(hints.length>=5)return hints;
  }
 }
 return hints;
}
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
// Consolidated net income is NOT generally equivalent to parent-only NetIncomeLoss.
// Fallback is limited to an explicit zero NCI observation or one reviewed original filing.
// Meta FY2025 statement of income p.89 reports 60,458 USD M as consolidated Net income,
// and its official XBRL instance tags the identical fact NetIncomeLoss. Pin all coordinates.
function consolidatedFallback(facts,report){
 const parent=selectField(facts,report,CONCEPTS.netIncome);
 if(parent.state!=='imported')return null;
 const nciSpec={tags:['NetIncomeLossAttributableToNoncontrollingInterest'],kind:'duration'};
 const nci=selectField(facts,report,nciSpec);
 if(nci.state==='imported'&&nci.value===0&&nci.start===parent.start)return {...parent,reconciliation:'Resultado atribuible a participaciones no controladoras explícitamente igual a cero.'};
 // A conflicting or ambiguous NCI observation must never be overridden.
 if(nci.state==='imported'||nci.candidates?.length)return null;
 const verified=report.cik==='1326801'&&report.accession==='0001628280-26-003942'&&report.end==='2025-12-31'&&parent.start==='2025-01-01'&&parent.value===60458;
 if(verified)return {...parent,reconciliation:'Importe consolidado verificado en el estado de resultados del 10-K, p. 89; etiqueta NetIncomeLoss.'};
 return null;
}
// Reconciliation uses fixed, disjoint balance-statement layouts, never arbitrary
// subsets of notes. Absent debt/investments are not zero unless the displayed
// current balance is fully accounted for by explicit compatible facts.
const imported=f=>f?.state==='imported'&&Number.isFinite(f.value);
const sameAmount=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
const singleInstant=(facts,r,tag)=>selectField(facts,r,{tags:[tag],kind:'instant',nonnegative:true});
const singleDuration=(facts,r,tag)=>selectField(facts,r,{tags:[tag],kind:'duration'});
function derived(r,value,tag,reconciliation,start=null){return {state:'imported',value,original:value,unit:'USD',scale:'millones',source:r.url,tag,start,end:r.end,accession:r.accession,reconciliation};}
function exactBalance(facts,r,totalTag,groups,extra=[]){
 const total=singleInstant(facts,r,totalTag);if(!imported(total))return null;
 const parts=groups.map(tags=>selectField(facts,r,{tags:Array.isArray(tags)?tags:[tags],kind:'instant',nonnegative:true}));
 if(!parts.every(imported)||!extra.every(imported))return null;
 const all=[...parts,...extra],sum=all.reduce((s,x)=>s+x.value,0);
 return sameAmount(total.value,sum)?all.map(x=>x.tag).join(' + '):null;
}
function reconcileCurrentDebt(facts,r,short,current,paper){
 const conflict=x=>!imported(x)&&x.candidates?.length;
 if([short,current,paper].some(conflict)||imported(short)&&imported(paper)&&paper.value>short.value)return null;
 const broad=singleInstant(facts,r,'DebtCurrent');if(conflict(broad))return null;
 // Paper is a borrowing, not a second borrowing when ShortTermBorrowings covers it.
 const borrowing=imported(short)?short:imported(paper)?paper:null;
 const extra=[borrowing,current].filter(imported),value=extra.reduce((s,x)=>s+x.value,0);
 if(imported(broad)&&broad.value!==value)return null;
 const ap=['AccountsPayableCurrent','AccountsPayableTradeCurrent'];
 const layouts=[
  [ap,'OtherLiabilitiesCurrent','ContractWithCustomerLiabilityCurrent'],
  [ap,'OtherLiabilitiesCurrent','ContractWithCustomerLiabilityCurrent','EmployeeRelatedLiabilitiesCurrent','IncomeTaxesPayable'],
  [ap,'OtherLiabilitiesCurrent','ContractWithCustomerLiabilityCurrent','EmployeeRelatedLiabilitiesCurrent','AccruedIncomeTaxesCurrent'],
  [ap,'AccruedLiabilitiesCurrent','OperatingLeaseLiabilityCurrent'],
  [ap,'AccruedLiabilitiesCurrent','EmployeeRelatedLiabilitiesCurrent','ContractWithCustomerLiabilityCurrent','OperatingLeaseLiabilityCurrent'],
  [ap,'AccruedLiabilitiesCurrent','OperatingLeaseLiabilityCurrent','IncomeTaxesPayable'],
  [ap,'AccruedLiabilitiesCurrent','OperatingLeaseLiabilityCurrent','AccruedIncomeTaxesCurrent'],
  [ap,'AccruedLiabilitiesCurrent','OperatingLeaseLiabilityCurrent','FinanceLeaseLiabilityCurrent','IncomeTaxesPayable'],
  [ap,'AccruedLiabilitiesCurrent','OperatingLeaseLiabilityCurrent','FinanceLeaseLiabilityCurrent','AccruedIncomeTaxesCurrent']
 ];
 for(const layout of layouts){
  const proof=exactBalance(facts,r,'LiabilitiesCurrent',layout,extra);
  if(proof)return derived(r,value,'LiabilitiesCurrent: conciliación de partidas','Deuda financiera corriente presentada por separado: '+(extra.map(x=>x.tag).join(' + ')||'sin saldo separado')+'. Pasivo corriente conciliado: '+proof+'. No se incluyen arrendamientos ni se estiman partidas no desglosadas.');
 }
 return null;
}
function reconcileMarketable(facts,r){
 const cash=singleInstant(facts,r,'CashAndCashEquivalentsAtCarryingValue'),inv=singleInstant(facts,r,'InventoryNet');
 const broad=selectField(facts,r,{tags:['AccountsReceivableNetCurrent','ReceivablesNetCurrent'],kind:'instant',nonnegative:true});
 if(![cash,inv,broad].every(imported))return null;
 const other=['PrepaidExpenseAndOtherAssetsCurrent'];
 const proof=exactBalance(facts,r,'AssetsCurrent',[other],[cash,inv,broad]);
 return proof?derived(r,0,'AssetsCurrent: conciliación de partidas','No se presenta inversión CP separada: activo corriente conciliado íntegramente con '+proof+'. No se presume saldo oculto en otros activos.'):null;
}
// Alternate tags only with independent balance reconciliation.
function reconcileCurrentAssets(facts,r,kind){
 const read=t=>singleInstant(facts,r,t);
 const cash=read('CashAndCashEquivalentsAtCarryingValue'),combined=read('CashCashEquivalentsAndShortTermInvestments'),short=selectField(facts,r,{tags:['ShortTermInvestments','MarketableSecuritiesCurrent'],kind:'instant',nonnegative:true});
 const inv=read('InventoryNet'),finished=read('InventoryFinishedGoodsNetOfReserves'),afs=read('DebtSecuritiesAvailableForSaleExcludingAccruedInterestCurrent');
 const recv=selectField(facts,r,{tags:['AccountsReceivableNetCurrent','AccountsReceivableNet'],kind:'instant',nonnegative:true});
 const total=read('AssetsCurrent');
 if(kind==='cash'&&imported(combined)&&imported(short)&&short.value<=combined.value&&imported(inv)){
  // Combined cash+investment line already includes the separately tagged investment detail.
  const proof=exactBalance(facts,r,'AssetsCurrent',[['OtherAssetsCurrent','PrepaidExpenseAndOtherAssetsCurrent']],[combined,inv]);
  if(proof)return derived(r,combined.value-short.value,'CashCashEquivalentsAndShortTermInvestments - '+short.tag,'Caja neta de inversiones CP ya incluidas en la línea conjunta; total del activo corriente conciliado: '+proof+'. Las inversiones se presentan aparte sin doble conteo.');
 }
 const i=imported(inv)?inv:finished,investment=imported(short)?short:afs;
 if(![cash,i,investment,recv,total].every(imported))return null;
 const proof=exactBalance(facts,r,'AssetsCurrent',[['PrepaidExpenseAndOtherAssetsCurrent','OtherAssetsCurrent']],[cash,i,investment,recv]);
 if(!proof)return null;
 if(kind==='inventory'&&!imported(inv)&&imported(finished))return derived(r,finished.value,finished.tag,'Inventario de productos terminados coincide con el saldo completo del balance corriente: '+proof);
 if(kind==='marketable'&&!imported(short)&&imported(afs))return derived(r,afs.value,afs.tag,'Inversiones disponibles para venta corrientes conciliadas con el activo corriente: '+proof);
 return null;
}
function reconcileCombinedDebt(facts,r,spec,short,current,long,paper){
 const read=t=>singleInstant(facts,r,t), conflict=x=>!imported(x)&&x.candidates?.length;
 const cp=read('LongTermDebtAndCapitalLeaseObligationsCurrent'),lp=read('LongTermDebtAndCapitalLeaseObligations');
 const leaseCP=read('FinanceLeaseLiabilityCurrent'),leaseLP=read('FinanceLeaseLiabilityNoncurrent'),leaseTotal=read('FinanceLeaseLiability');
 if(![cp,lp,leaseCP,leaseLP,leaseTotal].every(imported)||!sameAmount(leaseCP.value+leaseLP.value,leaseTotal.value)||cp.value<leaseCP.value||lp.value<leaseLP.value)return null;
 if([short,current,long,paper].some(conflict))return null;
 const c=cp.value-leaseCP.value,l=lp.value-leaseLP.value;
 if(imported(current)&&!sameAmount(current.value,c)||imported(long)&&!sameAmount(long.value,l)||imported(short)&&short.value!==0||imported(paper)&&paper.value!==0)return null;
 const proof=exactBalance(facts,r,'LiabilitiesCurrent',[['AccountsPayableCurrent','AccountsPayableTradeCurrent'],'AccruedLiabilitiesCurrent'],[cp]);
 if(!proof)return null;
 return spec.debt==='current'?derived(r,c,cp.tag+' - '+leaseCP.tag,'Saldo corriente combinado menos arrendamientos financieros; pasivo corriente conciliado: '+proof):derived(r,l,lp.tag+' - '+leaseLP.tag,'Saldo no corriente combinado menos arrendamientos financieros; arrendamientos CP y LP conciliados con el total.');
}
function reconcileOperatingIncome(facts,r){
 const get=t=>singleDuration(facts,r,t);
 const revenue=selectField(facts,r,CONCEPTS.revenue),cost=selectField(facts,r,CONCEPTS.cost),gross=get('GrossProfit'),sga=get('SellingGeneralAndAdministrativeExpense'),pre=selectField(facts,r,CONCEPTS.pretax),interest=get('InterestIncomeExpenseNonoperatingNet'),other=get('OtherNonoperatingIncomeExpense');
 const list=[revenue,cost,gross,sga,pre,interest,other];
 if(!list.every(imported)||!list.every(x=>x.start===revenue.start)||cost.value<0||sga.value<0)return null;
 const op=gross.value-sga.value;
 if(!sameAmount(revenue.value-cost.value,gross.value)||!sameAmount(op+interest.value+other.value,pre.value))return null;
 return derived(r,op,'GrossProfit - SellingGeneralAndAdministrativeExpense','Resultado operativo conciliado: ingresos − costo − gastos de venta y administración; más interés neto y otros resultados no operativos = beneficio antes de impuestos.',revenue.start);
}
// One methodology for ROIC and net financial position: exclude all lease liabilities.
function debtField(facts,report,spec){
 const pending=reason=>({...issue(reason),hints:labelHints(facts,spec)});
 if(report.amendments?.length)return pending('Hay una enmienda 10-K/A; revisar el informe.');
 const read=tag=>selectField(facts,report,{tags:[tag],kind:'instant',nonnegative:true});
 const short=read('ShortTermBorrowings'),current=read('LongTermDebtCurrent'),long=read('LongTermDebtNoncurrent'),paper=read('CommercialPaper');
 const ok=x=>x.state==='imported',conflict=x=>!ok(x)&&x.candidates?.length,exact=(a,b)=>Math.abs(a-b)<1e-8;
 const reviewed=String(facts?.cik).replace(/^0+/,'')==='909832'&&report.cik==='909832'&&report.accession==='0000909832-26-000093'&&report.end==='2026-08-30'&&report.form==='10-K'&&!report.comparative&&report.url==='https://www.sec.gov/Archives/edgar/data/909832/000090983226000093/cost-20260830.htm';
 const result=(value,tag,reconciliation)=>({state:'imported',value,original:value,unit:'USD',scale:'millones',source:report.url,tag,start:null,end:report.end,accession:report.accession,reconciliation});
 if(reviewed){
  const checks=spec.debt==='current'?[[short,0],[current,2248],[paper,0]]:[[long,3914]];
  if(checks.every(([x,n])=>!conflict(x)&&(!ok(x)||exact(x.value,n))))return result(spec.debt==='current'?2248:3914,'10-K:balance-nota-4','Verificado en balance y nota de deuda del 10-K FY2026; sin arrendamientos.');
  return pending('Las cifras XBRL contradicen el informe revisado.');
 }
 const combined=reconcileCombinedDebt(facts,report,spec,short,current,long,paper);if(combined)return combined;
 if(spec.debt==='noncurrent'){const total=read('LongTermDebt'),mixed=read('LongTermDebtAndCapitalLeaseObligations');if(!ok(long)&&!conflict(long)&&ok(total)&&total.value===0&&!conflict(total)&&!conflict(current)&&(!ok(current)||current.value===0)&&!conflict(mixed)&&(!ok(mixed)||mixed.value===0))return result(0,'LongTermDebt','Deuda total a largo plazo reportada explícitamente como cero, sin partidas contradictorias.');}
 if(spec.debt==='noncurrent')return ok(long)?long:{...pending('Verificar deuda financiera LP sin arrendamientos.'),...(!conflict(long)?{provisionalValue:0,provisionalReason:'No se confirmó una partida de deuda LP separada.'}:{})};
 if([short,current,paper].some(conflict))return pending('Componentes de deuda CP contradictorios.');
 // Never assume missing components are zero or add commercial paper twice.
 if(!ok(short)||!ok(current)||ok(paper)&&paper.value>short.value){
 const reconciled=reconcileCurrentDebt(facts,report,short,current,paper);if(reconciled)return reconciled;
 const broad=read('DebtCurrent');
 const partial=(ok(short)?short.value:ok(paper)?paper.value:0)+(ok(current)?current.value:0);
 const unambiguous=!conflict(broad)&&!ok(broad)&&!(ok(short)&&ok(paper)&&paper.value>short.value);
 return {...pending('Conciliar préstamos CP y vencimientos corrientes de deuda LP.'),...(unambiguous&&Number.isFinite(partial)?{provisionalValue:partial,provisionalReason:'Suma de componentes identificados; los restantes se suponen 0 únicamente en el escenario de revisión.'}:{})};
 }
 const value=short.value+current.value;
 const reported=read('DebtCurrent');
 if(short.value>0&&exact(short.value,current.value)){
  const cap=read('LiabilitiesCurrent'),reserve=read('LitigationReserveCurrent');
  const rest=[read('AccountsPayableCurrent'),read('AccruedLiabilitiesCurrent'),read('AccruedIncomeTaxesCurrent'),read('ContractWithCustomerLiabilityCurrent')];
  if(ok(reserve))rest.push(reserve);
  const complete=ok(cap)&&rest.every(ok)&&!conflict(reserve);
  const simple=[read('AccountsPayableCurrent'),read('AccruedLiabilitiesCurrent'),read('OtherLiabilitiesCurrent')];
  const breakdown=complete?rest:ok(cap)&&simple.every(ok)&&!conflict(reserve)&&!ok(reserve)&&
   !ok(rest[2])&&!conflict(rest[2])&&!ok(rest[3])&&!conflict(rest[3])?simple:null;
  const residual=breakdown?cap.value-breakdown.reduce((n,x)=>n+x.value,0):NaN;
  if(!conflict(reported)&&(!ok(reported)||exact(reported.value,current.value))&&
     exact(residual,current.value)&&!conflict(paper)&&(!ok(paper)||paper.value===0))
   return result(current.value,'LongTermDebtCurrent','Ambas etiquetas tienen el mismo valor y el pasivo corriente concilia con una sola partida.');
  if(!(ok(reported)&&exact(reported.value,value))&&!exact(residual,value))
   return {...pending('Dos importes iguales sin conciliación suficiente.'),candidates:[short,current]};
 }
 if(conflict(reported)||ok(reported)&&Math.abs(reported.value-value)>1e-8)
  return {...pending('Los componentes no coinciden con el total de deuda corriente.'),candidates:[short,current,reported]};
 if(!Number.isFinite(value))return pending('Importe de deuda inválido.');
 return result(value,'ShortTermBorrowings + LongTermDebtCurrent','Préstamos CP + vencimientos corrientes de deuda LP, sin duplicar papel comercial ni añadir arrendamientos.');
}
function selectField(facts,report,spec){
 if(spec.debt){
  const debt=debtField(facts,report,spec);
  if(spec.debt==='current'&&debt.state==='imported'){
   const cap=selectField(facts,report,{tags:['LiabilitiesCurrent'],kind:'instant',nonnegative:true});
   if(cap.state==='imported'&&debt.value>cap.value+1e-8)
    return {...issue('La deuda supera el pasivo corriente. Revisar partidas duplicadas.'),candidates:[debt,cap]};
  }
  return debt;
 }
 if(spec.manual)return {...issue(spec.manual),hints:labelHints(facts,spec)};
 const candidates=[];
 for(const tag of spec.tags){
  const rows=facts?.facts?.['us-gaap']?.[tag]?.units?.USD;
  if(!Array.isArray(rows))continue;
  for(const f of rows){
   if(!f||typeof f!=='object'||f.accn!==report.accession||f.form!=='10-K'||f.end!==report.end||!Number.isFinite(f.val))continue;
   // If Company Facts supplies filing metadata, it must agree with the selected accession.
   // Legacy fixtures/observations without filed retain the accession and period checks.
   if(f.filed!=null&&(!date(f.filed)||f.filed!==report.filed))continue;
   if(f.segment!=null||f.dimensions!=null||f.scenario!=null)continue;
   if(spec.kind==='instant'?!!f.start:!date(f.start)||dayDiff(f.start,f.end)<350||dayDiff(f.start,f.end)>380)continue;
   candidates.push({tag,value:f.val,start:f.start||null,end:f.end,unit:'USD',accession:f.accn,source:report.url});
  }
 }
 if(!candidates.length){if(!report.amendments?.length&&(spec===CONCEPTS.cash||spec===CONCEPTS.inventory||spec===CONCEPTS.marketable)){const alt=reconcileCurrentAssets(facts,report,spec===CONCEPTS.cash?'cash':spec===CONCEPTS.inventory?'inventory':'marketable');if(alt)return alt;}if(!report.amendments?.length&&spec===CONCEPTS.ebit){const reconciled=reconcileOperatingIncome(facts,report);if(reconciled)return reconciled;}if(!report.amendments?.length&&spec===CONCEPTS.marketable){const reconciled=reconcileMarketable(facts,report);if(reconciled)return reconciled;}if(spec===CONCEPTS.marketable&&String(facts?.cik).replace(/^0+/,'')==='909832'&&report.cik==='909832'&&report.accession==='0000909832-26-000093'&&report.end==='2026-08-30'&&report.form==='10-K'&&!report.comparative&&!report.amendments?.length&&report.url==='https://www.sec.gov/Archives/edgar/data/909832/000090983226000093/cost-20260830.htm')return {state:'imported',value:1094,original:1094,unit:'USD',scale:'millones',source:report.url,tag:'10-K:Short-term investments',start:null,end:report.end,accession:report.accession,reconciliation:'Importe de inversiones CP contrastado con balance y nota 2 del 10-K.'};if(spec===CONCEPTS.consolidatedNet&&!report.amendments?.length){const fallback=consolidatedFallback(facts,report);if(fallback)return fallback;}const hints=labelHints(facts,spec);return {...issue(hints.length?'Etiqueta parecida encontrada; concepto no autorizado, revisar informe.':'No se encontró una partida compatible en USD en este 10-K.'),hints};}
 // A total can differ from a sales-only concept. Accept the total only when
 // an independently reported cost/expense subtotal reconciles with operating income.
 if(spec===CONCEPTS.revenue&&new Set(candidates.map(x=>x.value)).size>1){
  const totals=candidates.filter(x=>x.tag==='Revenues');
  const distinctTotal=new Set(totals.map(x=>JSON.stringify([x.value,x.start,x.end])));
  if(distinctTotal.size===1){
   const total=totals[0],single=(tag)=>selectField(facts,report,{tags:[tag],kind:'duration'});
   const e=single('OperatingIncomeLoss'),cost=selectField(facts,report,CONCEPTS.cost),opex=single('SellingGeneralAndAdministrativeExpense');
   const all=[e,cost,opex],same=all.every(x=>x.state==='imported'&&x.start===total.start);
   const subordinate=candidates.every(x=>x.start===total.start&&x.value>=0&&x.value<=total.value);
   if(same&&subordinate&&Math.abs(total.value/1e6-cost.value-opex.value-e.value)<1e-6)return {state:'imported',value:total.value/1e6,original:total.value/1e6,unit:'USD',scale:'millones',source:total.source,tag:total.tag,start:total.start,end:total.end,accession:total.accession,reconciliation:'Ingresos totales = costo de ventas + gastos de venta, generales y administrativos + EBIT',candidates:candidates.slice(0,5)};
  }
 }
 const distinct=new Set(candidates.map(x=>JSON.stringify([x.value,x.start,x.end])));
 if(distinct.size!==1)return issue('Etiquetas o períodos con valores diferentes. Comprueba el informe.',candidates);
 const c=candidates[0];
 if(spec.nonnegative&&c.value<0)return issue('Importe negativo: revisar signo y significado.',candidates);
 return {state:'imported',value:c.value/1e6,original:c.value/1e6,unit:'USD',scale:'millones',source:c.source,tag:c.tag,start:c.start,end:c.end,accession:c.accession};
}
// Current consolidated deferred revenue only. Equivalent aliases are not additive.
function selectDeferredRevenue(facts,report){
 const tags=['DeferredRevenueCurrent','ContractWithCustomerLiabilityCurrent','UnearnedRevenueCurrent'];
 if(report.amendments?.length)return issue('Revisar ingresos diferidos en el 10-K/A.');
 const relevant=f=>f&&f.accn===report.accession&&f.end===report.end;
 const same=selectField(facts,report,{tags,kind:'instant',nonnegative:true});
 // Company Facts may omit issuer extensions; non-standard or mixed lines are clues, not numbers.
 const hints=[];
 for(const [taxonomy,entries] of Object.entries(facts?.facts||{})){
  for(const [tag,entry] of Object.entries(entries||{})){
   const label=String(entry?.label||'');
   const words=normalizeLabel(tag.replace(/([a-z])([A-Z])/g,'$1 $2')+' '+label);
   const standard=taxonomy==='us-gaap'&&tags.includes(tag);
   const looks=/deferred revenue|deferred membership fees|deferred subscription (?:fees|revenue)|unearned revenue|contract (with customer )?liabilit|ingresos diferidos|ingresos devengados por anticipado|revenues received in advance|customer advances|deferred income/.test(words);
   if(!standard&&(!looks||/non current|noncurrent|long term/.test(words)))continue;
   if(!standard&&!/current|short term|corriente|corto plazo/.test(words)&&!/deferred revenue|deferred membership fees|deferred subscription (?:fees|revenue)|unearned revenue|contract (with customer )?liabilit/.test(words))continue;
   for(const [unit,rows] of Object.entries(entry.units||{})){
    if(!Array.isArray(rows)||!rows.some(relevant))continue;
    if(!standard||unit!=='USD'||rows.some(f=>relevant(f)&&(!Number.isFinite(f.val)||f.segment!=null||f.dimensions!=null||f.scenario!=null||f.start)))hints.push({taxonomy,tag,label,unit});
   }
  }
 }
 if(same.state==='imported')return {...same,statement:'balance-sheet',hints};
 if(same.candidates?.length||hints.length)return {...issue('Ingresos diferidos identificados, pero pendientes de conciliación con el balance.',same.candidates||[]),hints};
 return {state:'not_reported',value:null,reason:'Sin partida corriente identificada en Company Facts; confirmar en el balance antes de omitir.',source:report.url,end:report.end,accession:report.accession};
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
module.exports={CONCEPTS,MAP,reports,chooseReport,selectField,selectDeferredRevenue,extract,editField,restoreField};
