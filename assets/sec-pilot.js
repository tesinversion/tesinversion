/* Private-preview SEC: one authenticated live import flow. No historical fallback. */
(()=>{'use strict';
 const host=location.hostname;
 if(!['localhost','127.0.0.1','deploy-preview-7--fabulous-tulumba-30323b.netlify.app','test-f06-integracion-imagenes-20261210--fabulous-tulumba-30323b.netlify.app'].includes(host))return;
 const $=id=>document.getElementById(id),tab=$('secTab'),panel=$('secBox');
 if(!tab||!panel)return;
 const mode=panel.dataset.calculator;
 const fieldMap={roic:['ebit','tax','equity','short','long','invest'],ebitda:['revenue','ebit','da'],'posicion-financiera':['short','long','cash','securities','opShort','opLong'],'beneficio-neto':['revenue','ebit','nonoperating','tax','discontinued','reported'],cagr:['initial','final'],'working-capital':['inventory','receivables','payables','sales']};
 const fields=fieldMap[mode];if(!fields)return;
 const labels={ebit:'EBIT',tax:'Tasa impositiva efectiva',equity:'Patrimonio',short:'Deuda corriente',long:'Deuda no corriente',leaseShort:'Arrendamientos operativos corrientes',leaseLong:'Arrendamientos operativos no corrientes',invest:'Valores negociables CP',cash:'Efectivo',revenue:'Ingresos',da:'Depreciación y amortización',securities:'Inversiones líquidas CP',opShort:'Arrendamientos operativos CP',opLong:'Arrendamientos operativos LP',nonoperating:'Resultado no operativo neto',discontinued:'Operaciones discontinuadas',reported:'Beneficio neto consolidado reportado',initial:'Ingresos iniciales',final:'Ingresos finales',inventory:'Inventarios',receivables:'Cuentas por cobrar comerciales',payables:'Cuentas por pagar comerciales',sales:'Ventas anuales'};
 if(mode==='beneficio-neto')labels.tax='Impuesto sobre beneficios';
 const number=new Intl.NumberFormat('es-ES',{maximumFractionDigits:6});
 let active=null,previous=null,edited=new Set();
 const secLink=url=>typeof url==='string'&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[A-Za-z0-9_.-]+\.htm[l]?$/.test(url);
 function cancelPendingCSV(){if(typeof csvRevision==='number')csvRevision++;}
 function sourceTag(){const tag=document.querySelector('.intro .tag');if(tag&&active)tag.textContent='Datos SEC dinámicos'+(edited.size?' + manuales':'')+' · editables';}
 const contextKeys=['company','period','year','currency','scale','metric','startYear','endYear'].filter(k=>$(k));
 const countFields=entry=>fields.filter(k=>entry.fields[k].state==='imported'&&Number.isFinite(entry.fields[k].value)).length;
 function create(tag,str,cls){const el=document.createElement(tag);if(str!==undefined)el.textContent=str;if(cls)el.className=cls;return el;}
 function notify(text){$('secStatus').textContent=text;}
 function clearSource(text){active=null;previous=null;edited.clear();$('secUndo').hidden=true;$('secJump').hidden=true;$('secSummary').hidden=true;clearMarkers();$('secFields').replaceChildren();$('secSources').hidden=true;$('secSources').open=false;if(text)notify(text);}
 function clearMarkers(){for(const k of fields){const input=$(k);if(!input)continue;input.removeAttribute('data-sec-state');input.removeAttribute('placeholder');const marker=$('sec-marker-'+k);if(marker)marker.remove();}}
 function markerFor(k,state,detail){const input=$(k);if(!input)return;input.dataset.secState=state;input.placeholder=state==='review'?'Completar manualmente':'';let marker=$('sec-marker-'+k);if(!marker){marker=create('small',undefined,'ai-sec-marker');marker.id='sec-marker-'+k;const row=input.closest('.field,.balance-line')||input.parentElement;row.append(marker);}marker.textContent=detail;marker.dataset.state=state;}
 function refreshSummary(){if(!active)return;const missing=fields.filter(k=>$(k).value.trim()==='');const count=fields.length-missing.length;$('secSummary').textContent=count+' de '+fields.length+' campos completos. '+(missing.length?'Pendientes: '+missing.map(k=>labels[k]).join(', ')+'.':'');$('secSummary').hidden=false;}
 function renderFields(){
  $('secFields').replaceChildren();$('secSources').hidden=!active;if(!active)return;
  for(const k of fields){
   const field=active.fields[k],input=$(k),current=input.value.trim(),row=create('li',undefined,'ai-sec-field');
   row.append(create('strong',labels[k]));
   const matches=field.state==='imported'&&!edited.has(k)&&Number(current)===field.original&&current!=='';const state=current===''?'Pendiente de completar':matches?(field.origin==='filing_review'?'Verificado en 10-K':'Importado de SEC'):'Editado manualmente';markerFor(k,current===''?'review':matches?'imported':'manual',state);
   row.append(create('span',state,'ai-sec-state'));
   if(field.state==='imported'){
    const report=k==='initial'?active.startReport:active.report;const source=create('small','Original: '+number.format(field.original)+' · '+field.tag+' · Cierre: '+field.end+' · Presentado: '+report.filed+' · '+field.unit+' '+field.scale);row.append(source);
    if(secLink(field.source)){const a=create('a','Informe original 10-K');a.href=field.source;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}
    const restore=create('button','Restaurar original','secondary ai-sec-restore');restore.type='button';restore.dataset.field=k;restore.disabled=matches;
    restore.addEventListener('click',()=>{invalidate(2);cancelPendingCSV();input.value=String(field.original);edited.delete(k);calc();renderFields();});row.append(restore);
   if(field.reason)row.append(create('small',field.reason));}else if(field.reason){row.append(create('small',field.reason));if(field.suggestion){const b=create('button','Usar aproximación: '+number.format(field.suggestion.value),'secondary');b.type='button';b.addEventListener('click',()=>{invalidate(2);cancelPendingCSV();input.value=String(field.suggestion.value);edited.add(k);calc();renderFields();});row.append(create('small',field.suggestion.description),b);}}
   $('secFields').append(row);
  }
  refreshSummary();sourceTag();
 }
 function show(){panel.hidden=false;AICalcCommon.setCSVMode($,false);$('manualTab').classList.remove('active');$('manualTab').setAttribute('aria-pressed','false');tab.classList.add('active');tab.setAttribute('aria-pressed','true');}
 function hide(){invalidate(2);panel.hidden=true;tab.classList.remove('active');tab.setAttribute('aria-pressed','false');}
 tab.hidden=false;tab.addEventListener('click',show);$('manualTab').addEventListener('click',hide);$('importTab').addEventListener('click',hide);
 function applyEntry(entry,forceConfirm=false){
  if(!entry||!fields.every(k=>$(k)&&Object.hasOwn(entry.fields,k)))return;
  if(!countFields(entry)){notify('No se encontraron cifras compatibles. Se conservan tus datos actuales.');return;}
  if((active||forceConfirm)&&!window.confirm('¿Reemplazar las cifras actuales por el informe seleccionado? Puedes deshacer la importación.'))return;
  cancelPendingCSV();previous={values:Object.fromEntries([...contextKeys,...fields].map(k=>[k,$(k).value])),source:active,edited:[...edited],tag:document.querySelector('.tag')?.textContent};
  $('secUndo').hidden=false;
  // Explicit apply replaces all numerical fields, never leaves mixed sample values.
  $('company').value=entry.company;if($('period'))$('period').value='FY';if($('year'))$('year').value=entry.report.end.slice(0,4);if(mode==='cagr'){$('metric').value='Ingresos';$('startYear').value=entry.startReport.end.slice(0,4);$('endYear').value=entry.report.end.slice(0,4);}$('currency').value='USD';$('scale').value=mode==='roic'?'m':'millones';
  for(const k of fields)$(k).value=entry.fields[k].state==='imported'?String(entry.fields[k].value):'';
  active=entry;edited.clear();$('secSources').open=false;calc();renderFields();
  notify('');$('secJump').hidden=false; $('secJump').focus();return true;
 }
 $('secJump').addEventListener('click',()=>{const k=fields.find(k=>$(k).value.trim()==='')||fields[0];$(k).scrollIntoView({block:'center'});$(k).focus({preventScroll:true});});
 $('secUndo').addEventListener('click',()=>{if(!previous)return;const old=previous;invalidate(2);cancelPendingCSV();clearSource('Importación deshecha.');for(const [k,v] of Object.entries(old.values))$(k).value=v;active=old.source;edited=new Set(old.edited||[]);const tag=document.querySelector('.tag');if(tag&&old.tag)tag.textContent=old.tag;calc();renderFields();notify('Cifras anteriores restauradas.');});
 document.addEventListener('input',e=>{
  if(!active)return;
  if(contextKeys.includes(e.target.id)){clearSource('Cambió el contexto: las cifras son manuales. Verifica empresa, período y unidades.');const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos manuales · revisar';}
  else if(fields.includes(e.target.id)){edited.add(e.target.id);renderFields();}
 });
 document.addEventListener('change',e=>{if(active&&contextKeys.includes(e.target.id)){clearSource('Cambió el contexto: verifica las cifras manualmente.');const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos manuales · revisar';}});
 document.addEventListener('ai-calc-data-replaced',e=>{clearSource('Importación SEC anterior descartada.');const tag=document.querySelector('.tag');if(tag)tag.textContent=e.detail==='reset'?'Datos de ejemplo · editable':e.detail==='csv'?'Datos CSV · editables':'Datos manuales · editables';});
 const query=$('secLiveQuery'),search=$('secLiveSearch'),companies=$('secLiveCompany'),reports=$('secLiveReport'),startSelect=$('secLiveStart'),result=$('secLivePreview'),apply=$('secLiveApply'),source=$('secReport');
 let epoch=0,busy=false,companyList=[],reportList=[],entry=null,client=null,unsubscribe=null,entryUser=null,sessionUser=null;
 const liveHost=host==='deploy-preview-7--fabulous-tulumba-30323b.netlify.app'&&location.protocol==='https:';
 function options(select,items,placeholder,value,label){select.replaceChildren(create('option',placeholder));select.firstChild.value='';for(const item of items){const o=create('option',label(item));o.value=value(item);select.append(o);}}
 function sync(){search.disabled=busy||!query.value.trim()||!liveHost;companies.disabled=busy||!companyList.length;reports.disabled=busy||!reportList.length;if(startSelect)startSelect.disabled=busy||!reportList.length;const validStart=!startSelect||(startSelect.value&&reportList.find(r=>r.accession===startSelect.value)?.end<reportList.find(r=>r.accession===reports.value)?.end);apply.disabled=busy||!reports.value||!validStart||(!!entry&&!countFields(entry));apply.textContent=entry?'Confirmar importación':'Importar datos';}
 function resetEntry(){entry=null;entryUser=null;result.replaceChildren();result.hidden=true;}
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 function reportLabel(r){return 'FY '+r.end.slice(0,4)+' · '+r.end+(r===reportList[0]?' · Más reciente':'')+(r.amendments?.length?' · revisar enmienda':'');}
 function showSource(){source.replaceChildren();const report=reportList.find(r=>r.accession===reports.value);source.hidden=!report;if(report){source.append(create('span','Fuente: SEC EDGAR'));const add=(r,label)=>{const line=create('span',label+' · Cierre: '+r.end+' · Presentado: '+r.filed+' · ','ai-sec-report-date');const a=create('a','Ver 10-K original');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';line.append(a);source.append(line);};add(report,startSelect?'Ejercicio final':'Informe anual');const first=startSelect&&reportList.find(r=>r.accession===startSelect.value);if(first)add(first,'Ejercicio inicial');}}
 function invalidate(level){epoch++;busy=false;resetEntry();if(level<=1){reportList=[];options(reports,[],'Selecciona un ejercicio',r=>r.accession,r=>r.end);if(startSelect)options(startSelect,[],'Selecciona el ejercicio inicial',r=>r.accession,r=>r.end);}if(level===0){companyList=[];options(companies,[],'Selecciona una empresa',x=>x.cik,x=>x.name);}showSource();sync();}
 invalidate(0);
 async function auth(){
  if(!window.AIAccountSession)throw Error('Inicia sesión para consultar SEC.');
  if(!client){client=await window.AIAccountSession.getClient();if(!unsubscribe){const sub=client.auth.onAuthStateChange((e,s)=>{const next=s?.user?.id||null;if(e==='SIGNED_OUT'||(e==='SIGNED_IN'&&sessionUser&&next!==sessionUser)){sessionUser=next;invalidate(0);notify('La sesión cambió. Vuelve a buscar la empresa.');}});unsubscribe=sub.data.subscription;}}
  const {data,error}=await client.auth.getSession();if(error||!data.session?.access_token||!data.session?.user?.id)throw Error('Inicia sesión para consultar SEC.');
  sessionUser=data.session.user.id;return {token:data.session.access_token,id:sessionUser};
 }
 async function call(params){const a=await auth();const res=await fetch('/api/sec-account?'+new URLSearchParams(params),{headers:{Authorization:'Bearer '+a.token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(25000)});
  let data;try{data=await res.json();}catch{throw Error('Consulta SEC no disponible. Puedes usar Manual o Importar CSV.');}
  if(!res.ok){const messages={401:'Sesión vencida. Vuelve a iniciar sesión.',403:'Esta cuenta no está autorizada para consultar SEC.',429:'Cupo o concurrencia de SEC: intenta más tarde.',503:'Consulta SEC no disponible. Puedes usar Manual o Importar CSV.'};throw Error(messages[res.status]||'No se pudo completar la consulta.');}return {data,id:a.id};
 }
 async function run(task){const current=++epoch;busy=true;sync();notify('Consultando SEC…');try{await task(()=>current===epoch);if(current===epoch)notify('');}catch(e){if(current===epoch)notify(e.message||'Consulta no disponible. Tus cifras se conservan.');}finally{if(current===epoch){busy=false;sync();}}}
 async function loadReports(cik,current){const {data}=await call({action:'reports',cik});if(!current())return;if(String(data.cik)!==cik)throw Error('Identidad no confirmada.');reportList=(data.reports||[]).filter(r=>r.form==='10-K'&&secLink(r.url)&&validDate(r.end)&&validDate(r.filed)&&r.filed>=r.end).sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed));options(reports,reportList,'Selecciona un ejercicio',r=>r.accession,reportLabel);if(reportList.length===1&&!startSelect)reports.value=reportList[0].accession;if(startSelect)options(startSelect,reportList,'Selecciona el ejercicio inicial',r=>r.accession,reportLabel);showSource();if(!reportList.length)throw Error('No hay informes 10-K compatibles.');}
 query.addEventListener('input',()=>{invalidate(0);notify('');});
 query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(!search.disabled)search.click();}});
 companies.addEventListener('change',()=>{const cik=companies.value;invalidate(1);if(cik)run(current=>loadReports(cik,current));});
 reports.addEventListener('change',()=>{invalidate(2);notify('');});if(startSelect)startSelect.addEventListener('change',()=>{invalidate(2);notify('');});
 search.addEventListener('click',()=>{invalidate(0);run(async current=>{const {data}=await call({action:'search',q:query.value.trim()});if(!current())return;companyList=Array.isArray(data.companies)?data.companies:[];options(companies,companyList,'Selecciona una empresa',x=>x.cik,x=>x.ticker+' · '+x.name);if(!companyList.length)throw Error('No se encontraron coincidencias.');const exact=companyList.find(x=>x.ticker.toUpperCase()===query.value.trim().toUpperCase());if(companyList.length===1||exact){companies.value=(exact||companyList[0]).cik;await loadReports(companies.value,current);}});});
 apply.addEventListener('click',()=>{if(busy)return;if(entry){const selected=entry,owner=entryUser;run(async current=>{const a=await auth();if(!current())return;if(a.id!==owner){invalidate(0);notify('La sesión cambió. Vuelve a consultar.');return;}if(applyEntry(selected,true)){resetEntry();sync();}});return;}
  const cik=companies.value,report=reportList.find(r=>r.accession===reports.value),first=startSelect&&reportList.find(r=>r.accession===startSelect.value);if(!report||(startSelect&&(!first||first.end>=report.end)))return;invalidate(2);run(async current=>{const {data,id}=await call({action:'import',cik,accession:report.accession,calculator:mode,...(first?{startAccession:first.accession}:{})});if(!current())return;
   if(data.calculator!==mode||data.report?.accession!==report.accession||data.report?.end!==report.end||data.report?.filed!==report.filed||String(data.report?.cik).replace(/^0+/,'')!==cik.replace(/^0+/,'')||data.report?.url!==report.url||data.unit!=='USD'||data.scale!=='millones'||!data.fields||typeof data.company!=='string')throw Error('Identidad, período o unidad no confirmados.');
   if(first&&(data.metric!=='Ingresos'||data.startReport?.accession!==first.accession||data.startReport?.end!==first.end||data.startReport?.filed!==first.filed||data.startReport?.url!==first.url||String(data.startReport?.cik).replace(/^0+/,'')!==cik.replace(/^0+/,'')))throw Error('Ejercicio inicial no confirmado.');
   const verified={};for(const k of fields){const f=data.fields[k],r=k==='initial'?first:report,returned=k==='initial'?data.startReport:data.report;verified[k]=f?.state==='imported'&&Number.isFinite(f.value)&&f.value===f.original&&f.unit==='USD'&&f.scale==='millones'&&f.accession===r.accession&&f.end===r.end&&f.source===r.url&&!r.amendments?.length&&!returned.amendments?.length?f:{state:'review',value:null,reason:f?.state==='review'?String(f.reason||'Revisar informe'):'Procedencia no confirmada.'};}
   entry={...data,fields:verified,live:true};entryUser=id;result.hidden=false;result.append(create('strong',data.company+' · '+(first?first.end+' – ':'')+report.end+' · USD millones'));
   const list=create('ul');for(const k of fields)list.append(create('li',labels[k]+': '+(verified[k].state==='imported'?number.format(verified[k].value):'Pendiente · '+verified[k].reason)));result.append(list);if(!countFields(entry))throw Error('No se encontraron cifras compatibles. Tus datos se conservan.');
  });
 });
 document.addEventListener('input',e=>{if([...contextKeys,...fields].includes(e.target.id))invalidate(2);});
 document.addEventListener('change',e=>{if(contextKeys.includes(e.target.id))invalidate(2);});
 document.addEventListener('ai-calc-data-replaced',()=>invalidate(2));
 window.addEventListener('storage',e=>{if(e.key==='ai-session-preview-v1'||e.key===null)invalidate(0);});
})();
