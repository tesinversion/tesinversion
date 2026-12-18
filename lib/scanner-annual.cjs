'use strict';
// Pure annual normalization, shared across issuers; no I/O or FCF formula.
const {reports,chooseReport,selectField,CONCEPTS}=require('./sec-facts.cjs');
const FIELDS=Object.freeze({...Object.fromEntries(['revenue','ebit','netIncome','grossProfit','cost','cashFlow','cash','equity','marketable','capexPPE','capexIntangibles','dividends','repurchases','pretax','tax','debtCP','debtLP','inventory','receivables','payables'].map(k=>[k,CONCEPTS[k]])),capexTotal:{tags:['PaymentsToAcquireProductiveAssets'],kind:'duration',nonnegative:true},dividendsTotal:{tags:['PaymentsOfDividends'],kind:'duration',nonnegative:true},receivablesBroad:{tags:['ReceivablesNetCurrent','AccountsAndOtherReceivablesNetCurrent'],kind:'instant',nonnegative:true}});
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
 // Confirm alternative current balances only against complete, independently reported totals.
 const clean=x=>!valid(x)&&!x?.candidates?.length;
 const ties=(total,items)=>valid(total)&&items.every(valid)&&Math.abs(total.value-items.reduce((sum,x)=>sum+x.value,0))<1e-8;
 // A subtotal is a control, never a third addend. A generic securities tag
 // is current only if the full current-asset presentation reconciles.
 const funds=instant('CashCashEquivalentsAndShortTermInvestments');
 const assets=instant('AssetsCurrent'),prepaid=instant('PrepaidExpenseAndOtherAssetsCurrent');
 const sale=instant('AssetsOfDisposalGroupIncludingDiscontinuedOperation');
 const investments=instant('ShortTermInvestments'),other=instant('OtherShortTermInvestments');
 const securities=instant('MarketableSecuritiesCurrent'),generic=instant('MarketableSecurities');
 const inv=clean(investments)?other:investments,sec=clean(securities)?generic:securities;
 const unique=(a,b)=>clean(b)||valid(a)&&valid(b)&&a.value===b.value;
 const balances=items=>ties(assets,[...items,fields.receivables,fields.inventory,prepaid,...(clean(sale)?[]:[sale])]);
 if(valid(inv)&&valid(sec)&&unique(inv,other)&&unique(sec,generic)&&valid(fields.cash)&&
    (clean(funds)||ties(funds,[fields.cash,inv])||ties(funds,[fields.cash,inv,sec]))&&balances([fields.cash,inv,sec])){
  const value=Math.round((inv.value+sec.value)*1e6)/1e6;
  fields.shortInvestments=inv;
  fields.currentSecurities=sec;
  fields.marketable={...inv,value,original:value,method:'sum',tag:inv.tag+' + '+sec.tag,
   reconciliation:'Inversiones a corto plazo y valores negociables separados. El activo corriente cuadra sin duplicar subtotales.'};
 }else if(valid(inv)&&valid(sec)&&unique(sec,generic)&&balances([fields.cash,inv])&&valid(funds)&&ties(funds,[fields.cash,inv])&&unique(inv,other)){
  fields.marketable={...inv,reconciliation:'El subtotal de liquidez ya explica el activo corriente. No se añaden otros títulos.'};
 }else if(valid(inv)&&valid(sec)&&valid(assets)&&valid(fields.cash)&&valid(prepaid)&&valid(fields.receivables)&&valid(fields.inventory)){
  fields.marketable={...review('Revisar posible solapamiento entre inversiones y valores negociables.'),candidates:[inv,sec]};
 }else if(valid(inv)&&unique(inv,other)&&clean(sec)&&valid(funds)&&ties(funds,[fields.cash,inv])&&balances([funds])){
  fields.marketable=inv;
 }else if(clean(inv)&&valid(sec)&&unique(sec,generic)&&balances([fields.cash,sec])&&(clean(funds)||ties(funds,[fields.cash,sec])||ties(funds,[fields.cash]))){
  fields.marketable=sec;
 }
 if(clean(fields.marketable)){
  const combined=instant('CashCashEquivalentsAndShortTermInvestments');
  if(ties(instant('AssetsCurrent'),[combined,fields.inventory,fields.receivables,instant('PrepaidExpenseAndOtherAssetsCurrent')]))
   difference('marketable',combined,fields.cash,'Efectivo e inversiones corrientes menos efectivo, conciliado con el activo corriente');
 }
 // Only include a security when the other balance lines independently
 // reconcile. A generic securities disclosure can be a subset.
 const ar=instant('AccountsReceivableNetCurrent'),stock=instant('InventoryNet');
 const misc=instant('OtherAssetsCurrent'),advances=instant('PrepaidExpenseCurrent');
 const loans=instant('NotesAndLoansReceivableNetCurrent');
 const afs=instant('AvailableForSaleSecuritiesDebtSecuritiesCurrent'),htm=instant('HeldToMaturitySecuritiesCurrent');
 const restricted=instant('RestrictedCashCurrent'),locked=instant('RestrictedCashNoncurrent');
 const combinedCash=instant('CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents');
 const splitAssets=items=>ties(assets,[fields.cash,...items]);
 const absent=list=>list.every(clean);
 if(clean(fields.marketable)&&absent([funds,inv,other,securities,sale,instant('TimeDepositsAtCarryingValue'),instant('DebtSecuritiesAvailableForSaleExcludingAccruedInterestCurrent')])){
  if(valid(afs)&&clean(htm)&&(clean(generic)||valid(generic)&&generic.value<=afs.value)&&
     splitAssets([ar,stock,misc,afs])){
   fields.marketable={...afs,reconciliation:'Los títulos corrientes disponibles para la venta completan el activo corriente. No se suman desgloses adicionales.'};
  }else if(valid(htm)&&absent([afs,generic,stock])&&splitAssets([ar,instant('MaterialsSuppliesAndOther'),misc,htm])){
   fields.marketable={...htm,reconciliation:'Inversiones corrientes mantenidas hasta el vencimiento conciliadas con el balance.'};
  }
 }
 const deposits=instant('TimeDepositsAtCarryingValue');
 const debtAFS=instant('DebtSecuritiesAvailableForSaleExcludingAccruedInterestCurrent');
 const heldSale=instant('AssetsOfDisposalGroupIncludingDiscontinuedOperationCurrent');
 if(clean(fields.cash)&&valid(combinedCash)&&valid(restricted)&&valid(locked)&&valid(deposits)&&
    valid(fields.marketable)&&fields.marketable.value===0&&absent([inv,other,generic,afs,htm,debtAFS,funds])&&
    ties(instant('RestrictedInvestmentsCurrent'),[restricted,locked])){
  const liquid=Math.round((combinedCash.value-restricted.value-locked.value)*1e6)/1e6;
  if(liquid>=0&&ties(assets,[{...combinedCash,value:liquid},deposits,instant('AccountsNotesAndLoansReceivableNetCurrent'),stock,advances])){
   fields.cash={...combinedCash,value:liquid,original:liquid,method:'difference',tag:combinedCash.tag+' − '+restricted.tag+' − '+locked.tag,
    reconciliation:'Efectivo total menos efectivo restringido corriente y no corriente. El balance cuadra con los depósitos separados.'};
   fields.marketable={...deposits,reconciliation:'Depósitos a plazo separados del efectivo en el activo corriente. Valores negociables declarados en cero.'};
  }
 }
 if(clean(fields.marketable)&&absent([inv,other,funds,securities,generic,afs,htm,deposits])&&valid(debtAFS)&&
    clean(fields.cash)&&absent([restricted,locked])&&ties(assets,[combinedCash,debtAFS,ar,stock,advances,heldSale,misc])){
  fields.marketable={...debtAFS,reconciliation:'Títulos disponibles para la venta clasificados como corrientes. El efectivo combinado solo se usa para comprobar el balance.'};
 }
 // Inventory may be presented as components. Require the entire current
 // balance to tie and never add components to a reported inventory total.
 const energy=instant('EnergyRelatedInventory'),partsNet=instant('InventoryPartsAndComponentsNetOfReserves');
 const supplies=instant('MaterialsSuppliesAndOther'),combinedAR=instant('ReceivablesNetCurrent');
 if(clean(fields.inventory)&&absent([inv,other,funds,securities,generic,afs,deposits,debtAFS,sale,heldSale])){
  if(absent([supplies,htm])&&ties(combinedAR,[ar,loans])&&splitAssets([combinedAR,energy,partsNet,misc])){
   const value=Math.round((energy.value+partsNet.value)*1e6)/1e6;
   fields.inventory={...energy,value,original:value,method:'sum',tag:energy.tag+' + '+partsNet.tag,
    reconciliation:'Inventario de productos más materiales y repuestos netos. La suma concilia con el activo corriente.'};
  }else if(absent([energy,partsNet])&&valid(htm)&&valid(fields.marketable)&&ties(htm,[fields.marketable])&&
           splitAssets([ar,supplies,misc,htm])){
   fields.inventory={...supplies,reconciliation:'Materiales y suministros identificados en el activo corriente. El balance cuadra sin otra línea de inventarios.'};
  }
 }
 // Record no separate line only when the entire balance is explained.
 // Do not convert a missing investment into an imported numeric zero.
 if(clean(fields.marketable)&&absent([inv,other,funds,securities,generic,afs,htm,deposits,debtAFS,sale,heldSale])&&
   [[ar,stock,misc],[ar,loans,stock,prepaid],[ar,loans,stock,advances,misc],
    [instant('ReceivablesNetCurrent'),instant('EnergyRelatedInventory'),instant('InventoryPartsAndComponentsNetOfReserves'),misc],
    [restricted,ar,advances,instant('LossContingencyReceivableCurrent'),instant('IncomeTaxesReceivable'),misc]
   ].some(splitAssets)){
  fields.marketable={...review('El balance cuadra sin una línea separada de inversiones corrientes.'),separateLine:false,source:r.url,accession:r.accession};
 }
 // Separate financial debt from leases. Never infer a missing borrowing as zero.
 const totalDebt=instant('LongTermDebt'),maturity=instant('LongTermDebtCurrent'),noncurrent=instant('LongTermDebtNoncurrent');
 if(clean(fields.debtLP)&&clean(noncurrent)&&clean(instant('LongTermDebtAndCapitalLeaseObligations')))
  difference('debtLP',totalDebt,maturity,'Deuda a largo plazo menos vencimientos corrientes');
 if(clean(fields.debtCP)&&clean(maturity)&&valid(totalDebt)&&valid(noncurrent)&&totalDebt.value>=noncurrent.value){
  const d=instant('DebtCurrent'),short=instant('ShortTermBorrowings'),paper=instant('CommercialPaper');
  if(valid(d)&&valid(short)&&(clean(paper)||valid(paper)&&paper.value<=short.value)&&
     clean(instant('LongTermDebtAndCapitalLeaseObligationsCurrent'))&&
     Math.abs(d.value-short.value-(totalDebt.value-noncurrent.value))<1e-8)
   fields.debtCP={...d,reconciliation:'Deuda corriente conciliada con préstamos a corto plazo más deuda a largo plazo menos su parte no corriente.'};
 }
 // Require a complete balance layout and independent debt facts, even for zero.
 if(clean(fields.debtCP)){
  const read=tags=>selectField(facts,r,{tags,kind:'instant',nonnegative:true});
  const broad=instant('DebtCurrent'),short=instant('ShortTermBorrowings'),paper=instant('CommercialPaper');
  const cp=instant('LongTermDebtAndCapitalLeaseObligationsCurrent'),lp=instant('LongTermDebtAndCapitalLeaseObligations');
  const liabilities=instant('LiabilitiesCurrent'),leases=instant('OperatingLeaseLiabilityCurrent');
  const deferred=read(['ContractWithCustomerLiabilityCurrent','DeferredRevenueCurrent']);
  const taxes=read(['IncomeTaxesPayable','AccruedIncomeTaxesCurrent','IncomeTaxesPayableCurrent']);
  const agrees=(x,n)=>clean(x)||(valid(x)&&Math.abs(x.value-n)<1e-8);
  const base=[fields.payables,deferred,taxes,leases];
  const accrued=read(['AccruedLiabilitiesCurrent','OtherLiabilitiesCurrent','AccruedExpensesAndOtherLiabilitiesCurrent']);
  if(valid(maturity)&&maturity.value===0&&[broad,short,paper,cp].every(x=>agrees(x,0))&&
     ties(liabilities,[...base,accrued,maturity])){
   fields.debtCP={...maturity,tag:'LiabilitiesCurrent: conciliación con LongTermDebtCurrent',
    reconciliation:'Vencimientos corrientes declarados en cero. Proveedores, gastos acumulados, ingresos diferidos, impuestos y arrendamientos operativos explican todo el pasivo corriente.'};
  }
  const fc=instant('FinanceLeaseLiabilityCurrent'),fl=instant('FinanceLeaseLiabilityNoncurrent');
  const wages=read(['EmployeeRelatedLiabilitiesCurrent','EmployeeBenefitsAndShareBasedCompensationAccruedLiabilitiesCurrent']);
  const salesTax=read(['SalesTaxesPayableCurrent','SalesTaxPayableCurrent','SalesAndExciseTaxPayableCurrent']);
  const other=read(['OtherAccruedLiabilitiesCurrent','OtherLiabilitiesCurrent','AccruedLiabilitiesCurrent']);
  // A contract liability can be only one component of deferred revenue.
  const fullDeferred=instant('DeferredRevenueCurrent'),contract=instant('ContractWithCustomerLiabilityCurrent');
  const borrowing=clean(short)?paper:short,notes=instant('NotesAndLoansPayable'),otherLoans=instant('OtherShortTermBorrowings');
  const principal=instant('LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths');
  const noLeaseMix=[fc,fl,instant('FinanceLeaseLiability')].every(x=>agrees(x,0));
  // Accept a reported total only against a complete balance layout.
  // Detail inside the total is evidence, never another addend.
  const grouped=instant('AccountsPayableAndAccruedLiabilitiesCurrent');
  const dividends=instant('DividendsPayableCurrent'),otherCurrent=instant('OtherLiabilitiesCurrent');
  const income=instant('AccruedIncomeTaxesCurrent'),trade=instant('AccountsPayableCurrent');
  const disposed=instant('LiabilitiesOfDisposalGroupIncludingDiscontinuedOperationCurrent');
  const reportedLayouts=[
   [grouped],
   [trade,otherCurrent,wages,income],
   [trade,otherCurrent,wages,income,contract],
   [trade,otherCurrent,wages,disposed],
   [trade,otherCurrent,income,dividends],
   [trade,otherCurrent,instant('TaxesPayableCurrent'),dividends,wages,contract]
  ];
  if(clean(fields.debtCP)&&valid(broad)&&broad.value>0&&valid(noncurrent)&&clean(cp)&&clean(lp)&&
     noLeaseMix&&clean(short)&&clean(notes)&&[maturity,paper,otherLoans].every(x=>clean(x)||valid(x)&&x.value<=broad.value)&&
     (valid(maturity)||clean(maturity)&&valid(totalDebt)&&totalDebt.value>=noncurrent.value&&totalDebt.value-noncurrent.value<=broad.value)&&
     (!valid(maturity)||clean(totalDebt)||ties(totalDebt,[maturity,noncurrent]))&&
     (clean(paper)&&clean(otherLoans)||valid(maturity)&&valid(paper)&&
      (clean(otherLoans)?ties(broad,[maturity,paper]):ties(broad,[maturity,paper,otherLoans])))&&
     reportedLayouts.some(items=>ties(liabilities,[broad,...items]))){
   fields.debtCP={...broad,reconciliation:'El saldo de deuda declarado y las demás partidas del balance cuadran con el pasivo corriente. Los vencimientos incluidos se cuentan una sola vez.'};
  }
  const leaseTotal=instant('FinanceLeaseLiability');
  if(clean(fields.debtCP)&&clean(broad)&&clean(cp)&&clean(lp)&&clean(maturity)&&valid(short)&&
     [notes,paper,otherLoans].every(x=>agrees(x,0))&&ties(totalDebt,[short,noncurrent])&&
     ties(leaseTotal,[fc,fl])&&ties(liabilities,[grouped,short,contract,leases,fc,otherCurrent])){
   fields.debtCP={...short,reconciliation:'Los arrendamientos aparecen por separado. La deuda corriente más la no corriente coincide con el total de deuda.'};
  }
  if(clean(fields.debtCP)&&clean(broad)&&clean(maturity)&&clean(noncurrent)&&[short,notes,paper,otherLoans].every(x=>agrees(x,0))&&
     valid(cp)&&valid(lp)&&valid(fc)&&valid(fl)&&cp.value>=fc.value&&lp.value>=fl.value&&
     ties(leaseTotal,[fc,fl])&&ties(liabilities,[grouped,cp])&&ties(totalDebt,[cp,lp])&&
     ties(instant('LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities'),[cp,lp])){
   difference('debtCP',cp,fc,'Vencimientos menos arrendamientos financieros corrientes');
   if(clean(fields.debtLP))difference('debtLP',lp,fl,'Saldo no corriente menos arrendamientos financieros no corrientes');
  }
  // Current debt and long-term carrying value independently confirm the split.
  if(clean(fields.debtCP)&&noLeaseMix&&clean(cp)&&clean(lp)&&valid(notes)&&valid(maturity)&&
     agrees(short,notes.value)&&agrees(principal,maturity.value)&&
     (clean(paper)&&clean(otherLoans)||ties(notes,[paper,otherLoans]))&&
     ties(broad,[notes,maturity])&&ties(totalDebt,[maturity,noncurrent])&&
     ties(liabilities,[...base,accrued,broad])){
   fields.currentLoans=notes;
   fields.currentMaturities=maturity;
   fields.debtCP={...broad,reconciliation:'Los préstamos y vencimientos suman la deuda corriente declarada. El pasivo corriente y la deuda a largo plazo también cuadran.'};
  }
  if(clean(fields.debtCP)&&valid(broad)&&[short,paper,notes,otherLoans,maturity,cp,principal].every(clean)&&noLeaseMix&&
    ties(liabilities,[broad,fields.payables,accrued,deferred,taxes,leases])){
   fields.debtCP={...broad,reconciliation:'Deuda corriente presentada en una sola línea y conciliada con todo el pasivo corriente.'};
  }
  if(clean(fields.debtCP)&&valid(short)&&valid(principal)&&clean(maturity)&&clean(cp)&&noLeaseMix&&
     agrees(notes,short.value)&&(clean(paper)||valid(paper)&&paper.value<=short.value)&&
     agrees(broad,short.value+principal.value)&&
     ties(liabilities,[short,fields.payables,instant('AccruedLiabilitiesCurrent'),wages,contract,
       instant('DividendsPayableCurrent'),instant('OtherLiabilitiesCurrent'),principal])){
   const value=Math.round((short.value+principal.value)*1e6)/1e6;
   fields.debtCP={...short,value,original:value,tag:short.tag+' + '+principal.tag,
    reconciliation:'Los préstamos a corto plazo y los vencimientos consolidados de los próximos doce meses cuadran con el pasivo corriente. No se suman los desgloses por división.'};
  }
  if(clean(fields.debtCP)&&valid(notes)&&valid(cp)&&valid(lp)&&noLeaseMix&&
     valid(principal)&&principal.value===cp.value&&agrees(maturity,cp.value)&&agrees(short,notes.value)&&
     ties(notes,[paper,otherLoans])&&agrees(broad,notes.value+cp.value)&&
     ties(instant('LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities'),[cp,lp])&&
     ties(liabilities,[instant('AccountsPayableAndAccruedLiabilitiesCurrent'),notes,cp,taxes,
       instant('LiabilitiesOfDisposalGroupIncludingDiscontinuedOperation')])){
   const total=instant('LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities');
   if(clean(fields.debtLP)&&clean(noncurrent)&&agrees(totalDebt,total.value)&&
      valid(instant('LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo'))&&
      valid(instant('LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree'))){
    fields.debtLP={...lp,method:'reported-balance',reconciliation:'Saldo no corriente presentado en el balance. Total menos vencimientos corrientes. No se identificó un importe separado de arrendamientos financieros.'};
   }
   fields.currentLoans=notes;
   fields.currentMaturities=principal;
   const value=Math.round((notes.value+principal.value)*1e6)/1e6;
   fields.debtCP={...notes,value,original:value,tag:notes.tag+' + '+principal.tag,
    reconciliation:'Préstamos conciliados con papel comercial y otros préstamos. Los vencimientos coinciden con el principal y el pasivo corriente cuadra.'};
  }
  // Principal at face value can differ from carrying value. Require both schedules to tie independently.
  const principalSchedule=[principal,...['InYearTwo','InYearThree','InYearFour','InYearFive','AfterYearFive'].map(s=>instant('LongTermDebtMaturitiesRepaymentsOfPrincipal'+s))];
  // Reconcile the complete principal schedule with the two carrying amounts.
  // Issuers present the net discount with either sign. Never add it as debt.
  const costs=selectField(facts,r,{tags:['DebtInstrumentUnamortizedDiscountPremiumAndDebtIssuanceCostsNet'],kind:'instant'});
  const face=instant('DebtInstrumentCarryingAmount');
  if(clean(fields.debtCP)&&clean(broad)&&clean(cp)&&clean(lp)&&valid(paper)&&paper.value===0&&
     [short,notes,otherLoans].every(x=>agrees(x,0))&&valid(maturity)&&valid(noncurrent)&&
     valid(costs)&&ties(totalDebt,principalSchedule)&&ties(face,[totalDebt])&&
     Math.abs(totalDebt.value-Math.abs(costs.value)-maturity.value-noncurrent.value)<1e-8&&
     maturity.value<=principal.value&&principal.value-maturity.value<=Math.abs(costs.value)&&
     valid(liabilities)&&liabilities.value>=maturity.value&&ties(instant('FinanceLeaseLiability'),[fc,fl])){
   fields.debtCP={...maturity,reconciliation:'Papel comercial declarado en cero. El calendario de principal menos el descuento y los costos netos concilia con los saldos contables corriente y no corriente.'};
  }
  // Client balances are liabilities, not borrowings. Require a full tie-out.
  const client=instant('ContractWithCustomerLiability'),held=instant('FundsHeldForClients');
  if(clean(fields.debtCP)&&clean(cp)&&clean(lp)&&noLeaseMix&&[short,paper,notes,otherLoans].every(x=>agrees(x,0))&&
     valid(maturity)&&maturity.value>0&&agrees(broad,maturity.value)&&valid(noncurrent)&&noncurrent.value===0&&
     valid(client)&&client.value>0&&ties(held,[client])&&clean(contract)&&
     ties(liabilities,[instant('AccountsPayableAndAccruedLiabilitiesCurrent'),client,maturity,fullDeferred])){
   fields.debtCP={...maturity,reconciliation:'El pasivo corriente cuadra con proveedores y gastos, fondos de clientes, vencimientos e ingresos diferidos.'};
  }
  const separateBasis=ties(totalDebt,principalSchedule)&&ties(instant('DebtAndCapitalLeaseObligations'),[cp,lp]);
  if(clean(fields.debtCP)&&valid(borrowing)&&agrees(notes,borrowing.value)&&agrees(otherLoans,0)&&
     (clean(fullDeferred)||valid(fullDeferred)&&(clean(contract)||valid(contract)&&contract.value<=fullDeferred.value))&&valid(cp)&&valid(lp)&&valid(fc)&&valid(fl)&&
     cp.value>=fc.value&&lp.value>=fl.value&&ties(instant('FinanceLeaseLiability'),[fc,fl])&&
     (clean(paper)||valid(paper)&&paper.value<=borrowing.value)&&agrees(maturity,cp.value-fc.value)&&
     agrees(noncurrent,lp.value-fl.value)&&agrees(broad,borrowing.value+cp.value-fc.value)&&
     (agrees(totalDebt,cp.value+lp.value-fc.value-fl.value)||separateBasis)&&
     [clean(fullDeferred)?contract:fullDeferred].some(def=>ties(liabilities,[fields.payables,def,taxes,leases,borrowing,cp,wages,salesTax,other]))){
   const value=Math.round((borrowing.value+cp.value-fc.value)*1e6)/1e6;
   fields.debtCP={...borrowing,value,original:value,tag:borrowing.tag+' + '+cp.tag+' − '+fc.tag,
    reconciliation:'Pasivo corriente y arrendamientos financieros conciliados. Préstamos más vencimientos menos arrendamientos financieros corrientes.'};
   difference('debtLP',lp,fl,'Deuda no corriente combinada menos arrendamientos financieros no corrientes');
  }
 }
 const signed=(tag,kind)=>selectField(facts,r,{tags:[tag],kind});
 difference('equity',signed('StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest','instant'),
  signed('MinorityInterest','instant'),'Patrimonio consolidado menos participación no controladora',true);
 difference('netIncome',signed('ProfitLoss','duration'),signed('NetIncomeLossAttributableToNoncontrollingInterest','duration'),
  'Resultado consolidado menos resultado atribuible a participaciones no controladoras',true);
 if(clean(fields.debtCP)){
  const d=instant('DebtCurrent'),m=instant('LongTermDebtCurrent'),paper=instant('CommercialPaper'),short=instant('ShortTermBorrowings');
  const zero=x=>valid(x)?x.value===0:clean(x);
  if(valid(d)&&valid(m)&&d.value===m.value&&zero(paper)&&zero(short)&&
    ['OtherLiabilitiesCurrent','AccruedLiabilitiesCurrent'].some(tag=>ties(instant('LiabilitiesCurrent'),[d,fields.payables,instant(tag)])))
   fields.debtCP={...d,reconciliation:'Deuda corriente igual a vencimientos de deuda a largo plazo. Conciliada con el pasivo corriente.'};
 }
 if(valid(fields.debtCP)&&valid(maturity)&&fields.debtCP.value>maturity.value){
  const held=instant('FundsHeldForClients');
  if(valid(held)&&held.value>0&&ties(held,[instant('ContractWithCustomerLiability')])&&
     ties(instant('LiabilitiesCurrent'),[instant('AccountsPayableAndAccruedLiabilitiesCurrent'),held,maturity,instant('DeferredRevenueCurrent')]))
   fields.debtCP={...review('Los préstamos adicionales no cuadran con el pasivo corriente.'),candidates:[fields.debtCP,maturity]};
 }
 const {revenue,cost,grossProfit}=fields;
 difference('cost',revenue,grossProfit,'Ingresos menos beneficio bruto');
 difference('grossProfit',revenue,cost,'Ingresos menos costo de ventas',true);
 const mixedAR=instant('AccountsNotesAndLoansReceivableNetCurrent');
 if(clean(fields.receivablesBroad)&&clean(fields.receivables)&&valid(mixedAR))
  fields.receivablesBroad={...mixedAR,reconciliation:'Incluye cuentas y documentos por cobrar. Solo referencia para capital de trabajo provisional.'};
 const tradeSale=instant('TradeReceivablesHeldForSaleAmount'),otherAR=instant('OtherReceivablesNetCurrent');
 if(clean(fields.receivables)&&clean(fields.receivablesBroad)&&clean(instant('AccountsReceivableGrossCurrent'))&&
    ties(misc,[tradeSale,advances,otherAR])){
  if(clean(fields.inventory))fields.inventory=review('Sin inventario confirmado para calcular capital de trabajo.');
  fields.receivables={...tradeSale,reconciliation:'Cobros comerciales desglosados en otros activos corrientes. Se excluyen anticipos y otras cuentas por cobrar.'};
 }
 if(!valid(fields.receivables)){
  const gross=instant('AccountsReceivableGrossCurrent'),allowance=instant('AllowanceForDoubtfulAccountsReceivableCurrent');
  const broad=fields.receivablesBroad;
  if(!valid(broad)||!valid(gross)||!valid(allowance)||gross.value-allowance.value<=broad.value+1e-8)
   difference('receivables',gross,allowance,'Clientes brutos menos provisión para cuentas incobrables');
 }
}
function reconcileSpending(f){
 const total=f.capexTotal,t=f.capexPPE,i=f.capexIntangibles;
 const parts=[t,i].filter(valid);
 if(valid(total)){
  if(parts.some(x=>x.start!==total.start||x.value>total.value+1e-8)||
    (parts.length===2&&Math.abs(total.value-t.value-i.value)>1e-8)){
   f.capexTotal=review('El total y el desglose de CAPEX requieren conciliación.');
  }else total.reconciliation='Compras de activos productivos. El total se cuenta una sola vez.';
 }else if(!total.candidates?.length&&parts.length===2&&t.start===i.start&&t.accession===i.accession&&t.end===i.end&&t.source===i.source){
  const value=Math.round((t.value+i.value)*1e6)/1e6;
  if(Number.isFinite(value))f.capexTotal={...t,value,original:value,tag:t.tag+' + '+i.tag,method:'sum',reconciliation:'CAPEX calculado con las compras tangibles e intangibles del mismo ejercicio.'};
 }
 if(valid(f.dividendsTotal)&&valid(f.dividends)&&f.dividends.value>f.dividendsTotal.value+1e-8)
  f.dividendsTotal=review('Los dividendos ordinarios exceden el total. Revisar.');
}
// Only a complete, closed list of administrative changes is accepted.
// Unknown wording, conflicting facts or unavailable documents retain the block.
async function reviewAmendment(sub,facts,read){
 const list=reports(sub),original=list.find(x=>x.form==='10-K');
 const changes=list.filter(x=>x.end===original?.end&&x.form==='10-K/A');
 const id=cik(sub.cik);
 if(!read||!original||changes.length!==1||id!==cik(facts.cik)||!/^\d{1,10}$/.test(id)||list.filter(x=>x.end===original.end&&x.form==='10-K').length!==1)return;
 const m=changes[0];
 if(m.filed<original.filed||!m.document||!/^[\w.-]+\.html?$/.test(m.document)||m.accession===original.accession)return;
 if(m.filed===original.filed){
  const recent=sub.filings.recent;
  const accepted=x=>Date.parse(recent.acceptanceDateTime?.[recent.accessionNumber.indexOf(x.accession)]);
  if(!(accepted(m)>accepted(original)))return;
 }
 for(const [ns,items] of Object.entries(facts.facts||{})){
  if(ns==='dei')continue;
  for(const item of Object.values(items))for(const rows of Object.values(item.units||{}))if(!Array.isArray(rows)||rows.some(x=>x?.accn===m.accession))return;
 }
 const url='https://www.sec.gov/Archives/edgar/data/'+id+'/'+m.accession.replace(/-/g,'')+'/'+m.document;
 try{
  const html=await read(url);
  if(!html||html.length>8e6)return;
  for(const [tag] of html.matchAll(/<ix:(?:nonfraction|fraction)\b[^>]*>/gi))if(!/\sname=["']dei:(?:EntityCommonStockSharesOutstanding|EntityPublicFloat)["']/i.test(tag))return;
  const statement=html.replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ').replace(/\s+/g,' ');
  if(/restatement of|restate (?:our|the) (?:consolidated )?financial statements|have been restated/i.test(statement.replace(/in the event of a restatement of our financial statements/gi,'')))return;
  const words=html.slice(0,500000).replace(/<[^>]*>/g,' ').replace(/&(?:#\d+|#x[\da-f]+|nbsp|middot|bull);/gi,' ').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  // A price/volume swap in Item 7 is accepted only when both reports
  // corroborate the exact reversal and the revenue amounts are unchanged.
  if(words.includes('were inadvertently transposed')){
   const scopeText=words.split('part ii item 7 management')[0];
   const body=words.replace(/annual report on form 10 k part ii item 8 financial statements and supplementary data|part ii item 8 of this form 10 k|set forth in item 8 of this annual report on form 10 k/g,'');
   if(/\bitem 8\b|(?:restate[d]?|recast|reclassif\w*) (?:the |our )?(?:consolidated )?financial statements/.test(body))return;
   if(html.length>500000||!words.includes('explanatory note')||!words.includes('part ii item 7 management')||
      !words.includes('solely for the purpose of correcting an inadvertent error in the presentation of certain numerical disclosures in the management s discussion and analysis')||
      !words.includes('year over year changes in average selling price asp and unit shipment figures')||
      !words.includes('except as described above this amendment does not amend update or change any other items or disclosures contained in the original filing')||
      /\b(?:item 8|financial statements have|material weakness|recast|restated|restate|reclassification|correction of revenue)\b/.test(scopeText)||
      !/^[\w.-]+\.html?$/.test(original.document))return;
   const originalURL='https://www.sec.gov/Archives/edgar/data/'+id+'/'+original.accession.replace(/-/g,'')+'/'+original.document;
   const old=await read(originalURL);
   if(!old||old.length>8e6)return;
   const extract=s=>[...s.replace(/&#(?:37|x25);/gi,'%').replace(/&#(?:36|x24);/gi,'(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ').replace(/\s+/g,' ').toLowerCase()
    .matchAll(/(net revenue of \$\d+(?:\.\d+)? (?:billion|million) in (\d{4}) increased by \d+%, compared to net revenue of \$\d+(?:\.\d+)? (?:billion|million) in \d{4}, primarily driven by a )(\d+)% increase in unit shipments of ([a-z ]{1,60}?) and a (\d+)% increase in average selling price of \4\b/g)];
   const prior=extract(old),amended=extract(html);
   if(prior.length!==1||amended.length!==2||amended[0][0]!==amended[1][0])return;
   const [,base,year,volume,product,price]=prior[0],after=amended[0];
   if(year!==original.end.slice(0,4)||base!==after[1]||product!==after[4]||price===volume||volume!==after[5]||price!==after[3])return;
   return {original:original.accession,accession:m.accession,url,scope:'Item 7: ASP and volume transposition'};
  }
  // Alternative Part III disclosure. Require the scope, certifications,
  // explicit financial exclusion and unchanged original, in the same note.
  const note=words.split('explanatory note ').at(-1);
  if(note!==words&&note.includes('filed for the sole purpose of ')){
   const body=note.split('except as described above no other changes have been made to the original form 10 k')[0];
   const purpose='filed for the sole purpose of amending part iii of the original form 10 k to include the information required by part iii items 10 11 12 13 and 14 of form 10 k';
   const cert='item 15 of part iv has been amended to include contemporaneously dated certifications';
   const exclusion='does not contain any financial statements or other financial information nor does it contain or amend any disclosure with respect to items 307 and 308';
   if(body.length>3200||body===note||!body.includes(purpose)||body.indexOf(cert)<=body.indexOf(purpose)||body.indexOf(exclusion)<=body.indexOf(cert))return;
   if(/\b(?:part (?:i|ii)|item (?!15 )\d+|restat\w*|correct\w*|revis\w*|recast\w*|adjust\w*|material weakness)\b/.test(body)||body.replace(exclusion,'').includes('financial statements'))return;
   return {original:original.accession,accession:m.accession,url,scope:'Part III + certifications'};
  }
  const scope=words.split('filed solely to ');
  if(scope.length!==2||!scope[0].includes('explanatory note'))return;
  const parts=scope[1].split(' this amendment does not otherwise change or update any of the disclosures set forth in the original form 10 k');
  if(parts.length!==2||!/^amend part iii items 10 11 12 13 and 14 of the original form 10 k to include the information required by such items (?:delete the reference on the cover of the original form 10 k to the incorporation by reference of portions of our proxy statement into part iii of the original form 10 k )?and file new certifications of our principal executive officer and principal financial officer as exhibits to this amendment under item 15 of part iv hereof pursuant to rule 12b 15 under the securities exchange act of 1934 as amended the exchange act$/.test(parts[0]))return;
  return {original:original.accession,accession:m.accession,url,scope:'Part III + certifications'};
 }catch{return;}
}
// Restrict extension facts to one issuer, USD and the same fiscal year.
// Only allow named dimensions when a statement explicitly splits revenue.
function annualLines(xml,r,start){
 const parsed=extensionContexts(xml,r);
 if(!parsed)return ()=>null;
 const {units,attr,root}=parsed,contexts=new Map(),amounts=new Map();
 for(const m of xml.matchAll(/<((?:[\w.-]+:)?context)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g)){
  const body=m[3],id=attr(m[2],'id');
  if(!id||/<(?:[\w.-]+:)?(?:scenario|typedMember|instant)\b/.test(body))continue;
  const entity=/<(?:[\w.-]+:)?identifier\b[^>]*>\s*(\d+)\s*</.exec(body)?.[1];
  if(!entity||cik(entity)!==cik(r.cik)||/<(?:[\w.-]+:)?startDate>\s*([\d-]+)/.exec(body)?.[1]!==start||
     /<(?:[\w.-]+:)?endDate>\s*([\d-]+)/.exec(body)?.[1]!==r.end)continue;
  const members=[...body.matchAll(/<[\w.-]+:explicitMember\b([^>]*)>\s*([\w.-]+:[\w.-]+)\s*</g)];
  if(!/<(?:[\w.-]+:)?segment\b/.test(body)&&!members.length)contexts.set(id,'');
  else if(members.length===1&&attr(members[0][1],'dimension')==='srt:ProductOrServiceAxis')contexts.set(id,'/'+members[0][2].split(':')[1]);
 }
 for(const m of xml.matchAll(/<([\w.-]+):([\w.-]+)\b([^>]*)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2\s*>/g)){
  const dim=contexts.get(attr(m[3],'contextRef'));
  if(dim===undefined||!units.has(attr(m[3],'unitRef'))||!attr(root,'xmlns:'+m[1]))continue;
  const key=m[2]+dim,n=Number(m[4])/1e6;
  amounts.set(key,amounts.has(key)&&amounts.get(key)!==n?null:n);
 }
 return key=>amounts.get(key)??null;
}
function needsOperating(row){
 const r=row?.report,f=row?.fields;
 return !!(r&&!r.comparative&&!r.amendments?.length&&valid(f.netIncome)&&f.netIncome.start&&!valid(f.ebit)&&!f.ebit?.candidates?.length);
}
function reconcileAnnualResult(facts,r,f,xml){
 if(!needsOperating({report:r,fields:f}))return;
 const start=f.netIncome.start;
 const get=tag=>{
  const x=selectField(facts,r,{tags:[tag],kind:'duration'});
  return valid(x)&&x.start===start?x.value:null;
 };
 const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
 const all=xs=>xs.every(Number.isFinite);
 const line=(value,tag,reconciliation)=>({state:'imported',value,original:value,tag,reconciliation,method:'calculated',unit:'USD',scale:'millones',source:r.url,start,end:r.end,accession:r.accession});
 const other=get('OtherNonoperatingIncomeExpense'),sga=get('SellingGeneralAndAdministrativeExpense'),restruct=get('RestructuringCharges');
 const ext=xml?annualLines(xml,r,start):()=>null;
 if([f.revenue,f.cost,f.pretax].every(x=>valid(x)&&x.start===start)&&all([other,sga])){
  if(f.grossProfit?.candidates?.length&&!valid(f.grossProfit))return;
  const gross=f.revenue.value-f.cost.value;
  if(valid(f.grossProfit)&&!same(gross,f.grossProfit.value))return;
  const rd=get('ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost');
  const layouts=[
   [[get('ResearchAndDevelopmentExpense'),restruct],other,'I+D y reestructuración'],
   [[rd,get('ResearchAndDevelopmentAssetAcquiredOtherThanThroughBusinessCombinationWrittenOff'),ext('AmortizationOfIntangibleAssetsNotAssociatedWithSingleFunction'),ext('RestructuringChargesAndAcquisitionRelatedCosts')],other,'I+D, investigación adquirida, amortización y reestructuración con adquisiciones'],
   [[rd,ext('ResearchAndDevelopmentInProcess1'),restruct],null,'I+D, deterioro de investigación en curso y reestructuración']
  ];
  const ii=get('InvestmentIncomeInterest'),ie=get('InterestExpenseNonoperating');
  if(all([ii,ie]))layouts[2][1]=other+ii-ie;
  const matches=[];
  for(const [expenses,nonop,description] of layouts){
   if(!all([...expenses,nonop])||expenses.some(n=>n<0)||sga<0||f.cost.value<0)continue;
   const op=Math.round((gross-sga-expenses.reduce((a,b)=>a+b,0))*1e6)/1e6;
   if(same(op+nonop,f.pretax.value))matches.push(line(op,'EBIT operativo calculado','Ventas menos costo de ventas, gastos comerciales y administrativos, '+description+'. Resultado operativo '+op+' más resultado no operativo neto '+nonop+' = '+f.pretax.value+' antes de impuestos. M USD.'));
  }
  if(matches.length===1)f.ebit=matches[0];
  return;
 }
 if(!xml)return;
 const total=get('Revenues'),costs=get('CostsAndExpenses'),pension=get('NetPeriodicDefinedBenefitsExpenseReversalOfExpenseExcludingServiceCostComponent');
 const split=ext('Revenues/SalesAndOtherOperatingRevenueMember')!==null;
 const sales=split?ext('Revenues/SalesAndOtherOperatingRevenueMember'):get('RevenueFromContractWithCustomerExcludingAssessedTax');
 const equity=split?ext('Revenues/IncomeFromEquityAffiliatesMember'):get('IncomeLossFromEquityMethodInvestments');
 const extra=split?ext('Revenues/OtherRevenueMember'):ext('NonoperatingIncome');
 const interest=get(split?'InterestExpense':'InterestExpenseDebt');
 const pre=split?get('IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest'):get('IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments');
 if(!all([total,costs,pension,sales,equity,extra,interest,pre])||sales<=0||costs<0||interest<0||
    !same(total,sales+equity+extra)||!same(total-costs,pre)||valid(f.revenue)&&!same(f.revenue.value,total)&&!same(f.revenue.value,sales)||
    valid(f.pretax)&&!same(f.pretax.value,pre)||f.pretax?.candidates?.length)return;
 const op=Math.round((sales-costs+interest+pension)*1e6)/1e6;
 f.revenue=line(sales,'Ventas operativas','Ventas '+sales+' + participadas '+equity+' + otros ingresos '+extra+' = '+total+' M USD.');
 f.ebit=line(op,'EBIT operativo calculado','Ventas operativas menos costos totales, excluidos intereses y componentes no operativos de pensiones. '+sales+' − '+costs+' + '+interest+' + '+pension+' = '+op+' M USD.');
 if(!valid(f.pretax))f.pretax=line(pre,'Resultado antes de impuestos','Ingresos totales menos costos y deducciones.');
}
function buildAnnual(sub,facts,evidence,instance){
 if(!/^\d{1,10}$/.test(cik(sub?.cik))||cik(sub.cik)!==cik(facts?.cik))throw Error('Identidad SEC inconsistente.');
 const sic=String(sub.sic??'');
 const out={schema:'scanner-annual-v1',company:{cik:cik(sub.cik),name:sub.name||facts.entityName||'',tickers:sub.tickers||[],sic},currency:'USD',scale:'millones',eligibility:'review',reason:'Clasificación pendiente.',years:[],metrics:{fcf:review('Metodología pendiente.'),roic:review('Conciliar deuda e inversiones.'),score:review('Pilares incompletos.')}};
 const sectorRestricted=!/^\d{4}$/.test(sic)||(+sic>=6000&&+sic<7000);
 const all=reports(sub).filter(x=>x.form==='10-K');
 // The SEC's recent submissions may contain only three annual reports. Use
 // comparative annual facts in the available original filings, never quarters.
 const originals=all.flatMap(r=>{try{return [chooseReport(sub,r.accession)];}catch{return [];}}),known=new Set(originals.map(r=>r.accession));
 for(const r of originals)if(evidence?.original===r.accession&&r.amendments.length===1&&r.amendments[0]===evidence.accession){
  r.reviewedAmendments=[evidence];
  r.amendments=[];
 }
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
   reconcileAnnualResult(facts,candidate,selected,instance?.accession===candidate.accession?instance.xml:null);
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
  reconcileSpending(fields);
  out.years.push({end,report,fields});
 }
 const latest=out.years[0]?.fields||{};
 // Avoid mixing a reconciled operating-sales base with historical totals
 // which may include affiliate income or other nonoperating gains.
 if(latest.revenue?.tag==='Ventas operativas'){
  for(const prior of out.years.slice(1)){
   const sale=prior.fields?.revenue;
   if(valid(sale)&&!['RevenueFromContractWithCustomerExcludingAssessedTax','Ventas operativas'].includes(sale.tag)){
    prior.fields.revenue=review('Pendiente separar ventas operativas de otros ingresos para comparar ejercicios.');
   }
  }
 }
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
// An issuer extension is accepted only as a consolidated USD balance with an exact current-assets tie.
function marketableGap(facts,row){
 const r=row?.report,f=row?.fields;
 if(!r||r.comparative||r.amendments?.length||valid(f.marketable)||f.marketable?.candidates?.length||cik(facts.cik)!==cik(r.cik))return null;
 const instant=tag=>selectField(facts,r,{tags:[tag],kind:'instant',nonnegative:true});
 const total=instant('AssetsCurrent'),parts=[f.cash,f.inventory,f.receivables,instant('PrepaidExpenseAndOtherAssetsCurrent')];
 if(!valid(total)||!parts.every(valid))return null;
 const gap=Math.round((total.value-parts.reduce((sum,x)=>sum+x.value,0))*1e6);
 return Number.isSafeInteger(gap)&&gap>0?gap:null;
}
function debtExtension(facts,row){
 const r=row?.report,f=row?.fields;
 if(!r||r.comparative||r.amendments?.length||cik(facts.cik)!==cik(r.cik)||[f.debtCP,f.debtLP].some(x=>valid(x)||x?.candidates?.length))return;
 const read=tag=>selectField(facts,r,{tags:[tag],kind:'instant',nonnegative:true});
 const [d,l,c,n,lease,pay,def,total]=['DebtCurrent','LongTermDebt','FinanceLeaseLiabilityCurrent','FinanceLeaseLiabilityNoncurrent','FinanceLeaseLiability','AccountsPayableCurrent','ContractWithCustomerLiabilityCurrent','LiabilitiesCurrent'].map(read);
 if(![d,l,c,n,lease,pay,def,total].every(valid)||Math.abs(c.value+n.value-lease.value)>1e-8)return;
 if(['LongTermDebtNoncurrent','LongTermDebtAndCapitalLeaseObligationsCurrent','LongTermDebtAndCapitalLeaseObligations'].map(read).some(x=>valid(x)||x.candidates?.length))return;
 return xml=>{
  const parsed=extensionContexts(xml,r);
  if(!parsed)return;
  const {contexts,units,attr,root}=parsed,lines=new Map();
  for(const m of xml.matchAll(/<([\w.-]+):(LongTermDebtAndFinanceLeasesCurrent|LongTermDebtAndFinanceLeasesNoncurrent|AccruedAndOtherCurrentLiabilities)\b([^>]*)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2\s*>/g)){
   if(!contexts.has(attr(m[3],'contextRef'))||!units.has(attr(m[3],'unitRef'))||!attr(root,'xmlns:'+m[1]))continue;
   if(Number(m[4])<0||(lines.has(m[2])&&lines.get(m[2])!==Number(m[4])/1e6))return;
   lines.set(m[2],Number(m[4])/1e6);
  }
  const cp=lines.get('LongTermDebtAndFinanceLeasesCurrent'),lp=lines.get('LongTermDebtAndFinanceLeasesNoncurrent'),other=lines.get('AccruedAndOtherCurrentLiabilities');
  if(lines.size!==3||Math.abs(cp-d.value-c.value)>1e-8||Math.abs(lp-l.value-n.value)>1e-8||Math.abs(total.value-pay.value-def.value-other-cp)>1e-8)return;
  const reconciliation='Los saldos de deuda y arrendamientos financieros cuadran por separado en ambos plazos y el pasivo corriente concilia.';
  f.debtCP={...d,reconciliation};
  f.debtLP={...l,reconciliation};
 };
}
function extensionContexts(xml,r){
 if(typeof xml!=='string'||xml.length>8e6||/<!DOCTYPE|<!ENTITY/i.test(xml))return null;
 const attr=(s,k)=>new RegExp('(?:^|\\s)'+k+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]').exec(s)?.[1];
 const contexts=new Set(),units=new Set();
 const root=/<(?:[\w.-]+:)?xbrl\b([^>]*)>/i.exec(xml)?.[1]||'';
 for(const m of xml.matchAll(/<((?:[\w.-]+:)?unit)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g)){
  const currency=/^\s*<(?:[\w.-]+:)?measure\b[^>]*>\s*([\w.-]+):USD\s*<\/(?:[\w.-]+:)?measure>\s*$/.exec(m[3]);
  if(currency&&/iso4217/i.test(attr(root,'xmlns:'+currency[1])||'')&&attr(m[2],'id'))units.add(attr(m[2],'id'));
 }
 for(const m of xml.matchAll(/<((?:[\w.-]+:)?context)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g)){
  const body=m[3],id=attr(m[2],'id');
  if(!id||/<(?:[\w.-]+:)?(?:scenario|segment|explicitMember|typedMember|startDate)\b/.test(body))continue;
  const entity=/<(?:[\w.-]+:)?identifier\b[^>]*>\s*(\d+)\s*</.exec(body)?.[1];
  const end=/<(?:[\w.-]+:)?instant\b[^>]*>\s*([\d-]+)\s*</.exec(body)?.[1];
  if(entity&&cik(entity)===cik(r.cik)&&end===r.end)contexts.add(id);
 }
 return {contexts,units,attr,root};
}
function extensionBalance(xml,r,gap){
 const parsed=gap&&extensionContexts(xml,r);
 if(!parsed)return null;
 const {contexts,units,attr,root}=parsed,values=new Map();
 for(const m of xml.matchAll(/<([\w.-]+):(MarketableSecuritiesAndEquitySecuritiesFVNI|MarketableSecurities|ShortTermMarketableSecurities|CurrentMarketableSecurities)\b([^>]*)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2\s*>/g)){
  if(!contexts.has(attr(m[3],'contextRef'))||!units.has(attr(m[3],'unitRef'))||!attr(root,'xmlns:'+m[1]))continue;
  values.set(Number(m[4]),m[1]+':'+m[2]);
 }
 if(values.size!==1||!values.has(gap))return null;
 return {state:'imported',value:gap/1e6,original:gap/1e6,tag:values.get(gap),unit:'USD',scale:'millones',start:null,end:r.end,source:r.url,accession:r.accession,reconciliation:'Etiqueta del informe XBRL. La suma de efectivo, valores negociables, clientes, inventarios y otros activos corrientes coincide con el activo corriente.'};
}
module.exports={needsOperating,debtExtension,reviewAmendment,FIELDS,buildAnnual,marketableGap,extensionBalance};
).replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ').replace(/\s+/g,' ').toLowerCase()
    .matchAll(/(net revenue of \$\d+(?:\.\d+)? (?:billion|million) in (\d{4}) increased by \d+%, compared to net revenue of \$\d+(?:\.\d+)? (?:billion|million) in \d{4}, primarily driven by a )(\d+)% increase in unit shipments of ([a-z ]{1,60}?) and a (\d+)% increase in average selling price of \4\b/g)];
   const prior=extract(old),amended=extract(html);
   if(prior.length!==1||amended.length!==2||amended[0][0]!==amended[1][0])return;
   const [,base,year,volume,product,price]=prior[0],after=amended[0];
   if(year!==original.end.slice(0,4)||base!==after[1]||product!==after[4]||price===volume||volume!==after[5]||price!==after[3])return;
   return {original:original.accession,accession:m.accession,url,scope:'Item 7: ASP and volume transposition'};
  }
  // Alternative Part III disclosure. Require the scope, certifications,
  // explicit financial exclusion and unchanged original, in the same note.
  const note=words.split('explanatory note ').at(-1);
  if(note!==words&&note.includes('filed for the sole purpose of ')){
   const body=note.split('except as described above no other changes have been made to the original form 10 k')[0];
   const purpose='filed for the sole purpose of amending part iii of the original form 10 k to include the information required by part iii items 10 11 12 13 and 14 of form 10 k';
   const cert='item 15 of part iv has been amended to include contemporaneously dated certifications';
   const exclusion='does not contain any financial statements or other financial information nor does it contain or amend any disclosure with respect to items 307 and 308';
   if(body.length>3200||body===note||!body.includes(purpose)||body.indexOf(cert)<=body.indexOf(purpose)||body.indexOf(exclusion)<=body.indexOf(cert))return;
   if(/\b(?:part (?:i|ii)|item (?!15 )\d+|restat\w*|correct\w*|revis\w*|recast\w*|adjust\w*|material weakness)\b/.test(body)||body.replace(exclusion,'').includes('financial statements'))return;
   return {original:original.accession,accession:m.accession,url,scope:'Part III + certifications'};
  }
  const scope=words.split('filed solely to ');
  if(scope.length!==2||!scope[0].includes('explanatory note'))return;
  const parts=scope[1].split(' this amendment does not otherwise change or update any of the disclosures set forth in the original form 10 k');
  if(parts.length!==2||!/^amend part iii items 10 11 12 13 and 14 of the original form 10 k to include the information required by such items (?:delete the reference on the cover of the original form 10 k to the incorporation by reference of portions of our proxy statement into part iii of the original form 10 k )?and file new certifications of our principal executive officer and principal financial officer as exhibits to this amendment under item 15 of part iv hereof pursuant to rule 12b 15 under the securities exchange act of 1934 as amended the exchange act$/.test(parts[0]))return;
  return {original:original.accession,accession:m.accession,url,scope:'Part III + certifications'};
 }catch{return;}
}
// Restrict extension facts to one issuer, USD and the same fiscal year.
// Only allow named dimensions when a statement explicitly splits revenue.
function annualLines(xml,r,start){
 const parsed=extensionContexts(xml,r);
 if(!parsed)return ()=>null;
 const {units,attr,root}=parsed,contexts=new Map(),amounts=new Map();
 for(const m of xml.matchAll(/<((?:[\w.-]+:)?context)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g)){
  const body=m[3],id=attr(m[2],'id');
  if(!id||/<(?:[\w.-]+:)?(?:scenario|typedMember|instant)\b/.test(body))continue;
  const entity=/<(?:[\w.-]+:)?identifier\b[^>]*>\s*(\d+)\s*</.exec(body)?.[1];
  if(!entity||cik(entity)!==cik(r.cik)||/<(?:[\w.-]+:)?startDate>\s*([\d-]+)/.exec(body)?.[1]!==start||
     /<(?:[\w.-]+:)?endDate>\s*([\d-]+)/.exec(body)?.[1]!==r.end)continue;
  const members=[...body.matchAll(/<[\w.-]+:explicitMember\b([^>]*)>\s*([\w.-]+:[\w.-]+)\s*</g)];
  if(!/<(?:[\w.-]+:)?segment\b/.test(body)&&!members.length)contexts.set(id,'');
  else if(members.length===1&&attr(members[0][1],'dimension')==='srt:ProductOrServiceAxis')contexts.set(id,'/'+members[0][2].split(':')[1]);
 }
 for(const m of xml.matchAll(/<([\w.-]+):([\w.-]+)\b([^>]*)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2\s*>/g)){
  const dim=contexts.get(attr(m[3],'contextRef'));
  if(dim===undefined||!units.has(attr(m[3],'unitRef'))||!attr(root,'xmlns:'+m[1]))continue;
  const key=m[2]+dim,n=Number(m[4])/1e6;
  amounts.set(key,amounts.has(key)&&amounts.get(key)!==n?null:n);
 }
 return key=>amounts.get(key)??null;
}
function needsOperating(row){
 const r=row?.report,f=row?.fields;
 return !!(r&&!r.comparative&&!r.amendments?.length&&valid(f.netIncome)&&f.netIncome.start&&!valid(f.ebit)&&!f.ebit?.candidates?.length);
}
function reconcileAnnualResult(facts,r,f,xml){
 if(!needsOperating({report:r,fields:f}))return;
 const start=f.netIncome.start;
 const get=tag=>{
  const x=selectField(facts,r,{tags:[tag],kind:'duration'});
  return valid(x)&&x.start===start?x.value:null;
 };
 const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
 const all=xs=>xs.every(Number.isFinite);
 const line=(value,tag,reconciliation)=>({state:'imported',value,original:value,tag,reconciliation,method:'calculated',unit:'USD',scale:'millones',source:r.url,start,end:r.end,accession:r.accession});
 const other=get('OtherNonoperatingIncomeExpense'),sga=get('SellingGeneralAndAdministrativeExpense'),restruct=get('RestructuringCharges');
 const ext=xml?annualLines(xml,r,start):()=>null;
 if([f.revenue,f.cost,f.pretax].every(x=>valid(x)&&x.start===start)&&all([other,sga])){
  if(f.grossProfit?.candidates?.length&&!valid(f.grossProfit))return;
  const gross=f.revenue.value-f.cost.value;
  if(valid(f.grossProfit)&&!same(gross,f.grossProfit.value))return;
  const rd=get('ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost');
  const layouts=[
   [[get('ResearchAndDevelopmentExpense'),restruct],other,'I+D y reestructuración'],
   [[rd,get('ResearchAndDevelopmentAssetAcquiredOtherThanThroughBusinessCombinationWrittenOff'),ext('AmortizationOfIntangibleAssetsNotAssociatedWithSingleFunction'),ext('RestructuringChargesAndAcquisitionRelatedCosts')],other,'I+D, investigación adquirida, amortización y reestructuración con adquisiciones'],
   [[rd,ext('ResearchAndDevelopmentInProcess1'),restruct],null,'I+D, deterioro de investigación en curso y reestructuración']
  ];
  const ii=get('InvestmentIncomeInterest'),ie=get('InterestExpenseNonoperating');
  if(all([ii,ie]))layouts[2][1]=other+ii-ie;
  const matches=[];
  for(const [expenses,nonop,description] of layouts){
   if(!all([...expenses,nonop])||expenses.some(n=>n<0)||sga<0||f.cost.value<0)continue;
   const op=Math.round((gross-sga-expenses.reduce((a,b)=>a+b,0))*1e6)/1e6;
   if(same(op+nonop,f.pretax.value))matches.push(line(op,'EBIT operativo calculado','Ventas menos costo de ventas, gastos comerciales y administrativos, '+description+'. Resultado operativo '+op+' más resultado no operativo neto '+nonop+' = '+f.pretax.value+' antes de impuestos. M USD.'));
  }
  if(matches.length===1)f.ebit=matches[0];
  return;
 }
 if(!xml)return;
 const total=get('Revenues'),costs=get('CostsAndExpenses'),pension=get('NetPeriodicDefinedBenefitsExpenseReversalOfExpenseExcludingServiceCostComponent');
 const split=ext('Revenues/SalesAndOtherOperatingRevenueMember')!==null;
 const sales=split?ext('Revenues/SalesAndOtherOperatingRevenueMember'):get('RevenueFromContractWithCustomerExcludingAssessedTax');
 const equity=split?ext('Revenues/IncomeFromEquityAffiliatesMember'):get('IncomeLossFromEquityMethodInvestments');
 const extra=split?ext('Revenues/OtherRevenueMember'):ext('NonoperatingIncome');
 const interest=get(split?'InterestExpense':'InterestExpenseDebt');
 const pre=split?get('IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest'):get('IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments');
 if(!all([total,costs,pension,sales,equity,extra,interest,pre])||sales<=0||costs<0||interest<0||
    !same(total,sales+equity+extra)||!same(total-costs,pre)||valid(f.revenue)&&!same(f.revenue.value,total)&&!same(f.revenue.value,sales)||
    valid(f.pretax)&&!same(f.pretax.value,pre)||f.pretax?.candidates?.length)return;
 const op=Math.round((sales-costs+interest+pension)*1e6)/1e6;
 f.revenue=line(sales,'Ventas operativas','Ventas '+sales+' + participadas '+equity+' + otros ingresos '+extra+' = '+total+' M USD.');
 f.ebit=line(op,'EBIT operativo calculado','Ventas operativas menos costos totales, excluidos intereses y componentes no operativos de pensiones. '+sales+' − '+costs+' + '+interest+' + '+pension+' = '+op+' M USD.');
 if(!valid(f.pretax))f.pretax=line(pre,'Resultado antes de impuestos','Ingresos totales menos costos y deducciones.');
}
function buildAnnual(sub,facts,evidence,instance){
 if(!/^\d{1,10}$/.test(cik(sub?.cik))||cik(sub.cik)!==cik(facts?.cik))throw Error('Identidad SEC inconsistente.');
 const sic=String(sub.sic??'');
 const out={schema:'scanner-annual-v1',company:{cik:cik(sub.cik),name:sub.name||facts.entityName||'',tickers:sub.tickers||[],sic},currency:'USD',scale:'millones',eligibility:'review',reason:'Clasificación pendiente.',years:[],metrics:{fcf:review('Metodología pendiente.'),roic:review('Conciliar deuda e inversiones.'),score:review('Pilares incompletos.')}};
 const sectorRestricted=!/^\d{4}$/.test(sic)||(+sic>=6000&&+sic<7000);
 const all=reports(sub).filter(x=>x.form==='10-K');
 // The SEC's recent submissions may contain only three annual reports. Use
 // comparative annual facts in the available original filings, never quarters.
 const originals=all.flatMap(r=>{try{return [chooseReport(sub,r.accession)];}catch{return [];}}),known=new Set(originals.map(r=>r.accession));
 for(const r of originals)if(evidence?.original===r.accession&&r.amendments.length===1&&r.amendments[0]===evidence.accession){
  r.reviewedAmendments=[evidence];
  r.amendments=[];
 }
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
   reconcileAnnualResult(facts,candidate,selected,instance?.accession===candidate.accession?instance.xml:null);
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
  reconcileSpending(fields);
  out.years.push({end,report,fields});
 }
 const latest=out.years[0]?.fields||{};
 // Avoid mixing a reconciled operating-sales base with historical totals
 // which may include affiliate income or other nonoperating gains.
 if(latest.revenue?.tag==='Ventas operativas'){
  for(const prior of out.years.slice(1)){
   const sale=prior.fields?.revenue;
   if(valid(sale)&&!['RevenueFromContractWithCustomerExcludingAssessedTax','Ventas operativas'].includes(sale.tag)){
    prior.fields.revenue=review('Pendiente separar ventas operativas de otros ingresos para comparar ejercicios.');
   }
  }
 }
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
// An issuer extension is accepted only as a consolidated USD balance with an exact current-assets tie.
function marketableGap(facts,row){
 const r=row?.report,f=row?.fields;
 if(!r||r.comparative||r.amendments?.length||valid(f.marketable)||f.marketable?.candidates?.length||cik(facts.cik)!==cik(r.cik))return null;
 const instant=tag=>selectField(facts,r,{tags:[tag],kind:'instant',nonnegative:true});
 const total=instant('AssetsCurrent'),parts=[f.cash,f.inventory,f.receivables,instant('PrepaidExpenseAndOtherAssetsCurrent')];
 if(!valid(total)||!parts.every(valid))return null;
 const gap=Math.round((total.value-parts.reduce((sum,x)=>sum+x.value,0))*1e6);
 return Number.isSafeInteger(gap)&&gap>0?gap:null;
}
function debtExtension(facts,row){
 const r=row?.report,f=row?.fields;
 if(!r||r.comparative||r.amendments?.length||cik(facts.cik)!==cik(r.cik)||[f.debtCP,f.debtLP].some(x=>valid(x)||x?.candidates?.length))return;
 const read=tag=>selectField(facts,r,{tags:[tag],kind:'instant',nonnegative:true});
 const [d,l,c,n,lease,pay,def,total]=['DebtCurrent','LongTermDebt','FinanceLeaseLiabilityCurrent','FinanceLeaseLiabilityNoncurrent','FinanceLeaseLiability','AccountsPayableCurrent','ContractWithCustomerLiabilityCurrent','LiabilitiesCurrent'].map(read);
 if(![d,l,c,n,lease,pay,def,total].every(valid)||Math.abs(c.value+n.value-lease.value)>1e-8)return;
 if(['LongTermDebtNoncurrent','LongTermDebtAndCapitalLeaseObligationsCurrent','LongTermDebtAndCapitalLeaseObligations'].map(read).some(x=>valid(x)||x.candidates?.length))return;
 return xml=>{
  const parsed=extensionContexts(xml,r);
  if(!parsed)return;
  const {contexts,units,attr,root}=parsed,lines=new Map();
  for(const m of xml.matchAll(/<([\w.-]+):(LongTermDebtAndFinanceLeasesCurrent|LongTermDebtAndFinanceLeasesNoncurrent|AccruedAndOtherCurrentLiabilities)\b([^>]*)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2\s*>/g)){
   if(!contexts.has(attr(m[3],'contextRef'))||!units.has(attr(m[3],'unitRef'))||!attr(root,'xmlns:'+m[1]))continue;
   if(Number(m[4])<0||(lines.has(m[2])&&lines.get(m[2])!==Number(m[4])/1e6))return;
   lines.set(m[2],Number(m[4])/1e6);
  }
  const cp=lines.get('LongTermDebtAndFinanceLeasesCurrent'),lp=lines.get('LongTermDebtAndFinanceLeasesNoncurrent'),other=lines.get('AccruedAndOtherCurrentLiabilities');
  if(lines.size!==3||Math.abs(cp-d.value-c.value)>1e-8||Math.abs(lp-l.value-n.value)>1e-8||Math.abs(total.value-pay.value-def.value-other-cp)>1e-8)return;
  const reconciliation='Los saldos de deuda y arrendamientos financieros cuadran por separado en ambos plazos y el pasivo corriente concilia.';
  f.debtCP={...d,reconciliation};
  f.debtLP={...l,reconciliation};
 };
}
function extensionContexts(xml,r){
 if(typeof xml!=='string'||xml.length>8e6||/<!DOCTYPE|<!ENTITY/i.test(xml))return null;
 const attr=(s,k)=>new RegExp('(?:^|\\s)'+k+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]').exec(s)?.[1];
 const contexts=new Set(),units=new Set();
 const root=/<(?:[\w.-]+:)?xbrl\b([^>]*)>/i.exec(xml)?.[1]||'';
 for(const m of xml.matchAll(/<((?:[\w.-]+:)?unit)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g)){
  const currency=/^\s*<(?:[\w.-]+:)?measure\b[^>]*>\s*([\w.-]+):USD\s*<\/(?:[\w.-]+:)?measure>\s*$/.exec(m[3]);
  if(currency&&/iso4217/i.test(attr(root,'xmlns:'+currency[1])||'')&&attr(m[2],'id'))units.add(attr(m[2],'id'));
 }
 for(const m of xml.matchAll(/<((?:[\w.-]+:)?context)\b([^>]*)>([\s\S]*?)<\/\1\s*>/g)){
  const body=m[3],id=attr(m[2],'id');
  if(!id||/<(?:[\w.-]+:)?(?:scenario|segment|explicitMember|typedMember|startDate)\b/.test(body))continue;
  const entity=/<(?:[\w.-]+:)?identifier\b[^>]*>\s*(\d+)\s*</.exec(body)?.[1];
  const end=/<(?:[\w.-]+:)?instant\b[^>]*>\s*([\d-]+)\s*</.exec(body)?.[1];
  if(entity&&cik(entity)===cik(r.cik)&&end===r.end)contexts.add(id);
 }
 return {contexts,units,attr,root};
}
function extensionBalance(xml,r,gap){
 const parsed=gap&&extensionContexts(xml,r);
 if(!parsed)return null;
 const {contexts,units,attr,root}=parsed,values=new Map();
 for(const m of xml.matchAll(/<([\w.-]+):(MarketableSecuritiesAndEquitySecuritiesFVNI|MarketableSecurities|ShortTermMarketableSecurities|CurrentMarketableSecurities)\b([^>]*)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2\s*>/g)){
  if(!contexts.has(attr(m[3],'contextRef'))||!units.has(attr(m[3],'unitRef'))||!attr(root,'xmlns:'+m[1]))continue;
  values.set(Number(m[4]),m[1]+':'+m[2]);
 }
 if(values.size!==1||!values.has(gap))return null;
 return {state:'imported',value:gap/1e6,original:gap/1e6,tag:values.get(gap),unit:'USD',scale:'millones',start:null,end:r.end,source:r.url,accession:r.accession,reconciliation:'Etiqueta del informe XBRL. La suma de efectivo, valores negociables, clientes, inventarios y otros activos corrientes coincide con el activo corriente.'};
}
module.exports={needsOperating,debtExtension,reviewAmendment,FIELDS,buildAnnual,marketableGap,extensionBalance};
