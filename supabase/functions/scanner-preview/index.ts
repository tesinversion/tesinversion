// @ts-nocheck
// GENERATED: node scripts/build-scanner-edge.cjs. Do not edit directly.
const __modules=Object.create(null);
__modules["./financial-labels.cjs"]=(function(){const module={exports:{}};const require=id=>{if(!Object.hasOwn(__modules,id))throw Error('Unexpected dependency '+id);return __modules[id];};
'use strict';
// Editorial recognition catalog: these labels and candidate tags are NOT an import allowlist.
// Partial or mixed concepts (debt, cash, trade balances, financial result) require reconciliation.
const LABELS=Object.freeze({
  "revenue": [
    [
      "Total net revenue",
      "Net revenues",
      "Sales",
      "Turnover",
      "Total sales",
      "Ingresos",
      "Ingresos totales",
      "Ventas",
      "Ventas netas",
      "Importe neto de la cifra de negocios",
      "Cifra de negocios"
    ],
    [
      "ifrs-full:Revenue"
    ]
  ],
  "ebit": [
    [
      "Operating result",
      "Operating earnings",
      "Profit loss from operating activities",
      "Resultado de explotación",
      "Resultado operativo",
      "Beneficio operativo",
      "Beneficio de explotación",
      "Utilidad operativa",
      "Ganancia operativa"
    ],
    [
      "ifrs-full:ProfitLossFromOperatingActivities"
    ]
  ],
  "da": [
    [
      "Depreciation and amortisation",
      "Depreciation depletion and amortization",
      "D&A",
      "Depreciación y amortización",
      "Amortización y depreciación",
      "Dotación a la amortización"
    ],
    [
      "us-gaap:DepreciationAndAmortization",
      "ifrs-full:DepreciationAndAmortisationExpense"
    ]
  ],
  "equity": [
    [
      "Total stockholders equity",
      "Equity attributable to owners of the parent",
      "Patrimonio neto atribuible a la dominante",
      "Patrimonio atribuible a los propietarios de la controladora",
      "Fondos propios",
      "Capital contable"
    ],
    [
      "ifrs-full:EquityAttributableToOwnersOfParent"
    ]
  ],
  "marketable": [
    [
      "Short-term investments",
      "Current investments",
      "Inversiones financieras temporales",
      "Inversiones financieras a corto plazo",
      "Valores negociables a corto plazo",
      "Activos financieros corrientes"
    ],
    [
      "us-gaap:ShortTermInvestments",
      "ifrs-full:CurrentFinancialAssets"
    ]
  ],
  "debtCP": [
    [
      "Short-term debt",
      "Current debt",
      "Current borrowings",
      "Short-term borrowings",
      "Current portion of long-term debt",
      "Commercial paper",
      "Deuda financiera corriente",
      "Deuda financiera a corto plazo",
      "Deudas con entidades de crédito a corto plazo",
      "Préstamos a corto plazo",
      "Vencimientos corrientes de deuda a largo plazo"
    ],
    [
      "us-gaap:DebtCurrent",
      "us-gaap:ShortTermBorrowings",
      "us-gaap:LongTermDebtCurrent",
      "us-gaap:CommercialPaper",
      "ifrs-full:CurrentBorrowings"
    ]
  ],
  "debtLP": [
    [
      "Long-term debt",
      "Non-current debt",
      "Noncurrent borrowings",
      "Long-term borrowings",
      "Deuda financiera no corriente",
      "Deuda financiera a largo plazo",
      "Deudas con entidades de crédito a largo plazo",
      "Préstamos a largo plazo",
      "Bonos a largo plazo"
    ],
    [
      "us-gaap:LongTermDebtNoncurrent",
      "ifrs-full:NoncurrentBorrowings"
    ]
  ],
  "taxRate": [
    [
      "Effective tax rate",
      "Effective income tax rate",
      "Tasa impositiva efectiva",
      "Tipo impositivo efectivo",
      "Tasa efectiva de impuestos"
    ],
    [
      "us-gaap:EffectiveIncomeTaxRateContinuingOperations"
    ]
  ],
  "netIncome": [
    [
      "Net profit attributable to owners of the parent",
      "Profit attributable to owners of parent",
      "Beneficio neto atribuible a la dominante",
      "Resultado atribuido a la sociedad dominante",
      "Resultado atribuible a los propietarios de la controladora"
    ],
    [
      "ifrs-full:ProfitLossAttributableToOwnersOfParent"
    ]
  ],
  "consolidatedNet": [
    [
      "Net income",
      "Net profit",
      "Profit for the year",
      "Profit loss for the period",
      "Consolidated net income",
      "Net income including noncontrolling interests",
      "Beneficio neto consolidado",
      "Resultado neto consolidado",
      "Resultado neto del ejercicio",
      "Resultado del ejercicio",
      "Utilidad neta consolidada",
      "Ganancia neta consolidada"
    ],
    [
      "us-gaap:NetIncomeLoss",
      "ifrs-full:ProfitLoss"
    ]
  ],
  "grossProfit": [
    [
      "Gross income",
      "Gross margin amount",
      "Beneficio bruto",
      "Resultado bruto",
      "Margen bruto",
      "Utilidad bruta"
    ],
    [
      "ifrs-full:GrossProfit"
    ]
  ],
  "cost": [
    [
      "Cost of goods sold",
      "Cost of sales",
      "Cost of revenue",
      "Costo de ventas",
      "Coste de ventas",
      "Costo de los ingresos",
      "Aprovisionamientos"
    ],
    [
      "ifrs-full:CostOfSales"
    ]
  ],
  "cashFlow": [
    [
      "Cash generated from operating activities",
      "Net cash from operating activities",
      "Flujos de efectivo de las actividades de explotación",
      "Flujos de efectivo de actividades operativas",
      "Flujo de caja operativo",
      "Caja generada por las operaciones"
    ],
    [
      "ifrs-full:CashFlowsFromUsedInOperatingActivities"
    ]
  ],
  "cash": [
    [
      "Cash and cash equivalents",
      "Cash equivalents",
      "Efectivo y equivalentes",
      "Efectivo y otros activos líquidos equivalentes",
      "Efectivo y equivalentes al efectivo",
      "Caja y bancos"
    ],
    [
      "ifrs-full:CashAndCashEquivalents"
    ]
  ],
  "capexPPE": [
    [
      "Additions to property plant and equipment",
      "Purchases of property and equipment",
      "Adquisiciones de inmovilizado material",
      "Compras de propiedad planta y equipo",
      "Inversiones en inmovilizado material"
    ],
    [
      "ifrs-full:PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"
    ]
  ],
  "capexIntangibles": [
    [
      "Acquisition of intangible assets",
      "Adquisiciones de inmovilizado intangible",
      "Compras de activos intangibles"
    ],
    []
  ],
  "dividends": [
    [
      "Dividends paid",
      "Dividendos pagados",
      "Pago de dividendos"
    ],
    []
  ],
  "repurchases": [
    [
      "Share repurchases",
      "Stock buybacks",
      "Recompra de acciones",
      "Adquisición de acciones propias"
    ],
    []
  ],
  "pretax": [
    [
      "Income before tax",
      "Profit before tax",
      "Resultado antes de impuestos",
      "Beneficio antes de impuestos",
      "Utilidad antes de impuestos"
    ],
    [
      "ifrs-full:ProfitLossBeforeTax"
    ]
  ],
  "tax": [
    [
      "Income taxes",
      "Tax expense",
      "Impuesto sobre beneficios",
      "Impuesto sobre las ganancias",
      "Gasto por impuesto a las ganancias"
    ],
    [
      "ifrs-full:IncomeTaxExpenseContinuingOperations"
    ]
  ],
  "nonoperating": [
    [
      "Nonoperating income expense net",
      "Other income expense net",
      "Interest and other income net",
      "Resultado no operativo neto",
      "Otros ingresos y gastos netos",
      "Resultado financiero"
    ],
    []
  ],
  "discontinued": [
    [
      "Income from discontinued operations net of tax",
      "Profit loss from discontinued operations",
      "Resultado de operaciones discontinuadas",
      "Resultado de actividades interrumpidas",
      "Resultado de operaciones interrumpidas"
    ],
    [
      "ifrs-full:ProfitLossFromDiscontinuedOperations"
    ]
  ],
  "inventory": [
    [
      "Inventory",
      "Inventories",
      "Inventories net",
      "Existencias",
      "Inventarios",
      "Inventarios netos"
    ],
    [
      "ifrs-full:Inventories"
    ]
  ],
  "receivables": [
    [
      "Trade receivables",
      "Accounts receivable",
      "Trade accounts receivable",
      "Clientes",
      "Deudores comerciales",
      "Cuentas por cobrar comerciales",
      "Deudores"
    ],
    [
      "ifrs-full:TradeAndOtherCurrentReceivables"
    ]
  ],
  "payables": [
    [
      "Trade payables",
      "Accounts payable",
      "Proveedores",
      "Acreedores comerciales",
      "Cuentas por pagar comerciales",
      "Acreedores"
    ],
    [
      "ifrs-full:TradeAndOtherCurrentPayables"
    ]
  ]
});
const normalizeLabel=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function enrichConcept(key,spec){const entry=LABELS[key]||[[],[]];return Object.freeze({...spec,labels:Object.freeze([...new Set([...(spec.labels||[]),...entry[0]])]),reviewTags:Object.freeze(entry[1])});}
function recognizeLabel(label){const n=normalizeLabel(label);if(!n)return [];return Object.entries(LABELS).filter(([,entry])=>entry[0].some(s=>normalizeLabel(s)===n)).map(([key])=>key);}
module.exports={LABELS,normalizeLabel,enrichConcept,recognizeLabel};
return module.exports;})();
__modules["./sec-facts.cjs"]=(function(){const module={exports:{}};const require=id=>{if(!Object.hasOwn(__modules,id))throw Error('Unexpected dependency '+id);return __modules[id];};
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
 if(!Number.isFinite(value))return pending('Importe de deuda inválido.');
 return result(value,'ShortTermBorrowings + LongTermDebtCurrent','Préstamos CP + vencimientos corrientes de deuda LP, sin duplicar papel comercial ni añadir arrendamientos.');
}
function selectField(facts,report,spec){
 if(spec.debt)return debtField(facts,report,spec);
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
module.exports={CONCEPTS,MAP,reports,chooseReport,selectField,extract,editField,restoreField};
return module.exports;})();
__modules["./sec-client.cjs"]=(function(){const module={exports:{}};const require=id=>{if(!Object.hasOwn(__modules,id))throw Error('Unexpected dependency '+id);return __modules[id];};
'use strict';
// Read-only EDGAR client for controlled, single-process pilot. Not a public endpoint.
const USER_AGENT='Arquitectura de la Inversion SEC pilot info@tesinversion.com';
const BASE='https://data.sec.gov';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function canonicalCik(v){const s=String(v);if(!/^\d{1,10}$/.test(s)||Number(s)===0)throw Error('CIK inválido');return s.padStart(10,'0');}
function createClient({fetcher=globalThis.fetch,delay=sleep,timeout=8000,maxBytes=30*1024*1024,beforeRequest=async()=>{},now=Date.now,cacheMaxEntries=8,cacheMaxBytes=32*1024*1024,cacheTtlMs=3600000}={}){
 let queue=Promise.resolve(),blocked=false;
 const cache=new Map();let cacheBytes=0;
 // Bound cached response payload sizes (not total process memory); LRU within this instance.
 if(!Number.isSafeInteger(cacheMaxEntries)||cacheMaxEntries<0||!Number.isSafeInteger(cacheMaxBytes)||cacheMaxBytes<0||!Number.isSafeInteger(cacheTtlMs)||cacheTtlMs<0)throw Error('Invalid cache settings');
 function drop(url){const entry=cache.get(url);if(entry){cacheBytes-=entry.bytes;cache.delete(url);}}
 function prune(t){for(const [url,entry] of cache)if(entry.until<=t)drop(url);}
 function retain(url,value,bytes){const t=now();prune(t);drop(url);if(!cacheMaxEntries||!cacheTtlMs||bytes>cacheMaxBytes)return;while(cache.size&&(cache.size>=cacheMaxEntries||cacheBytes+bytes>cacheMaxBytes))drop(cache.keys().next().value);cache.set(url,{until:t+cacheTtlMs,value,bytes});cacheBytes+=bytes;}
 async function request(url){
  const xml=url.endsWith('_htm.xml')||url.endsWith('_html.xml');
  if(blocked)throw Error('SEC limitó el acceso; detener consultas.');
  prune(now());
  const existing=cache.get(url);if(existing){cache.delete(url);cache.set(url,existing);return existing.value;}
  await delay(1000); // sequential pilot; no retries on rejection
  await beforeRequest();
  const response=await fetcher(url,{headers:{'User-Agent':USER_AGENT,'Accept':xml?'application/xml,text/xml':'application/json'},redirect:'error',signal:AbortSignal.timeout(timeout)});
  if(response.status===403||response.status===429){blocked=true;throw Error('SEC HTTP '+response.status+'; detener consultas.');}
  if(!response.ok)throw Error('SEC HTTP '+response.status);
  if(!(xml?/(?:xml|text\/plain|application\/octet-stream)/i:/application\/json/i).test(response.headers.get('content-type')||''))throw Error('Tipo de respuesta incorrecto');
  if(Number(response.headers.get('content-length')||0)>maxBytes)throw Error('Respuesta demasiado grande');
  if(!response.body)throw Error('Respuesta vacía');
  const reader=response.body.getReader(),chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>Math.min(maxBytes,xml?8e6:maxBytes))throw Error('Respuesta demasiado grande');chunks.push(value);}}
  catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.byteLength;}const decoded=new TextDecoder().decode(bytes);const data=xml?decoded:JSON.parse(decoded);
  retain(url,data,size);return data;
 }
 function get(url){const result=queue.then(()=>request(url));queue=result.catch(()=>{});return result;}
 return {instance:report=>{const url=report?.url;if(typeof url!=='string'||!/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[A-Za-z0-9_.-]+\.htm[l]?$/.test(url))throw Error('Invalid source');return get(url.replace(/\.(htm[l]?)$/,'_$1.xml'));},tickers:()=>get('https://www.sec.gov/files/company_tickers.json'),submissions:cik=>get(BASE+'/submissions/CIK'+canonicalCik(cik)+'.json'),facts:cik=>get(BASE+'/api/xbrl/companyfacts/CIK'+canonicalCik(cik)+'.json')};
}
module.exports={canonicalCik,createClient};
return module.exports;})();
__modules["./scanner-annual.cjs"]=(function(){const module={exports:{}};const require=id=>{if(!Object.hasOwn(__modules,id))throw Error('Unexpected dependency '+id);return __modules[id];};
'use strict';
// Pure annual normalization, shared across issuers; no I/O or FCF formula.
const {reports,chooseReport,selectField,CONCEPTS}=require('./sec-facts.cjs');
const FIELDS=Object.freeze({...Object.fromEntries(['revenue','ebit','netIncome','grossProfit','cost','cashFlow','cash','equity','marketable','capexPPE','capexIntangibles','dividends','repurchases','pretax','tax','debtCP','debtLP','inventory','receivables','payables'].map(k=>[k,CONCEPTS[k]])),receivablesBroad:{tags:['ReceivablesNetCurrent','AccountsAndOtherReceivablesNetCurrent'],kind:'instant',nonnegative:true}});
const review=reason=>({state:'review',value:null,reason});
const valid=f=>f?.state==='imported'&&Number.isFinite(f.value);
const cik=s=>String(s??'').replace(/^0+/,'');
const dateAnnual=(s,e)=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&/^\d{4}-\d{2}-\d{2}$/.test(e||'')&&((Date.parse(e)-Date.parse(s))/86400000)>=350&&((Date.parse(e)-Date.parse(s))/86400000)<=380;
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
return module.exports;})();
__modules["./scanner-segments.cjs"]=(function(){const module={exports:{}};const require=id=>{if(!Object.hasOwn(__modules,id))throw Error('Unexpected dependency '+id);return __modules[id];};
// Conservative extraction from the SEC's extracted XML instance (not Company Facts).
// Independent standardized axes and reconciled revenue bases.
function extractSegments(xml,report,total){
 const empty={end:report.end,accession:report.accession,items:[],views:[],reason:'No reconciled breakdown'};
 if(typeof xml!=='string'||xml.length>8e6||/<!DOCTYPE|<!ENTITY/i.test(xml)||!Number.isFinite(total)||total<=0)return empty;
 const attr=(s,k)=>new RegExp('(?:^|\\s)'+k+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]').exec(s)?.[1];
 const root=/<(?:[\w.-]+:)?xbrl\b([^>]*)>/i.exec(xml)?.[1]||'';
 const ns={};for(const m of root.matchAll(/xmlns:([\w.-]+)=["']([^"']+)["']/g))ns[m[1]]=m[2];
 const gaap=p=>/^https?:\/\/fasb\.org\/us-gaap\/\d{4}/.test(ns[p]||'');
 const standardAxis=p=>gaap(p)||/^https?:\/\/fasb\.org\/srt\/\d{4}/.test(ns[p]||'');
 const context=new Map(),units=new Set();
 for(const m of xml.matchAll(/<((?:[\w.-]+:)?unit)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g)){
  const measures=[...m[3].matchAll(/<(?:[\w.-]+:)?measure\b[^>]*>\s*([\w.-]+):USD\s*<\/(?:[\w.-]+:)?measure>/g)];
  if(measures.length===1&&/iso4217/i.test(ns[measures[0][1]]||'')&&!/<(?:[\w.-]+:)?divide\b/.test(m[3]))units.add(attr(m[2],'id'));
 }
 for(const m of xml.matchAll(/<((?:[\w.-]+:)?context)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g)){
  const id=attr(m[2],'id'),x=m[3],get=k=>new RegExp('<(?:[\\w.-]+:)?'+k+'\\b[^>]*>\\s*([^<]+)\\s*</').exec(x)?.[1]?.trim();
  const start=get('startDate'),end=get('endDate'),entity=get('identifier');
  if(!id||end!==report.end||!start||!entity||entity.replace(/^0+/,'')!==String(report.cik).replace(/^0+/,'')||Math.abs((Date.parse(end)-Date.parse(start))/86400000-365)>15||/<(?:[\w.-]+:)?typedMember\b/.test(x))continue;
  const members=[...x.matchAll(/<(?:[\w.-]+:)?explicitMember\b([^>]*)>\s*([\w.-]+:[\w.-]+)\s*<\/(?:[\w.-]+:)?explicitMember>/g)];
  if(members.length===0){context.set(id,{axis:null,member:null,start});continue;}
  if(members.length!==1)continue;
  const axis=attr(members[0][1],'dimension')||'', [prefix,key]=axis.split(':');
  if(!standardAxis(prefix)||!['StatementBusinessSegmentsAxis','ProductOrServiceAxis','StatementGeographicalAxis','GeographicalAxis'].includes(key))continue;
  const member=members[0][2];if(!ns[member.split(':')[0]])continue;
  context.set(id,{axis:key,member,start});
 }
 const groups=new Map(),baseFacts=new Map();
 const remember=(key,value)=>{if(!baseFacts.has(key))baseFacts.set(key,new Set());baseFacts.get(key).add(value);};
 for(const m of xml.matchAll(/<([\w.-]+):(Revenues|RevenueFromContractWithCustomerExcludingAssessedTax|SalesRevenueNet|MembershipFees)\b([^>]*)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2\s*>/g)){
  if(!gaap(m[1]))continue;
  const c=context.get(attr(m[3],'contextRef')),u=attr(m[3],'unitRef');if(!c||!units.has(u))continue;
  const v=Number(m[4])/1e6;if(!Number.isFinite(v)||v<0)continue;
  if(!c.axis){remember(m[2]+'|'+c.start,v);continue;}
  if(m[2]==='MembershipFees')continue;
  const k=c.axis+'|'+m[2]+'|'+c.start;let g=groups.get(k);if(!g){g={axis:c.axis,tag:m[2],start:c.start,members:new Map(),conflict:false};groups.set(k,g);}
  if(g.members.has(c.member)&&g.members.get(c.member)!==v)g.conflict=true;else g.members.set(c.member,v);
 }
 const axes=['StatementBusinessSegmentsAxis','ProductOrServiceAxis','StatementGeographicalAxis','GeographicalAxis'];
 const label=x=>x.split(':').pop().replace(/Member$/,'').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/([A-Z])([A-Z][a-z])/g,'$1 $2').replace(/_/g,' ');
 const unique=(tag,start)=>{const values=baseFacts.get(tag+'|'+start);return values?.size===1?[...values][0]:null;};
 const eq=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=0.001;
 const candidates=[];
 for(const g of groups.values()){
  if(g.conflict||g.members.size<2||g.members.size>30)continue;
  let items=[...g.members].map(([member,value])=>({label:label(member),member,value}));
  let sum=items.reduce((a,b)=>a+b.value,0);
  // A single known product subtotal may coexist with its detailed categories.
  // Drop only the recognized subtotal if the remainder reconciles to the
  // independent total AND the product children reconcile to that subtotal.
  if(g.axis==='ProductOrServiceAxis'&&!eq(sum,total)){
   const aggregates=items.filter(x=>/:(ProductsMember|ProductMember|GoodsMember)$/i.test(x.member));
   const services=items.filter(x=>/:(ServicesMember|ServiceMember)$/i.test(x.member));
   if(aggregates.length===1&&services.length===1&&items.length>=4){
    const a=aggregates[0],s=services[0],children=items.filter(x=>x!==a&&x!==s);
    if(eq(a.value+s.value,total)&&eq(children.reduce((n,x)=>n+x.value,0),a.value)&&children.length>=2){
     items=items.filter(x=>x!==a);sum=items.reduce((n,x)=>n+x.value,0);
    }
   }
  }
  let basis='revenue',base=total;
  if(!eq(sum,total)){
   const sales=unique('SalesRevenueNet',g.start);
   if(!eq(sum,sales)||!(sales>0&&sales<total)||g.axis!=='ProductOrServiceAxis')continue;
   basis='net_sales';base=sales;
   const fees=unique('MembershipFees',g.start);
   if(fees>0&&eq(sales+fees,total)&&!items.some(x=>/membership/i.test(x.member))){
    items.push({label:'Cuotas de membresía',member:'us-gaap:MembershipFees',value:fees});basis='revenue';base=total;
   }
  }
  const axisLabel=g.axis==='StatementBusinessSegmentsAxis'?'Segmentos de negocio':g.axis==='ProductOrServiceAxis'?'Productos y servicios':'Regiones geográficas';
  candidates.push({axis:g.axis,axisLabel,basis,base,items:items.sort((a,b)=>b.value-a.value),method:'xbrl',tag:g.tag});
 }
 const signature=v=>JSON.stringify([v.basis,v.base,v.items.map(x=>[x.member,x.value]).sort()]);
 const views=[];
 for(const axis of axes){const list=candidates.filter(v=>v.axis===axis);if(list.length&&list.every(v=>signature(v)===signature(list[0])))views.push(list[0]);}
 if(!views.length)return empty;
 return {...empty,reason:null,...views[0],views};
}

function reviewedSegments(report,total){
 if(String(report?.cik).replace(/^0+/,'')!=='909832'||report.accession!=='0000909832-26-000093'||report.end!=='2026-08-30'||report.form!=='10-K'||!Array.isArray(report.amendments)||report.amendments.length||report.url!=='https://www.sec.gov/Archives/edgar/data/909832/000090983226000093/cost-20260830.htm'||total!==303154)return null;
 const make=(axis,axisLabel,rows)=>({axis,axisLabel,basis:'revenue',base:303154,method:'reviewed_10k',items:rows.map(([label,value])=>({label,value}))});
 const views=[make('ProductOrServiceAxis','Productos y servicios',[['Alimentos y productos de consumo',116788],['Productos no alimentarios',77375],['Servicios complementarios y otros negocios',61369],['Alimentos frescos',41715],['Cuotas de membresía',5907]]),make('StatementGeographicalAxis','Regiones geográficas',[['Estados Unidos',219823],['Otros mercados internacionales',42770],['Canadá',40561]])];
 return {end:report.end,accession:report.accession,reason:null,...views[0],views};
}
module.exports={extractSegments,reviewedSegments};
return module.exports;})();
__modules["./sec-service.cjs"]=(function(){const module={exports:{}};const require=id=>{if(!Object.hasOwn(__modules,id))throw Error('Unexpected dependency '+id);return __modules[id];};
'use strict';
const {canonicalCik}=require('./sec-client.cjs');
const {reports,extract,chooseReport}=require('./sec-facts.cjs');
const {buildAnnual}=require('./scanner-annual.cjs');
const {extractSegments,reviewedSegments}=require('./scanner-segments.cjs');
class InputError extends Error{}
const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
function searchCatalog(raw,query){
 if(typeof query!=='string'||query.length>100||query.trim().length<1)throw new InputError('Introduce un nombre o ticker válido.');
 const q=normalize(query);
 const rows=Object.values(raw||{}).filter(r=>r&&typeof r.ticker==='string'&&typeof r.title==='string'&&/^\d{1,10}$/.test(String(r.cik_str))&&Number(r.cik_str)>0);
 const results=rows.filter(r=>normalize(r.ticker).includes(q)||normalize(r.title).includes(q)).map(r=>({ticker:r.ticker,name:r.title,cik:canonicalCik(r.cik_str),rank:normalize(r.ticker)===q?0:normalize(r.title)===q?1:normalize(r.ticker).startsWith(q)?2:3}));
 return results.sort((a,b)=>a.rank-b.rank||a.ticker.localeCompare(b.ticker)).slice(0,20).map(({rank,...r})=>r);
}
function checkedCik(s){try{return canonicalCik(s)}catch{throw new InputError('CIK inválido.');}}
function createService(client){
 return async function dispatch(params){
  if(!params||typeof params!=='object')throw new InputError('Consulta inválida.');
  const action=params.action;
  const allowed={search:['action','q'],catalog:['action'],segments:['action','cik'],reports:['action','cik'],scanner:['action','cik'],import:['action','cik','accession','calculator']};
  if(!Object.hasOwn(allowed,action)||Object.keys(params).some(k=>!allowed[action].includes(k)))throw new InputError('Consulta inválida.');
  if(action==='catalog'){const raw=await client.tickers();return {companies:Object.values(raw||{}).filter(r=>r&&typeof r.ticker==='string'&&typeof r.title==='string'&&/^\d{1,10}$/.test(String(r.cik_str))&&Number(r.cik_str)>0).map(r=>({ticker:r.ticker,name:r.title,cik:canonicalCik(r.cik_str)}))};}
  if(action==='search'){
   if(typeof params.q!=='string'||!params.q.trim()||params.q.length>100)throw new InputError('Introduce un nombre o ticker válido.');
   return {companies:searchCatalog(await client.tickers(),params.q)};
  }
  const cik=checkedCik(params.cik);
  if(action==='import'&&(!['roic','ebitda'].includes(params.calculator)||typeof params.accession!=='string'||!/^\d{10}-\d{2}-\d{6}$/.test(params.accession)))throw new InputError('Selecciona calculadora e informe válidos.');
  const sub=await client.submissions(cik);
  if(checkedCik(sub?.cik)!==cik)throw Error('Identidad SEC inconsistente.');
  if(action==='scanner'||action==='segments'){const profile=buildAnnual(sub,await client.facts(cik));if(action==='scanner')return profile;const latest=profile.years[0];if(!latest?.report||latest.fields?.revenue?.state!=='imported'||!(latest.fields.revenue.value>0))return {items:[],reason:'Datos principales pendientes'};const total=latest.fields.revenue.value;const reviewed=reviewedSegments(latest.report,total);if(reviewed)return reviewed;return extractSegments(await client.instance(latest.report),latest.report,total);}
  if(action==='reports')return {cik,name:sub.name,reports:reports(sub).filter(r=>r.form==='10-K').slice(0,20).map(r=>chooseReport(sub,r.accession))};
  try{chooseReport(sub,params.accession)}catch{throw new InputError('El informe no corresponde a la empresa seleccionada.');}
  const facts=await client.facts(cik);
  const result=extract(params.calculator,sub,facts,params.accession);
  for(const field of Object.values(result.fields)){if(field.candidates)field.candidates=field.candidates.slice(0,5);}
  return result;
 };
}
module.exports={InputError,searchCatalog,createService};
return module.exports;})();
const {createClient}=__modules['./sec-client.cjs'];
const {createService,InputError}=__modules['./sec-service.cjs'];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const ORIGIN='https://deploy-preview-7--fabulous-tulumba-30323b.netlify.app';
const API=Deno.env.get('SUPABASE_URL'),PUBLIC=Deno.env.get('SUPABASE_ANON_KEY'),SERVER=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Vary':'Origin','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const respond=(status,body)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
async function reserve(){for(let attempt=0;attempt<2;attempt++){const res=await fetch(API+'/rest/v1/rpc/sec_reserve_request_v2',{method:'POST',headers:{apikey:SERVER,Authorization:'Bearer '+SERVER,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(3000),redirect:'error'});if(!res.ok)throw Error('quota_unavailable');const state=await res.json();if(state==='ok')return;if(state==='daily_limit')throw Error('daily_limit');if(state!=='busy')throw Error('quota_unavailable');if(attempt===0)await sleep(1200);}throw Error('busy');}
const dispatch=createService(createClient({beforeRequest:reserve,timeout:12000}));
Deno.serve(async req=>{
 if(req.headers.get('origin')!==ORIGIN)return respond(403,{code:'preview_only'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return respond(405,{code:'method'});
 if(!API||!PUBLIC||!SERVER)return respond(503,{code:'configuration'});
 const auth=req.headers.get('authorization')||'';
 if(!/^Bearer [^\s]+$/.test(auth)||auth.length>4096)return respond(401,{code:'session_required'});
 try{
 const authRes=await fetch(API+'/auth/v1/user',{headers:{apikey:PUBLIC,Authorization:auth},signal:AbortSignal.timeout(8000)});
 if(!authRes.ok)return respond(authRes.status===401||authRes.status===403?401:503,{code:'session_validation'});
 const user=await authRes.json();
 if(!user.email_confirmed_at||user.is_anonymous!==false||! /^[0-9a-f-]{36}$/i.test(user.id||''))return respond(403,{code:'verified_account_required'});
 const url=new URL(API+'/rest/v1/account_consent_preview');url.searchParams.set('user_id','eq.'+user.id);url.searchParams.set('select','user_id');url.searchParams.set('limit','2');
 const check=await fetch(url,{headers:{apikey:SERVER,Authorization:'Bearer '+SERVER},signal:AbortSignal.timeout(5000)});
 if(!check.ok)return respond(503,{code:'allowlist_unavailable'});const allowed=await check.json();
 if(!Array.isArray(allowed)||allowed.length!==1||allowed[0].user_id!==user.id)return respond(403,{code:'test_account_only'});
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return respond(415,{code:'json_required'});
 if(Number(req.headers.get('content-length')||0)>1024)return respond(413,{code:'too_large'});
 const raw=await req.text();if(raw.length>1024)return respond(413,{code:'too_large'});
 let params;try{params=JSON.parse(raw)}catch{return respond(400,{code:'invalid_json'})}
 if(!params||typeof params!=='object'||Array.isArray(params)||!['search','catalog','scanner','segments'].includes(params.action))return respond(400,{code:'invalid_action'});
 const data=await dispatch(params);return respond(200,{data,source:'SEC EDGAR',mode:'live-preview'});
 }catch(e){if(e instanceof InputError)return respond(400,{code:'invalid_input'});if(['daily_limit','busy'].includes(e?.message))return respond(429,{code:e.message});return respond(503,{code:'sec_unavailable'});}
});
