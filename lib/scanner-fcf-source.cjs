'use strict';
// Conservative statement-location evidence for annual inline XBRL, no partial or dimensional facts.
const {selectField}=require('./sec-facts.cjs');
const attr=(s,k)=>new RegExp('(?:^|\\s)'+k+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]','i').exec(s)?.[1];
const plain=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim();
const tags={da:['DepreciationDepletionAndAmortization','DepreciationAndAmortization'],cfo:['NetCashProvidedByUsedInOperatingActivities'],ebit:['OperatingIncomeLoss'],net:['NetIncomeLoss','ProfitLoss'],interestNet:['InterestIncomeExpenseNonoperatingNet'],income:['InterestIncomeNonoperating','InterestIncomeOperating'],expense:['InterestExpense','InterestExpenseNonOperating'],other:['InterestAndOtherIncomeNet']};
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
    if(!name?.startsWith('us-gaap:')||!start||!units.has(unit)||attr(m[1],'xsi:nil')==='true')continue;
    let raw=plain(m[2]).replace(/[,\s]/g,'');if(!/^\d+(?:\.\d+)?$/.test(raw))continue;
    let scale=Number(attr(m[1],'scale')||0);if(!Number.isInteger(scale)||Math.abs(scale)>12)continue;
    const value=Number(raw)*10**scale*(attr(m[1],'sign')==='-'?-1:1)/1e6;
    if(Number.isFinite(value))out.push({tag:name.slice(8),start,value,label});
   }
  }
  return out;
 };
 const select=names=>selectField(facts,report,{tags:names,kind:'duration'});
 const match=(list,data)=>data?.state==='imported'&&list.some(x=>x.tag===data.tag&&x.start===data.start&&Math.abs(x.value-data.value)<1e-8);
 const da=select(tags.da),cfo=select(tags.cfo),ebit=select(tags.ebit),net=select(tags.net),interest=select(tags.interestNet),income=select(tags.income),expense=select(tags.expense);
 const results={},interestCandidates=[];
 // Location is proved by co-occurrence of independently selected subtotals in the same statement table.
 for(const t of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)){
  if(!/NetCashProvidedByUsedInOperatingActivities|InterestIncome|InterestExpense/i.test(t[0]))continue;
  const list=values(t[0]),cfoIndex=list.findIndex(x=>x.tag===cfo.tag&&x.start===cfo.start&&Math.abs(x.value-cfo.value)<1e-8);
  if(cfoIndex>=0&&match(list.slice(0,cfoIndex),da)&&da.value>=0&&da.start===cfo.start&&/operating activities/i.test(plain(t[0])))results.da={...da,statement:'cash-flow-operating'};
  const pnl=match(list,ebit)&&match(list,net);
  const explicitNote=match(list,income)&&match(list,expense)&&/interest (?:and other|income and expense)/i.test(plain(t[0]));
  if((pnl||explicitNote)&&match(list,income)&&match(list,expense)&&income.start===expense.start&&income.value>=0&&expense.value>=0)interestCandidates.push({...income,value:income.value-expense.value,original:income.value-expense.value,tag:income.tag+' − '+expense.tag,statement:'income-statement',reconciliation:'Ingresos menos gastos de intereses reportados; se excluyen otros ingresos.'});
  if(pnl&&match(list,interest))interestCandidates.push({...interest,statement:'income-statement'});
 }
 if(interestCandidates.length&&interestCandidates.every(x=>x.value===interestCandidates[0].value&&x.start===interestCandidates[0].start))results.interestNet=interestCandidates[0];
 return results;
}
module.exports={verifyStatements};
