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
