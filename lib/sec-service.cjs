'use strict';
const {canonicalCik}=require('./sec-client.cjs');
const {reports,extract,chooseReport}=require('./sec-facts.cjs');
const {needsOperating,debtExtension,reviewAmendment,buildAnnual,marketableGap,extensionBalance}=require('./scanner-annual.cjs');
const {extractSegments,reviewedSegments}=require('./scanner-segments.cjs');
const {verifyStatements,verifyCommercialWC,verifyDeferredRevenue}=require('./scanner-fcf-source.cjs');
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
// The SEC submissions response may move annual filings into historical JSON files.
 // Fetch at most one issuer-owned archive per scanner request; retain only annual
 // forms and their amendments, never use a quarterly closing as an annual date.
async function extendAnnualHistory(client,sub,cik,profile){
 if(!client.submissionArchive||!profile.years.length||profile.years.length>=5)return sub;
 const latest=profile.years[0].end,oldest=profile.years.at(-1).end;
 const lower=(Number(latest.slice(0,4))-5)+'-01-01';
 const isDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x));
 const prefix='CIK'+canonicalCik(cik)+'-submissions-';
 const files=(Array.isArray(sub.filings?.files)?sub.filings.files:[]).filter(x=>typeof x?.name==='string'&&x.name.startsWith(prefix)&&/^\d{3,6}\.json$/.test(x.name.slice(prefix.length))&&isDate(x.filingFrom)&&isDate(x.filingTo)&&x.filingFrom<=x.filingTo&&x.filingTo>=lower&&x.filingFrom<=latest).sort((a,b)=>b.filingTo.localeCompare(a.filingTo));
 if(!files.length)return sub;
 const archive=await client.submissionArchive(cik,files[0].name);
 const fields=['form','accessionNumber','reportDate','filingDate','primaryDocument','acceptanceDateTime'];
 const required=fields.slice(0,5),recent=sub.filings?.recent;
 if(!archive||!required.every(k=>Array.isArray(archive[k])&&archive[k].length===archive.form.length)||!required.every(k=>Array.isArray(recent?.[k])))throw Error('Archivo histórico SEC incompatible');
 const merged={...recent},seen=new Set(recent.accessionNumber);
 // Prefer an original older than the currently visible history, preserving proven recent comparative sources.
 const hasOlderOriginal=archive.form.some((form,i)=>form==='10-K'&&isDate(archive.reportDate[i])&&archive.reportDate[i]>=lower&&(Date.parse(oldest)-Date.parse(archive.reportDate[i]))/86400000>=350&&(Date.parse(oldest)-Date.parse(archive.reportDate[i]))/86400000<=380);
 for(const k of fields)merged[k]=Array.from({length:recent.form.length},(_,i)=>recent[k]?.[i]??null);
 for(let i=0;i<archive.form.length;i++){
  const form=archive.form[i],acc=archive.accessionNumber[i],end=archive.reportDate[i],filed=archive.filingDate[i],doc=archive.primaryDocument[i];
  if(!['10-K','10-K/A'].includes(form)||!/^\d{10}-\d{2}-\d{6}$/.test(acc||'')||seen.has(acc)||!isDate(end)||!isDate(filed)||end<lower||end>latest||filed<end||filed<files[0].filingFrom||filed>files[0].filingTo||!/^[A-Za-z0-9_.-]+\.htm[l]?$/.test(doc||''))continue;
  if(hasOlderOriginal&&form==='10-K'&&end>=oldest)continue;
  for(const k of fields)merged[k].push(archive[k]?.[i]??null);
  seen.add(acc);
 }
 return {...sub,filings:{...sub.filings,recent:merged}};
}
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
  let sub=await client.submissions(cik);
  if(checkedCik(sub?.cik)!==cik)throw Error('Identidad SEC inconsistente.');
  if(action==='scanner'||action==='segments'){const facts=await client.facts(cik),evidence=await reviewAmendment(sub,facts,client.amendment);
   let profile=buildAnnual(sub,facts,evidence),latest=profile.years[0],instance;
   const interrupted=error=>{
    const code=String(error?.message||'');
    profile.interruption=['daily_limit','busy','quota_unavailable'].includes(code)?code:'upstream_unavailable';
   };
   if(action==='scanner'&&profile.years.length>0&&profile.years.length<5&&client.submissionArchive){
    try{
     const expanded=await extendAnnualHistory(client,sub,cik,profile);
     if(expanded!==sub){
      sub=expanded;profile=buildAnnual(sub,facts,evidence);latest=profile.years[0];
     }
    }catch(error){interrupted(error);}
   }
   if(!profile.interruption&&needsOperating(latest)&&client.instance){
    try{
     instance=await client.instance(latest.report);
     profile=buildAnnual(sub,facts,evidence,{accession:latest.report.accession,xml:instance});
     latest=profile.years[0];
    }catch(error){interrupted(error);}
   }
   if(action==='scanner'){
    const gap=marketableGap(facts,latest);
    const debt=debtExtension(facts,latest);
    if(!profile.interruption&&(gap||debt)&&client.instance){
     try{
      const xml=instance||await client.instance(latest.report);
      if(debt)debt(xml);
      const balance=extensionBalance(xml,latest.report,gap);
      if(balance)latest.fields.marketable=balance;
     }catch(error){interrupted(error);}
    }
    if(!profile.interruption&&client.statement){
     const documents=new Map(),amzn=String(cik).replace(/^0+/,'')==='1018724';
     for(const row of profile.years.slice(0,5)){
      if(!row.report||row.report.amendments?.length||!(amzn||row.fields?.da?.state==='imported'||facts?.facts?.['us-gaap']?.DepreciationAndAmortization?.units?.USD?.some(x=>x?.accn===row.report.accession&&x?.end===row.end)))continue;
      try{
       let html=documents.get(row.report.accession);
       if(html===undefined){
        html=await client.statement(row.report);documents.set(row.report.accession,html);
        const commercial=verifyCommercialWC(html,row.report,facts);
        for(const other of [...profile.years,...(profile.wcOpening?[profile.wcOpening]:[])]){const verified=commercial.find(x=>x.end===other.end);if(verified&&(!other.wcCommercial||other.wcCommercial.fields?.payables?.state!=='imported'&&verified.fields?.payables?.state==='imported'&&other.wcCommercial.fields?.receivables?.value===verified.fields?.receivables?.value)&&other.report&&!other.report.amendments?.length)other.wcCommercial=verified;}
       }
       if(!['1326801','789019','1652044'].includes(String(cik).replace(/^0+/,'')))row.fields.deferredRevenue=verifyDeferredRevenue(html,row.report,facts);
       const verified=verifyStatements(html,row.report,facts);
       for(const [key,value] of Object.entries(verified))if(value.start===row.fields?.ebit?.start)row.fields[key]=value;
      }catch(error){if(row===latest)interrupted(error);else profile.fcfHistoryInterruption=String(error?.message||'upstream_unavailable');break;}
     }
     const opening=profile.wcOpening;
     if(opening?.report&&(amzn||opening.fields?.inventory?.state==='imported')&&!opening.report.amendments?.length&&!profile.interruption&&!profile.fcfHistoryInterruption){
      try{
       if(opening.fields.deferredRevenue?.state!=='imported'||amzn&&opening.wcCommercial?.fields?.payables?.state!=='imported'){
        let html=documents.get(opening.report.accession);
        if(html===undefined)html=await client.statement(opening.report);
        if(amzn&&!opening.wcCommercial)opening.wcCommercial=verifyCommercialWC(html,opening.report,facts).find(x=>x.end===opening.end);
        opening.fields.deferredRevenue=verifyDeferredRevenue(html,opening.report,facts);
       }
      }catch(error){profile.fcfHistoryInterruption=String(error?.message||'upstream_unavailable');}
     }
    }
    return profile;
   }
   if(profile.interruption)throw Error(profile.interruption);
   if(!latest?.report||latest.fields?.revenue?.state!=='imported'||!(latest.fields.revenue.value>0))return {items:[],reason:'Datos principales pendientes'};const total=latest.fields.revenue.value;const reviewed=reviewedSegments(latest.report,total);if(reviewed)return reviewed;return extractSegments(await client.instance(latest.report),latest.report,total);}
  if(action==='reports')return {cik,name:sub.name,reports:reports(sub).filter(r=>r.form==='10-K').slice(0,20).map(r=>chooseReport(sub,r.accession))};
  try{chooseReport(sub,params.accession)}catch{throw new InputError('El informe no corresponde a la empresa seleccionada.');}
  const facts=await client.facts(cik);
  const result=extract(params.calculator,sub,facts,params.accession);
  for(const field of Object.values(result.fields)){if(field.candidates)field.candidates=field.candidates.slice(0,5);}
  return result;
 };
}
module.exports={InputError,searchCatalog,createService,extendAnnualHistory};
