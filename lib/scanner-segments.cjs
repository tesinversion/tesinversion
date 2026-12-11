// Conservative extraction from the SEC's extracted XML instance (not Company Facts).
// Only a single standardized axis, exact reporting context, consolidated reconciliation.
function extractSegments(xml,report,total){
 const empty={end:report.end,accession:report.accession,items:[],reason:'No reconciled breakdown'};
 if(typeof xml!=='string'||xml.length>8e6||/<!DOCTYPE|<!ENTITY/i.test(xml)||!Number.isFinite(total)||total<=0)return empty;
 const attr=(s,k)=>new RegExp('(?:^|\\s)'+k+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]').exec(s)?.[1];
 const root=/<(?:[\w.-]+:)?xbrl\b([^>]*)>/i.exec(xml)?.[1]||'';
 const ns={};for(const m of root.matchAll(/xmlns:([\w.-]+)=["']([^"']+)["']/g))ns[m[1]]=m[2];
 const gaap=p=>/^https?:\/\/fasb\.org\/us-gaap\/\d{4}/.test(ns[p]||'');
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
  if(members.length!==1)continue;
  const axis=attr(members[0][1],'dimension')||'', [prefix,key]=axis.split(':');
  if(!gaap(prefix)||!['StatementBusinessSegmentsAxis','ProductOrServiceAxis','StatementGeographicalAxis','GeographicalAxis'].includes(key))continue;
  const member=members[0][2];if(!ns[member.split(':')[0]])continue;
  context.set(id,{axis:key,member,start});
 }
 const groups=new Map();
 for(const m of xml.matchAll(/<([\w.-]+):(Revenues|RevenueFromContractWithCustomerExcludingAssessedTax|SalesRevenueNet)\b([^>]*)>\s*(-?\d+(?:\.\d+)?)\s*<\/\1:\2\s*>/g)){
  if(!gaap(m[1]))continue;
  const c=context.get(attr(m[3],'contextRef')),u=attr(m[3],'unitRef');if(!c||!units.has(u))continue;
  const v=Number(m[4])/1e6;if(!Number.isFinite(v)||v<0)continue;
  const k=c.axis+'|'+m[2]+'|'+c.start;let g=groups.get(k);if(!g){g={axis:c.axis,tag:m[2],members:new Map(),conflict:false};groups.set(k,g);}
  if(g.members.has(c.member)&&g.members.get(c.member)!==v)g.conflict=true;else g.members.set(c.member,v);
 }
 const ranked=[...groups.values()].filter(g=>!g.conflict&&g.members.size>=2&&g.members.size<=30&&Math.abs([...g.members.values()].reduce((a,b)=>a+b,0)-total)<=0.001).sort((a,b)=>['StatementBusinessSegmentsAxis','ProductOrServiceAxis','StatementGeographicalAxis','GeographicalAxis'].indexOf(a.axis)-['StatementBusinessSegmentsAxis','ProductOrServiceAxis','StatementGeographicalAxis','GeographicalAxis'].indexOf(b.axis));
 if(!ranked.length)return empty;
 const g=ranked[0],signature=x=>JSON.stringify([...x.members.entries()].sort());if(ranked.some(x=>x.axis===g.axis&&signature(x)!==signature(g)))return empty;
 const label=x=>x.split(':').pop().replace(/Member$/,'').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/([A-Z])([A-Z][a-z])/g,'$1 $2').replace(/_/g,' ');
 return {...empty,reason:null,axis:g.axis,axisLabel:g.axis==='StatementBusinessSegmentsAxis'?'por segmento de negocio':g.axis==='ProductOrServiceAxis'?'por producto o servicio':'geográfico',items:[...g.members].map(([member,value])=>({label:label(member),member,value})).sort((a,b)=>b.value-a.value)};
}

module.exports={extractSegments};
