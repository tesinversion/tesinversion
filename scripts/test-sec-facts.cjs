const assert=require('node:assert/strict');
const {extract,editField,restoreField,reports}=require('../lib/sec-facts.cjs');
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name);}
const fixture=(cik,name,accession,start,end,document,values)=>{
 const filed=end.slice(0,4)+'-12-31'; // date not material; actual filing date used below
 const filing=new Date(Date.parse(end)+45*86400000).toISOString().slice(0,10);
 const sub={cik,name,filings:{recent:{form:['10-K'],accessionNumber:[accession],reportDate:[end],filingDate:[filing],primaryDocument:[document]}}};
 const facts={cik,entityName:name,facts:{'us-gaap':{}}};
 for(const [tag,val] of Object.entries(values))facts.facts['us-gaap'][tag]={units:{USD:[{start,end,val:val*1e6,accn:accession,form:'10-K',filed:filing,fy:2025,fp:'FY'}]}};
 return {sub,facts,accession,start,end};
};
// Synthetic API-shaped fixtures. Amounts transcribed from the indicated 2025 10-Ks;
// not a copy of a live Company Facts response. Microsoft D&A + other is not pure D&A.
const apple=()=>fixture(320193,'Apple Inc.','0000320193-25-000079','2024-09-29','2025-09-27','aapl-20250927.htm',{OperatingIncomeLoss:133050,RevenueFromContractWithCustomerExcludingAssessedTax:416161,DepreciationDepletionAndAmortization:11698});
const meta=()=>fixture(1326801,'Meta Platforms, Inc.','0001628280-26-003942','2025-01-01','2025-12-31','meta-20251231.htm',{OperatingIncomeLoss:83276,RevenueFromContractWithCustomerExcludingAssessedTax:200966,DepreciationDepletionAndAmortization:18616});
const microsoft=()=>fixture(789019,'Microsoft Corporation','0000950170-25-100235','2024-07-01','2025-06-30','msft-20250630.htm',{OperatingIncomeLoss:128528,RevenueFromContractWithCustomerExcludingAssessedTax:281724});
const run=(x,mode='ebitda')=>extract(mode,x.sub,x.facts,x.accession).fields;
const rows=(x,t)=>x.facts.facts['us-gaap'][t].units.USD;
test('Apple FY 2025, cierre septiembre',()=>{const f=run(apple());assert.equal(f.ebit.value,133050);assert.equal(f.revenue.value,416161);assert.equal(f.da.value,11698);assert.equal(f.ebit.value+f.da.value,144748);});
test('Meta FY 2025, cierre diciembre',()=>{const f=run(meta());assert.equal(f.ebit.value+f.da.value,101892);});
test('Microsoft FY 2025, cierre junio; D&A no inferida',()=>{const f=run(microsoft());assert.equal(f.ebit.value,128528);assert.equal(f.revenue.value,281724);assert.equal(f.da.value,null);});
test('Comparativo de otro accession no sustituye original',()=>{const x=apple(),r=rows(x,'OperatingIncomeLoss');r.push({...r[0],accn:'0000320193-26-000026',val:999});assert.equal(run(x).ebit.value,133050);});
test('Trimestre no se usa como anual',()=>{const x=apple();rows(x,'OperatingIncomeLoss')[0].start='2025-07-01';assert.equal(run(x).ebit.value,null);});
test('Otra moneda no se mezcla',()=>{const x=apple();x.facts.facts['us-gaap'].OperatingIncomeLoss.units.EUR=rows(x,'OperatingIncomeLoss');delete x.facts.facts['us-gaap'].OperatingIncomeLoss.units.USD;assert.equal(run(x).ebit.value,null);});
test('Etiquetas de ingresos discordantes',()=>{const x=meta();x.facts.facts['us-gaap'].Revenues={units:{USD:[{...rows(x,'RevenueFromContractWithCustomerExcludingAssessedTax')[0],val:1}]}};assert.equal(run(x).revenue.state,'review');});
test('Dato negativo no válido D&A',()=>{const x=meta();rows(x,'DepreciationDepletionAndAmortization')[0].val=-5;assert.equal(run(x).da.value,null);});
test('Cero explícito se conserva',()=>{const x=meta();rows(x,'DepreciationDepletionAndAmortization')[0].val=0;assert.equal(run(x).da.value,0);});
test('Empresa diferente rechazada',()=>{const x=meta();x.facts.cik=320193;assert.throws(()=>run(x));});
test('Informe no seleccionado',()=>{const x=meta();x.accession='0001628280-25-000001';assert.throws(()=>run(x));});
test('Duraciones discordantes bloqueadas',()=>{const x=meta();rows(x,'OperatingIncomeLoss')[0].start='2025-01-02';assert.equal(run(x).ebit.state,'review');});
test('ROIC: tasa y deuda pendientes, patrimonio de cierre',()=>{const x=meta();x.facts.facts['us-gaap'].StockholdersEquity={units:{USD:[{end:x.end,val:217243e6,accn:x.accession,form:'10-K'}]}};const f=run(x,'roic');assert.equal(f.equity.value,217243);assert.equal(f.short.value,null);assert.equal(f.long.value,null);assert.equal(f.tax.value,null);});
test('Editar y restaurar fuente',()=>{const original=run(meta()).ebit,edited=editField(original,'83000');assert.equal(edited.value,83000);assert.equal(edited.state,'manual');assert.equal(edited.original,83276);assert.equal(restoreField(edited).value,83276);assert.equal(edited.source,original.source);});
test('Vacío no equivale a cero; manual sin original',()=>{const f=run(microsoft()).da;assert.equal(editField(f,'').value,null);assert.equal(editField(f,'0').value,0);assert.throws(()=>restoreField(f));assert.throws(()=>editField(f,'Infinity'));});
test('Enmienda obliga revisión',()=>{const x=apple(),r=x.sub.filings.recent;r.form.push('10-K/A');r.accessionNumber.push('0000320193-25-000080');r.reportDate.push(x.end);r.filingDate.push('2025-12-01');r.primaryDocument.push('aapl-a.htm');assert.equal(reports(x.sub).length,2);assert.equal(run(x).ebit.state,'review');});
function instant(x,tag,value){x.facts.facts['us-gaap'][tag]={units:{USD:[{end:x.end,val:value*1e6,accn:x.accession,form:'10-K'}]}};}
test('ROIC: exactamente seis campos, sin efectivo ni arrendamientos',()=>{const x=meta();instant(x,'CashAndCashEquivalentsAtCarryingValue',123);instant(x,'OperatingLeaseLiabilityCurrent',20);instant(x,'OperatingLeaseLiabilityNoncurrent',30);assert.deepEqual(Object.keys(run(x,'roic')).sort(),['ebit','equity','invest','long','short','tax']);});
test('ROIC: inversiones CP conflictivas quedan pendientes',()=>{const x=meta();instant(x,'MarketableSecuritiesCurrent',70);instant(x,'ShortTermInvestments',100);assert.equal(run(x,'roic').invest.value,null);});
test('ROIC: inversiones CP válidas, no inversiones LP',()=>{const x=meta();instant(x,'ShortTermInvestments',100);instant(x,'MarketableSecuritiesNoncurrent',200);assert.equal(run(x,'roic').invest.state,'imported');assert.equal(run(x,'roic').invest.value,100);});
test('ROIC: cero explícito distinto de dato ausente',()=>{const x=meta();assert.equal(run(x,'roic').invest.value,null);instant(x,'MarketableSecuritiesCurrent',0);assert.equal(run(x,'roic').invest.value,0);});
test('EBIT: las etiquetas visibles distintas no cambian el concepto',()=>{for(const label of ['Operating income','Income from operations','Operating profit','Income (loss) from operations']){const x=apple();x.facts.facts['us-gaap'].OperatingIncomeLoss.label=label;assert.equal(run(x).ebit.value,133050);}});
test('EBIT: nombre similar de extensión no autoriza importación',()=>{const x=apple(),f=x.facts.facts;f.aapl={AdjustedOperatingIncome:{label:'Operating income',units:f['us-gaap'].OperatingIncomeLoss.units}};delete f['us-gaap'].OperatingIncomeLoss;const out=run(x).ebit;assert.equal(out.value,null);assert.equal(out.hints[0].tag,'AdjustedOperatingIncome');});
test('EBIT: beneficio antes de impuestos no sustituye resultado operativo',()=>{const x=apple(),f=x.facts.facts['us-gaap'];f.IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest=f.OperatingIncomeLoss;delete f.OperatingIncomeLoss;assert.equal(run(x).ebit.value,null);});
test('EBIT: dato segmentado no sustituye total consolidado',()=>{const x=apple();rows(x,'OperatingIncomeLoss')[0].dimensions={segment:'Example'};assert.equal(run(x).ebit.value,null);});
test('D&A: depreciación y otros conceptos no se usan como D&A',()=>{const x=microsoft();x.facts.facts['us-gaap'].DepreciationAmortizationAndOther={label:'Depreciation and amortization',units:{USD:[{...rows(x,'OperatingIncomeLoss')[0],val:999e6}]}};assert.equal(run(x).da.value,null);});
test('Diccionario común entre calculadoras y Escáner',()=>{const {CONCEPTS,MAP}=require('../lib/sec-facts.cjs');const {FIELDS}=require('../lib/scanner-annual.cjs');assert.equal(MAP.roic.ebit,FIELDS.ebit);assert.equal(MAP.ebitda.revenue,FIELDS.revenue);assert.equal(MAP.roic.invest,FIELDS.marketable);assert.equal(MAP.roic.short,FIELDS.debtCP);assert.equal(MAP.roic.long,FIELDS.debtLP);assert.equal(CONCEPTS.ebit,FIELDS.ebit);});
test('Ventas parciales frente a ingresos totales: conciliación Walmart FY2026',()=>{const x=fixture(104169,'Walmart','0000104169-26-000055','2025-02-01','2026-01-31','wmt-20260131.htm',{RevenueFromContractWithCustomerExcludingAssessedTax:706413,Revenues:713163,OperatingIncomeLoss:29825,CostOfGoodsAndServicesSold:535395,SellingGeneralAndAdministrativeExpense:147943});const f=run(x);assert.equal(f.revenue.value,713163);assert.equal(f.revenue.tag,'Revenues');assert.equal(f.ebit.value,29825);rows(x,'SellingGeneralAndAdministrativeExpense')[0].val=1;assert.equal(run(x).revenue.value,null);});
test('Filas nulas o malformadas no interrumpen selección',()=>{const x=apple(),r=rows(x,'OperatingIncomeLoss');r.unshift(null,'invalid',{});assert.equal(run(x).ebit.value,133050);});
test('Fecha de presentación incompatible no se importa',()=>{const x=apple(),r=rows(x,'OperatingIncomeLoss');r[0].filed='2025-12-31';assert.equal(run(x).ebit.value,null);});
test('Observación válida prevalece sobre fila de presentación incorrecta',()=>{const x=apple(),r=rows(x,'OperatingIncomeLoss');r.push({...r[0],filed:'2025-12-31',val:1e6});assert.equal(run(x).ebit.value,133050);});
test('Etiquetas españolas: normalización de tildes, sin autorizar extensiones',()=>{const {recognizeLabel}=require('../lib/financial-labels.cjs');assert.ok(recognizeLabel('  Resultado de EXPLOTACION ').includes('ebit'));assert.ok(recognizeLabel('Deuda financiera corriente').includes('debtCP'));assert.ok(recognizeLabel('Resultado neto del ejercicio').includes('consolidatedNet'));assert.equal(recognizeLabel('EBITDA ajustado').length,0);const x=apple(),f=x.facts.facts;f.custom={Resultado:{label:'Resultado de explotación',units:f['us-gaap'].OperatingIncomeLoss.units}};delete f['us-gaap'].OperatingIncomeLoss;const r=run(x).ebit;assert.equal(r.value,null);assert.equal(r.hints[0].tag,'Resultado');});
test('NIIF: identificación orientativa no activa moneda ni taxonomía',()=>{const x=apple();x.facts.facts['ifrs-full']={ProfitLossFromOperatingActivities:{label:'Resultado de explotación',units:{EUR:rows(x,'OperatingIncomeLoss')}}};delete x.facts.facts['us-gaap'].OperatingIncomeLoss;const f=run(x).ebit;assert.equal(f.value,null);assert.equal(f.hints[0].taxonomy,'ifrs-full');});
test('Deuda: componentes explícitos conciliados, sin arrendamientos',()=>{const x=apple();instant(x,'LongTermDebtCurrent',20);instant(x,'ShortTermBorrowings',30);instant(x,'OperatingLeaseLiabilityCurrent',99);const f=run(x,'roic').short;assert.equal(f.value,50);instant(x,'CommercialPaper',10);assert.equal(run(x,'roic').short.value,50);instant(x,'FinanceLeaseLiabilityCurrent',999);assert.equal(run(x,'roic').short.value,50);instant(x,'LongTermDebtNoncurrent',100);assert.equal(run(x,'roic').long.value,100);});
console.log('SEC '+n+' pruebas superadas');


// API-shaped, transcribed annual statement fixtures; no issuer-specific branch.
test('Commercial paper + vencimiento: pasivo corriente reconciliado (Apple FY2026)',()=>{
 const x=fixture(320193,'Apple Inc.','0000320193-26-000026','2025-09-28','2026-09-26','aapl-20260926.htm',{OperatingIncomeLoss:158063});
 for(const [k,v] of Object.entries({CommercialPaper:1997,LongTermDebtCurrent:9906,LongTermDebtNoncurrent:68208,AccountsPayableCurrent:82252,OtherLiabilitiesCurrent:66124,ContractWithCustomerLiabilityCurrent:9636,LiabilitiesCurrent:169915}))instant(x,k,v);
 assert.equal(run(x,'roic').short.value,11903);assert.equal(run(x,'roic').long.value,68208);
 instant(x,'LiabilitiesCurrent',169916);assert.equal(run(x,'roic').short.value,null);
});
test('Meta FY2025: ausencia de deuda CP separada demostrada por pasivo conciliado; AP comercial',()=>{
 const x=meta();for(const [k,v] of Object.entries({AccountsPayableTradeCurrent:8894,OperatingLeaseLiabilityCurrent:2213,AccruedLiabilitiesCurrent:30729,LiabilitiesCurrent:41836,LongTermDebtNoncurrent:58744}))instant(x,k,v);
 assert.equal(run(x,'roic').short.value,0);assert.equal(run(x,'roic').long.value,58744);
 const {extractExtra}=require('../lib/sec-calculator-extra.cjs');assert.equal(extractExtra('working-capital',x.sub,x.facts,x.accession).fields.payables.value,8894);
 instant(x,'DebtCurrent',7);assert.equal(run(x,'roic').short.value,null);
});
test('Walmart FY2026: inversiones CP no separadas, activos corrientes conciliados',()=>{
 const x=fixture(104169,'Walmart','0000104169-26-000055','2025-02-01','2026-01-31','wmt-20260131.htm',{OperatingIncomeLoss:1});
 for(const [k,v] of Object.entries({CashAndCashEquivalentsAtCarryingValue:10727,ReceivablesNetCurrent:11172,InventoryNet:58851,PrepaidExpenseAndOtherAssetsCurrent:4124,AssetsCurrent:84874}))instant(x,k,v);
 assert.equal(run(x,'roic').invest.value,0);instant(x,'AssetsCurrent',84875);assert.equal(run(x,'roic').invest.value,null);
});
test('Nike FY2026: resultado operativo conciliado con ingresos, gastos e intereses no operativos',()=>{
 const x=fixture(320187,'Nike','0000320187-26-000088','2025-06-01','2026-05-31','nke-20260531.htm',{Revenues:46398,CostOfRevenue:26487,GrossProfit:19911,SellingGeneralAndAdministrativeExpense:16114,IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest:3900,InterestIncomeExpenseNonoperatingNet:50,OtherNonoperatingIncomeExpense:53});
 assert.equal(run(x).ebit.value,3797);rows(x,'OtherNonoperatingIncomeExpense')[0].val=54e6;assert.equal(run(x).ebit.value,null);
});

// Actual annual balances checked against 10-Ks, encoded as API-shaped fixtures.
test('Target: combined cash and investments split, combined debt excludes both finance leases',()=>{
 const x=fixture(27419,'Target','0000027419-26-000014','2025-02-02','2026-01-31','tgt-20260131.htm',{OperatingIncomeLoss:5117});
 for(const [k,v] of Object.entries({CashCashEquivalentsAndShortTermInvestments:5488,ShortTermInvestments:4611,InventoryNet:12304,OtherAssetsCurrent:2213,AssetsCurrent:20005,AccountsPayableCurrent:12622,AccruedLiabilitiesCurrent:6478,LiabilitiesCurrent:21230,LongTermDebtAndCapitalLeaseObligationsCurrent:2130,LongTermDebtAndCapitalLeaseObligations:14326,FinanceLeaseLiabilityCurrent:131,FinanceLeaseLiabilityNoncurrent:1982,FinanceLeaseLiability:2113}))instant(x,k,v);
 const pos=require('../lib/sec-calculator-extra.cjs').extractExtra('posicion-financiera',x.sub,x.facts,x.accession).fields;
 assert.equal(pos.cash.value,877);assert.equal(pos.securities.value,4611);assert.equal(pos.short.value,1999);assert.equal(pos.long.value,12344);
 instant(x,'FinanceLeaseLiability',2114);assert.equal(run(x,'roic').short.value,null);
});
test('Nike: finished goods and available-for-sale securities only after whole balance reconciliation',()=>{
 const x=fixture(320187,'Nike','0000320187-26-000088','2025-06-01','2026-05-31','nke-20260531.htm',{OperatingIncomeLoss:3797});
 for(const [k,v] of Object.entries({CashAndCashEquivalentsAtCarryingValue:7563,DebtSecuritiesAvailableForSaleExcludingAccruedInterestCurrent:1464,AccountsReceivableNetCurrent:5931,InventoryFinishedGoodsNetOfReserves:7501,PrepaidExpenseAndOtherAssetsCurrent:2144,AssetsCurrent:24603}))instant(x,k,v);
 assert.equal(run(x,'roic').invest.value,1464);assert.equal(require('../lib/sec-calculator-extra.cjs').extractExtra('working-capital',x.sub,x.facts,x.accession).fields.inventory.value,7501);
 instant(x,'AssetsCurrent',24604);assert.equal(run(x,'roic').invest.value,null);
});
test('Microsoft: current liabilities fully reconcile with current debt and unearned revenue',()=>{
 const x=microsoft();for(const [k,v] of Object.entries({AccountsPayableCurrent:42416,LongTermDebtCurrent:9227,LongTermDebtNoncurrent:31067,EmployeeRelatedLiabilitiesCurrent:14945,ContractWithCustomerLiabilityCurrent:72965,OtherLiabilitiesCurrent:26738,IncomeTaxesPayable:2534,LiabilitiesCurrent:168825}))instant(x,k,v);
 assert.equal(run(x,'roic').short.value,9227);
});

// Chipotle FY2025: explicit zero total long-term debt and disjoint current liabilities.
test('Zero long-term debt and full current liability reconciliation (restaurant model)',()=>{
 const x=fixture(1058090,'Chipotle','0001058090-26-000009','2025-01-01','2025-12-31','cmg-20251231.htm',{OperatingIncomeLoss:1935.798});
 for(const [k,v] of Object.entries({LongTermDebt:0,AccountsPayableCurrent:212.813,AccruedLiabilitiesCurrent:182.448,EmployeeRelatedLiabilitiesCurrent:250.126,ContractWithCustomerLiabilityCurrent:240.375,OperatingLeaseLiabilityCurrent:302.380,LiabilitiesCurrent:1188.142}))instant(x,k,v);
 assert.equal(run(x,'roic').short.value,0);assert.equal(run(x,'roic').long.value,0);
 instant(x,'LongTermDebtCurrent',1);assert.equal(run(x,'roic').long.value,null);assert.equal(run(x,'roic').short.value,null);
});
