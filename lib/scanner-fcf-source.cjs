'use strict';
// Conservative statement-location evidence for annual inline XBRL, no partial or dimensional facts.
const {selectField,selectDeferredRevenue}=require('./sec-facts.cjs');
const attr=(s,k)=>new RegExp('(?:^|\\s)'+k+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]','i').exec(s)?.[1];
const plain=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim();
const tags={da:['DepreciationDepletionAndAmortization','DepreciationAndAmortization'],cfo:['NetCashProvidedByUsedInOperatingActivities'],cfi:['NetCashProvidedByUsedInInvestingActivities'],capexTotal:['PaymentsToAcquireProductiveAssets'],ppe:['PaymentsToAcquirePropertyPlantAndEquipment'],intangibles:['PaymentsToAcquireIntangibleAssets'],ebit:['OperatingIncomeLoss'],net:['NetIncomeLoss','ProfitLoss'],interestNet:['InterestIncomeExpenseNonoperatingNet'],income:['InterestIncomeNonoperating','InvestmentIncomeInterest','InterestIncomeOperating'],expense:['InterestExpense','InterestExpenseNonoperating','InterestExpenseNonOperating'],other:['InterestAndOtherIncomeNet']};
function verifyStatements(html,report,facts){
 if(typeof html!=='string'||html.length>8e6||!report||report.amendments?.length)return {};
 const contexts=new Map(),units=new Set();
 for(const m of html.matchAll(/<xbrli:context\b([^>]*)>([\s\S]*?)<\/xbrli:context\s*>/gi)){
  if(/<(?:xbrli:)?(?:segment|scenario)\b|<xbrldi:/i.test(m[2]))continue;
  const get=k=>new RegExp('<xbrli:'+k+'\\b[^>]*>\\s*([^<]+)\\s*<','i').exec(m[2])?.[1]?.trim();
  const id=attr(m[1],'id'),entity=get('identifier'),start=get('startDate'),end=get('endDate');
  if(id&&entity&&String(entity).replace(/^0+/,'')===String(report.cik).replace(/^0+/,'')&&end===report.end&&start)contexts.set(id,start);
 }
 for(const m of html.matchAll(/<xbrli:unit\b([^>]*)>([\s\S]*?)<\/xbrli:unit\s*>/gi))if(/^\s*<xbrli:measure\b[^>]*>\s*iso4217:USD\s*<\/xbrli:measure>\s*$/i.test(m[2]))units.add(attr(m[1],'id'));
 const values=table=>{
  const out=[];
  for(const row of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)){
   const label=plain(row[1].split(/<ix:nonfraction\b/i)[0]);
   for(const m of row[1].matchAll(/<ix:nonfraction\b([^>]*)>([\s\S]*?)<\/ix:nonfraction\s*>/gi)){
    const name=attr(m[1],'name'),start=contexts.get(attr(m[1],'contextref')),unit=attr(m[1],'unitref');
    if(!name||!/^[\w.-]+:[\w.-]+$/.test(name)||(!name.startsWith('us-gaap:')&&!(String(report.cik).replace(/^0+/,'')==='909832'&&/^interest income and other,? net$/i.test(label))&&!(String(report.cik).replace(/^0+/,'')==='1326801'&&/^interest and other income(?: \(expense\))?,? net$/i.test(label)))||!start||!units.has(unit)||attr(m[1],'xsi:nil')==='true')continue;
    let raw=plain(m[2]).replace(/[,\s]/g,'');if(!/^\d+(?:\.\d+)?$/.test(raw))continue;
    let scale=Number(attr(m[1],'scale')||0);if(!Number.isInteger(scale)||Math.abs(scale)>12)continue;
    const value=Number(raw)*10**scale*(attr(m[1],'sign')==='-'?-1:1)/1e6;
    if(Number.isFinite(value))out.push({tag:name.startsWith('us-gaap:')?name.slice(8):name,start,value,label});
   }
  }
  return out;
 };
 const select=names=>selectField(facts,report,{tags:names,kind:'duration'});
 const match=(list,data)=>data?.state==='imported'&&list.some(x=>x.tag===data.tag&&x.start===data.start&&Math.abs(x.value-data.value)<1e-8);
 const da=select(tags.da),cfo=select(tags.cfo),cfi=select(tags.cfi),capexTotal=select(tags.capexTotal),ppe=select(tags.ppe),intangibles=select(tags.intangibles),ebit=select(tags.ebit),net=select([tags.net[0]]),consolidatedNet=select([tags.net[1]]),interest=select(tags.interestNet),income=select(tags.income),expense=select(tags.expense);
 const results={},interestCandidates=[],costcoTotals=[],metaTotals=[];
 // Location is proved by co-occurrence of independently selected subtotals in the same statement table.
 for(const t of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)){
  if(!/NetCashProvidedByUsedInOperatingActivities|NetCashProvidedByUsedInInvestingActivities|InterestIncome|InvestmentIncomeInterest|InterestExpense|InterestAndOther|OtherNonoperatingIncomeExpense|interest and other income/i.test(t[0]))continue;
  const list=values(t[0]),cfoIndex=list.findIndex(x=>x.tag===cfo.tag&&x.start===cfo.start&&Math.abs(x.value-cfo.value)<1e-8);
  if(cfoIndex>=0&&match(list.slice(0,cfoIndex),da)&&da.value>=0&&da.start===cfo.start&&/operating activities/i.test(plain(t[0])))results.da={...da,statement:'cash-flow-operating'};
  // Accept a reported gross CAPEX line in the investing section. If only PPE is itemized,
  // prove the section and ensure no separately reported capital-asset purchase is omitted.
  const cfiIndex=list.findIndex(x=>x.tag===cfi.tag&&x.start===cfi.start&&Math.abs(x.value-cfi.value)<1e-8);
  if(cfoIndex>=0&&cfiIndex>cfoIndex&&/investing activities/i.test(plain(t[0]))){
   const investing=list.slice(cfoIndex+1,cfiIndex);
   if(match(investing,capexTotal)&&capexTotal.value>=0)results.capexTotal={...capexTotal,statement:'cash-flow-investing'};
   else if(capexTotal.state!=='imported'&&intangibles.state!=='imported'&&match(investing,ppe)&&ppe.value>=0&&ppe.start===cfi.start){
    const purchases=investing.filter(x=>/payments to acquire|payment[s]? for acquisition|purchases? of|additions to|capital expenditures|capitalized (?:software|content)/i.test(x.label)&&/property|equipment|intangible|capitalized|productive assets|capital expenditures|software/i.test(x.label));
    const otherTagged=investing.some(x=>x.tag!==ppe.tag&&/PaymentsTo(?:Acquire(?:Productive|Intangible|OtherProductive)Assets|DevelopSoftware)/i.test(x.tag));
    if(purchases.length>0&&purchases.every(x=>x.tag===ppe.tag)&&!otherTagged)results.capexTotal={...ppe,statement:'cash-flow-investing',reconciliation:'CAPEX reportado en compras de propiedad y equipo del flujo de inversión; no se identificó otra compra de activos productivos separada en esa sección.'};
   }
  }
  // These two net-income concepts may legitimately differ by noncontrolling interests.
  // They are statement-location markers only, never substituted into the methodology.
  const pnl=match(list,ebit)&&(match(list,net)||match(list,consolidatedNet));
  const explicitNote=match(list,income)&&match(list,expense)&&/interest (?:and other|income and expense)/i.test(plain(t[0]));
  if((pnl||explicitNote)&&match(list,income)&&match(list,expense)&&income.start===expense.start&&income.value>=0&&expense.value>=0)interestCandidates.push({...income,value:income.value-expense.value,original:income.value-expense.value,tag:income.tag+' − '+expense.tag,statement:'income-statement',reconciliation:'Ingresos menos gastos de intereses reportados; se excluyen otros ingresos.'});
  if(pnl&&String(report.cik).replace(/^0+/,'')==='909832'&&match(list,expense)&&expense.value>=0){
   const lines=list.filter(x=>/^interest income and other,? net$/i.test(x.label)&&x.start===expense.start);
   if(lines.length===1)costcoTotals.push(lines[0].value);
  }
  if(pnl&&String(report.cik).replace(/^0+/,'')==='1326801'){
   const lines=list.filter(x=>/^interest and other income(?: \(expense\))?,? net$/i.test(x.label)&&x.start===ebit.start);
   if(lines.length===1)metaTotals.push(lines[0].value);
  }
  if(pnl&&match(list,interest))interestCandidates.push({...interest,statement:'income-statement'});
 }
 // Costco's P&L reports interest expense separately and aggregates income
 // with FX and other items. Use only the annual breakdown that ties to that P&L total.
 if(costcoTotals.length&&costcoTotals.every(x=>x===costcoTotals[0])){
  const breakdown=costcoInterestBreakdown(html,report,costcoTotals[0]);
  if(breakdown!==null)interestCandidates.push({...expense,value:breakdown-expense.value,original:breakdown-expense.value,tag:'10-K: Interest income − '+expense.tag,statement:'income-statement',reconciliation:'Desglose de ingresos de intereses conciliado con Interest income and other, net del P&L; menos gasto de intereses reportado. Excluye moneda extranjera y otros ingresos.'});
 }
 if(metaTotals.length&&metaTotals.every(x=>x===metaTotals[0])){
  const breakdown=costcoInterestBreakdown(html,report,metaTotals[0],true);
  if(breakdown!==null)interestCandidates.push({...ebit,value:breakdown,original:breakdown,tag:'10-K: Interest income, net',statement:'income-statement',reconciliation:'Ingresos netos de intereses en la nota anual, conciliados con el subtotal del P&L; se excluyen diferencias de cambio y otros ingresos.'});
 }
 if(interestCandidates.length&&interestCandidates.every(x=>x.value===interestCandidates[0].value&&x.start===interestCandidates[0].start))results.interestNet=interestCandidates[0];
 if(results.capexTotal)Object.assign(results,verifyReportedSplit(html,report,results.capexTotal));
 return results;
}

// Exact issuer-specific annual table, numeric total tied to the tagged P&L.
function costcoInterestBreakdown(html,report,total,meta=false){
 const year=report.end.slice(0,4),found=[];
 const clean=s=>plain(s).replace(/&(?:#xA0|#160);/gi,' ').replace(/&(?:mdash|ndash|#8212|#8211);/gi,'—').replace(/\s+/g,' ').trim();
 const number=s=>{const n=s.replace(/[$,\s]/g,'');if(/^[—–-]$/.test(n))return 0;if(/^\(\d+(?:\.\d+)?\)$/.test(n))return -Number(n.slice(1,-1));return /^-?\d+(?:\.\d+)?$/.test(n)?Number(n):null;};
 for(const t of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)){
  const body=clean(t[0]);if(meta?!/interest and other income(?: \(expense\))?,? net/i.test(body)||!/foreign currency exchange (?:gains|losses)/i.test(body):!/interest income and other,? net/i.test(body)||!/foreign.currency transaction (?:gains|losses)/i.test(body))continue;
  const rows=[...t[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map(r=>[...r[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map(x=>clean(x[1])).filter(x=>x&&x!==String.fromCharCode(36)));
  const headers=rows.map(r=>r.filter(x=>/^20\d{2}$/.test(x))).filter(r=>r.length===3&&new Set(r).size===3&&r.includes(year));
  if(headers.length!==1)continue;
  const idx=headers[0].indexOf(year);
  const get=re=>{const r=rows.filter(x=>re.test(x[0]||''));if(r.length!==1)return null;const nums=r[0].slice(1).map(number);return nums.length===3&&nums.every(Number.isFinite)?nums[idx]:null;};
  const income=get(meta?/^interest income,? net$/i:/^interest income$/i),fx=get(meta?/^foreign currency exchange (?:gains|losses)(?:\s*\(losses\)|\s*\(gains\))?,? net$/i:/^foreign.currency transaction (?:gains|losses)(?:\s*\(losses\)|\s*\(gains\))?,? net$/i),other=get(meta?/^other income(?: \(expense\))?,? net$/i:/^other,? net$/i),sum=get(meta?/^interest and other income(?: \(expense\))?,? net$/i:/^interest income and other,? net$/i);
  if([income,fx,other,sum].every(Number.isFinite)&&(meta||income>=0)&&Math.abs(income+fx+other-sum)<1e-8&&sum===total)found.push(income);
 }
 return found.length&&found.every(x=>x===found[0])?found[0]:null;
}

// Only explicit consolidated annual tables that reconcile to verified cash CAPEX.
// Unreconciled explicit splits are kept pending, never silently replaced by a proxy.
function verifyReportedSplit(html,report,total){
 if(!total||total.state!=='imported'||total.statement!=='cash-flow-investing'||!Number.isFinite(total.value)||!report?.end||report.amendments?.length||typeof html!=='string'||html.length>8e6)return {};
 const year=report.end.slice(0,4),candidates=[];
 const clean=s=>plain(s).replace(/&(?:#xA0|#160);/gi,' ').replace(/&(?:mdash|ndash|#8212|#8211|#x201[34]);/gi,'—').replace(/\s+/g,' ').trim();
 const number=s=>{const n=s.replace(/[$,\s]/g,'');return /^[—–-]$/.test(n)?0:/^\d+(?:\.\d+)?$/.test(n)?Number(n):null;};
 for(const t of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)){
  const body=clean(t[0]);if(!/\b(?:sustaining|maintenance)\b/i.test(body)||!/\b(?:growth|expansion)\b/i.test(body)||!/years?\s+ended/i.test(body)||/\b(?:forecast|budgeted|expected|estimated|quarter(?:ly)?)\b/i.test(body))continue;
  const rows=[...t[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map(r=>[...r[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi)].map(x=>clean(x[1])).filter(x=>x&&x!==String.fromCharCode(36)));
  const headers=rows.map(r=>r.filter(x=>/^(?:19|20)\d{2}$/.test(x))).filter(r=>r.length>=2&&r.length<=5&&new Set(r).size===r.length&&r.includes(year));
  if(headers.length!==1)continue;
  const years=headers[0],idx=years.indexOf(year);
  const find=re=>rows.filter(r=>re.test(r[0]||''));
  const maint=find(/^(?:sustaining|maintenance)(?: capital(?: expenditures?| spending| investments?)?| capex)?$/i);
  const growth=find(/^(?:growth|expansion)(?: capital(?: expenditures?| spending| investments?)?| capex)?$/i);
  const totals=find(/^(?:total )?capital expenditures?(?: and acquisitions)?$/i);
  if(maint.length!==1||growth.length!==1||totals.length!==1)continue;
  const units=[...body.matchAll(/\bin\s+(thousands|millions)\b/gi)].map(x=>x[1].toLowerCase());
  if(!units.length){const prev=clean(html.slice(Math.max(0,t.index-1600),t.index));const match=[...prev.matchAll(/\bin\s+(thousands|millions)\b/gi)].pop();if(match)units.push(match[1].toLowerCase());}
  if(!units.length||new Set(units).size!==1)continue;
  const factor=units[0]==='thousands'?0.001:1;
  const read=r=>{const v=r.slice(1).map(number);return v.length===years.length&&v.every(x=>x!==null)?v[idx]*factor:null;};
  const m=read(maint[0]),g=read(growth[0]),sum=read(totals[0]);if([m,g,sum].some(x=>x===null||!Number.isFinite(x)))continue;
  candidates.push({m,g,sum,acquisitions:/and acquisitions/i.test(totals[0][0])});
 }
 if(!candidates.length)return {};
 const c=candidates[0],eq=(a,b)=>Math.abs(a-b)<1e-6;
 if(candidates.some(x=>!eq(x.m,c.m)||!eq(x.g,c.g)||!eq(x.sum,c.sum))||!eq(c.m+c.g,total.value)||(!c.acquisitions&&!eq(c.sum,total.value))||c.sum+1e-6<c.m+c.g)return {capexSplitReview:{state:'review',start:total.start,reason:'Desglose reportado sin conciliación con el CAPEX del flujo de inversión.',source:total.source}};
 const field=(value,tag)=>({...total,value,original:value,tag,statement:'reported-capex-split',reconciliation:'Desglose anual reportado; mantenimiento y crecimiento concilian con el CAPEX del flujo de inversión.'});
 return {capexMaintenance:field(c.m,'10-K: capital de mantenimiento'),capexGrowth:field(c.g,'10-K: capital de expansión')};
}
// Amazon's balance combines customers with vendors/other receivables and investment payables.
// Parse only the two explicit comparative note disclosures, require SEC balance facts of the same filing.
// No narrative value is reused for another issuer, year or amended report.
function verifyCommercialWC(html,report,facts){
 if(typeof html!=='string'||html.length>8e6||!report||report.amendments?.length||report.form!=='10-K'||String(report.cik).replace(/^0+/,'')!=='1018724'||String(facts?.cik).replace(/^0+/,'')!=='1018724')return [];
 const t=plain(html).replace(/&(?:#160|#xA0|nbsp);/gi,' ').replace(/&(?:ldquo|rdquo|#8220|#8221|#x201c|#x201d);/gi,'"').replace(/[“”]/g,'"').replace(/\s+/g,' ');
 const ar=/As of December\s+31,\s*(\d{4})\s+and\s+(\d{4}),\s*customer receivables,\s*net,\s*were\s*\$\s*([\d.]+)\s*billion\s+and\s+\$\s*([\d.]+)\s*billion/gi;
 const ap=/Property and equipment acquired but not yet paid are included within\s*"?Accounts payable"?\s*and were\s*\$\s*([\d.]+)\s*billion\s+and\s+\$\s*([\d.]+)\s*billion\s+as of December\s+31,\s*(\d{4})\s+and\s+(\d{4})/gi;
 const unique=re=>{const ms=[...t.matchAll(re)],v=[...new Set(ms.map(m=>JSON.stringify(m.slice(1))))];return v.length===1?JSON.parse(v[0]):null;};
 const a=unique(ar),p=unique(ap),close=report.reportEnd||report.end;
 if(!a||(!p&&[...t.matchAll(ap)].length)||(p&&(a[0]!==p[2]||a[1]!==p[3]))||+a[1]-+a[0]!==1||close!==a[1]+'-12-31')return [];
 const out=[];
 for(let i=0;i<2;i++){
  const end=a[i]+'-12-31',r={...report,end,reportEnd:close,comparative:end!==close};
  const select=tags=>selectField(facts,r,{tags,kind:'instant',nonnegative:true});
  const inv=select(['InventoryNet']),pay=select(['AccountsPayableCurrent']),broad=select(['AccountsAndOtherReceivablesNetCurrent','ReceivablesNetCurrent']);
  const rec=Number(a[i+2])*1000,investment=p?Number(p[i])*1000:null;
  if(inv.state!=='imported'||!Number.isFinite(rec)||rec<0||broad.state==='imported'&&rec>broad.value)continue;
  if(p&&(pay.state!=='imported'||!Number.isFinite(investment)||investment<0||investment>pay.value))continue;
  const field=(v,tag,reconciliation)=>({...inv,value:v,original:v,tag,reconciliation,method:'note'});
  out.push({end,report:r,fields:{inventory:inv,receivables:field(rec,'10-K: Customer receivables, net','Nota de cuentas por cobrar: solo clientes; no incluye proveedores, anticipos ni otras cuentas.'),payables:p?field(pay.value-investment,'AccountsPayableCurrent − 10-K: property and equipment acquired but not yet paid','De cuentas por pagar se excluyen únicamente activos fijos pendientes de pago: '+investment+' M USD. Reportado: '+pay.value+' M USD.'):{state:'review',value:null,reason:'La nota anual identifica clientes comerciales, pero no desglosa activos fijos pendientes de pago; no se utiliza el saldo agregado de proveedores.'}}});
 }
 return out;
}
// Confirm absence against the actual current-liabilities section. A matching
// standard Company Facts balance is already a reported amount, not an estimate.
function verifyDeferredRevenue(html,report,facts){
 const candidate=selectDeferredRevenue(facts,report);
 if(candidate.state==='imported')return candidate;
 if(typeof html!=='string'||html.length>8e6||report.amendments?.length)return candidate;
 const contexts=new Set(),units=new Set();
 for(const m of html.matchAll(/<xbrli:context\b([^>]*)>([\s\S]*?)<\/xbrli:context\s*>/gi)){
  if(/<(?:xbrli:)?(?:segment|scenario)\b|<xbrldi:/i.test(m[2]))continue;
  const get=k=>new RegExp('<xbrli:'+k+'\\b[^>]*>\\s*([^<]+)\\s*<','i').exec(m[2])?.[1]?.trim();
  if(get('instant')===report.end&&String(get('identifier')||'').replace(/^0+/,'')===String(report.cik).replace(/^0+/,''))contexts.add(attr(m[1],'id'));
 }
 for(const m of html.matchAll(/<xbrli:unit\b([^>]*)>([\s\S]*?)<\/xbrli:unit\s*>/gi))if(/^\s*<xbrli:measure\b[^>]*>\s*iso4217:USD\s*<\/xbrli:measure>\s*$/i.test(m[2]))units.add(attr(m[1],'id'));
 const total=selectField(facts,report,{tags:['LiabilitiesCurrent'],kind:'instant',nonnegative:true});
 if(total.state!=='imported')return candidate;
 const found=[];
 const labelRE=/\b(?:deferred (?:revenue|income|membership fees|subscription (?:fees|revenue))|unearned (?:revenue|income)|contract liabilit(?:y|ies)|customer advances|revenue(?:s)? received in advance|ingresos diferidos|ingresos anticipados)\b/i;
 const simple=/^(?:(?:current|short.term) )?(?:deferred (?:revenue|income|membership fees|subscription (?:fees|revenue))|unearned (?:revenue|income)|contract liabilit(?:y|ies)|customer advances|revenue(?:s)? received in advance|ingresos diferidos|ingresos anticipados)(?:[, ]+(?:current|short.term))?$/i;
 for(const t of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)){
  if(!/LiabilitiesCurrent/i.test(t[0])||!/AssetsCurrent|AssetsNoncurrent|StockholdersEquity/i.test(t[0]))continue;
  const rows=[...t[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map(r=>{
   const label=plain(r[1].split(/<ix:nonfraction\b/i)[0]).trim();
   const values=[];
   for(const m of r[1].matchAll(/<ix:nonfraction\b([^>]*)>([\s\S]*?)<\/ix:nonfraction\s*>/gi)){
    if(!contexts.has(attr(m[1],'contextref'))||!units.has(attr(m[1],'unitref'))||attr(m[1],'xsi:nil')==='true')continue;
    const name=attr(m[1],'name'),raw=plain(m[2]).replace(/[,\s]/g,''),scale=Number(attr(m[1],'scale')||0);
    if(!name||!/^\d+(?:\.\d+)?$/.test(raw)||!Number.isInteger(scale)||Math.abs(scale)>12)continue;
    const value=Number(raw)*10**scale*(attr(m[1],'sign')==='-'?-1:1)/1e6;
    if(Number.isFinite(value))values.push({name,value});
   }
   return {label,values};
  });
  const end=rows.findIndex(r=>r.values.some(x=>x.name==='us-gaap:LiabilitiesCurrent'&&x.value===total.value));
  if(end<0)continue;
  const start=rows.findIndex((r,i)=>i<end&&/^current liabilities\s*:?$/i.test(r.label));
  if(start<0)continue;
  const lines=rows.slice(start+1,end).filter(r=>labelRE.test(r.label)||r.values.some(v=>/DeferredRevenue|DeferredMembershipFees|DeferredSubscription|UnearnedRevenue|ContractWithCustomerLiability|ContractLiabilit/i.test(v.name)));
  if(!lines.length){const parts=rows.slice(start+1,end).filter(r=>r.values.length);if(parts.length&&parts.every(r=>r.values.length===1&&r.values[0].value>=0)&&Math.abs(parts.reduce((n,r)=>n+r.values[0].value,0)-total.value)<1e-6)found.push({absent:true});continue;}
  if(lines.length!==1||!simple.test(lines[0].label)||lines[0].values.length!==1||lines[0].values[0].value<0){found.push({ambiguous:true});continue;}
  found.push({...lines[0].values[0],label:lines[0].label});
 }
 if(!found.length)return candidate;
 if(found.every(x=>x.absent)&&candidate.state==='not_reported')return {...candidate,balanceVerified:true,reason:'No se identifica una partida separada de ingresos diferidos corrientes en el balance del 10-K.'};
 if(found.every(x=>Number.isFinite(x.value)&&x.value===found[0].value)&&(!candidate.candidates?.length||candidate.candidates.every(x=>x.value/1e6===found[0].value))){
  const x=found[0];return {state:'imported',value:x.value,original:x.value,tag:x.name,unit:'USD',scale:'millones',start:null,end:report.end,source:report.url,accession:report.accession,statement:'balance-sheet',balanceVerified:true,reconciliation:'Partida explícita de ingresos diferidos corrientes en el balance: '+x.label};
 }
 return {...candidate,state:'review',value:null,reason:'Ingresos diferidos corrientes: revisar presentación o importes del balance.'};
}
module.exports={verifyStatements,verifyCommercialWC,verifyReportedSplit,verifyDeferredRevenue};
