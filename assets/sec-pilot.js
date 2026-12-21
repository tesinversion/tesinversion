/* Private-preview SEC: one authenticated live import flow. No historical fallback. */
(()=>{'use strict';
 const host=location.hostname;
 if(!['localhost','127.0.0.1','deploy-preview-7--fabulous-tulumba-30323b.netlify.app','test-f06-integracion-imagenes-20261210--fabulous-tulumba-30323b.netlify.app'].includes(host))return;
 const $=id=>document.getElementById(id),tab=$('secTab'),panel=$('secBox');
 if(!tab||!panel)return;
 const mode=panel.dataset.calculator;
 const fieldMap={roic:['ebit','tax','equity','short','long','invest'],ebitda:['revenue','ebit','da'],'posicion-financiera':['short','long','cash','securities'],'beneficio-neto':['revenue','ebit','interestNet','tax','da','reported'],cagr:['initial','final'],'working-capital':['inventory','receivables','payables','sales','deferredRevenue']};
 const fields=fieldMap[mode];if(!fields)return;
 const labels={ebit:'EBIT',tax:'Tasa impositiva efectiva',equity:'Patrimonio',short:'Deuda corriente',long:'Deuda no corriente',leaseShort:'Arrendamientos operativos corrientes',leaseLong:'Arrendamientos operativos no corrientes',invest:'Valores negociables CP',cash:'Efectivo',revenue:'Ingresos',da:'Depreciación y amortización',securities:'Inversiones líquidas CP',interestNet:'Intereses netos del P&L',reported:'Beneficio neto consolidado reportado',initial:'Ingresos iniciales',final:'Ingresos finales',inventory:'Inventarios',receivables:'Cuentas por cobrar comerciales',payables:'Cuentas por pagar comerciales',sales:'Ventas anuales',deferredRevenue:'Ingresos diferidos corrientes'};
 if(mode==='beneficio-neto')labels.tax='Impuesto sobre beneficios';
 const number=new Intl.NumberFormat('es-ES',{maximumFractionDigits:6});
 let active=null,previous=null,edited=new Set(),wcCache=null,wcPending=false;
 const wcStorageKey='ai-wc-history-session-v3';
 function clearWCCache(){wcCache=null;if(mode==='working-capital')try{sessionStorage.removeItem(wcStorageKey);}catch{}}
 const secLink=url=>typeof url==='string'&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[A-Za-z0-9_.-]+\.htm[l]?$/.test(url);
 function cancelPendingCSV(){if(typeof csvRevision==='number')csvRevision++;}
 function sourceTag(){const tag=document.querySelector('.intro .tag');if(tag&&active)tag.textContent='Datos SEC dinámicos'+(edited.size?' + manuales':'')+' · editables';}
 const contextKeys=['company','period','year','currency','scale','metric','startYear','endYear'].filter(k=>$(k));
 const omitted=(k,f,r)=>k==='deferredRevenue'&&f?.state==='not_reported'&&f.value===null&&f.balanceVerified===true&&f.accession===r?.accession&&f.end===r?.end&&f.source===r?.url&&!r?.amendments?.length;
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
   const absence=omitted(k,field,active.report)&&!edited.has(k)&&current==='0';const matches=field.state==='imported'&&!edited.has(k)&&Number(current)===field.original&&current!=='';const state=absence?'No reportado · omitido':current===''?'Pendiente de completar':matches?(field.origin==='filing_review'?'Verificado en 10-K':'Importado de SEC'):'Editado manualmente';markerFor(k,absence?'imported':current===''?'review':matches?'imported':'manual',state);
   row.append(create('span',state,'ai-sec-state'));
   if(field.state==='imported'){
    const report=k==='initial'?active.startReport:active.report;const source=create('small','Original: '+number.format(field.original)+' · '+field.tag+' · Cierre: '+field.end+' · Presentado: '+report.filed+' · '+field.unit+' '+field.scale);row.append(source);
    if(secLink(field.source)){const a=create('a','Informe original 10-K');a.href=field.source;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}
    const restore=create('button','Restaurar original','secondary ai-sec-restore');restore.type='button';restore.dataset.field=k;restore.disabled=matches;
    restore.addEventListener('click',()=>{invalidate(2);cancelPendingCSV();input.value=String(field.original);edited.delete(k);calc();renderFields();});row.append(restore);
   if(field.reason)row.append(create('small',field.reason));if(field.reconciliation)row.append(create('small',field.reconciliation));}else if(absence){row.append(create('small',field.reason||'Sin partida separada verificada. Se omite del cálculo.'));if(secLink(field.source)){const a=create('a','Informe original 10-K');a.href=field.source;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}}else if(field.reason){row.append(create('small',field.reason));if(field.hints?.length)row.append(create('small','Posibles partidas para revisar: '+field.hints.map(h=>h.label).join(' · ')+'. No se importan automáticamente.'));if(field.suggestion){const b=create('button','Usar aproximación: '+number.format(field.suggestion.value),'secondary');b.type='button';b.addEventListener('click',()=>{invalidate(2);cancelPendingCSV();input.value=String(field.suggestion.value);edited.add(k);calc();renderFields();});row.append(create('small',field.suggestion.description),b);}}
   $('secFields').append(row);
  }
  refreshSummary();sourceTag();
 }
 function show(){panel.hidden=false;refreshQuota();AICalcCommon.setCSVMode($,false);$('manualTab').classList.remove('active');$('manualTab').setAttribute('aria-pressed','false');tab.classList.add('active');tab.setAttribute('aria-pressed','true');}
 function hide(){closeSuggestions();invalidate(2);panel.hidden=true;tab.classList.remove('active');tab.setAttribute('aria-pressed','false');}
 tab.hidden=false;tab.addEventListener('click',show);$('manualTab').addEventListener('click',hide);$('importTab').addEventListener('click',hide);
 function applyEntry(entry,forceConfirm=false){
  if(!entry||!fields.every(k=>$(k)&&Object.hasOwn(entry.fields,k)))return;
  if(!countFields(entry)){notify('No se encontraron cifras compatibles. Se conservan tus datos actuales.');return;}
  if((active||forceConfirm)&&!window.confirm('¿Reemplazar las cifras actuales por el informe seleccionado? Puedes deshacer la importación.'))return;
  cancelPendingCSV();previous={values:Object.fromEntries([...contextKeys,...fields].map(k=>[k,$(k).value])),source:active,edited:[...edited],tag:document.querySelector('.tag')?.textContent};
  $('secUndo').hidden=false;
  // Explicit apply replaces all numerical fields, never leaves mixed sample values.
  $('company').value=entry.company;if($('period'))$('period').value='FY';if($('year'))$('year').value=entry.report.end.slice(0,4);if(mode==='cagr'){$('metric').value='Ingresos';$('startYear').value=entry.startReport.end.slice(0,4);$('endYear').value=entry.report.end.slice(0,4);}$('currency').value='USD';$('scale').value=mode==='roic'?'m':'millones';
  for(const k of fields)$(k).value=entry.fields[k].state==='imported'?String(entry.fields[k].value):omitted(k,entry.fields[k],entry.report)?'0':'';
  active=entry;edited.clear();if(mode==='working-capital'&&entryUser)storeWCHistory(entry,entryUser,String(entry.report.cik),entry.company);$('secSources').open=false;calc();renderFields();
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
 const query=$('secLiveQuery'),oldSearch=$('secLiveSearch'),oldCompanies=$('secLiveCompany'),reports=$('secLiveReport'),startSelect=$('secLiveStart'),result=$('secLivePreview'),apply=$('secLiveApply'),source=$('secReport');
 let epoch=0,busy=false,selectedCompany=null,reportList=[],entry=null,client=null,unsubscribe=null,entryUser=null,sessionUser=null;
 const searchWrap=query.parentElement;oldSearch?.remove();if(oldCompanies){const label=panel.querySelector('label[for="secLiveCompany"]');label?.remove();oldCompanies.remove();}
 searchWrap.classList.add('ai-sec-autocomplete');query.setAttribute('role','combobox');query.setAttribute('aria-autocomplete','list');query.setAttribute('aria-expanded','false');query.setAttribute('aria-controls','secLiveSuggestions');
 const suggestions=create('ul',undefined,'ai-sec-suggestions');suggestions.id='secLiveSuggestions';suggestions.setAttribute('role','listbox');suggestions.setAttribute('aria-label','Empresas sugeridas');suggestions.hidden=true;searchWrap.append(suggestions);
 let catalog=null,catalogAt=0,catalogPending=null,catalogGeneration=0,suggestionEpoch=0,matches=[],highlight=-1,debounce=null;
 const liveHost=host==='deploy-preview-7--fabulous-tulumba-30323b.netlify.app'&&location.protocol==='https:';
 let quota=null,quotaSeq=0,quotaTimer=null;
 const quotaBox=create('div',undefined,'ai-sec-quota');quotaBox.id='secQuota';quotaBox.setAttribute('role','status');const quotaText=create('span','Comprobando cupo…');quotaText.id='secQuotaText';const quotaHint=create('small','');quotaHint.id='secQuotaHint';const quotaRetry=create('button','Actualizar cupo','secondary');quotaRetry.type='button';quotaRetry.hidden=true;quotaRetry.addEventListener('click',refreshQuota);const quotaLogin=create('a','Acceder con correo','secondary');quotaLogin.href='/cuenta/?herramienta='+encodeURIComponent(mode);quotaLogin.hidden=true;quotaBox.append(create('strong','Acceso SEC · prueba'),quotaText,quotaHint,quotaRetry,quotaLogin);panel.querySelector('h3').after(quotaBox);if(!liveHost)quotaBox.hidden=true;
 function setQuota(q){quota=q;quotaLogin.hidden=true;clearTimeout(quotaTimer);quotaRetry.hidden=!!q;quotaText.textContent=!q?'Cupo sin verificar':q.status==='busy'?'Importación en curso':q.remaining+' de '+q.limit+' disponibles';quotaHint.textContent=!q?'Actualiza el cupo para importar.':q.remaining?'El cupo se consume al recibir cifras compatibles, antes de confirmar su aplicación.':'Puedes seguir con Manual o CSV. Renovación: '+new Date(q.reset_at).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'});if(q&&Date.parse(q.reset_at)>Date.now())quotaTimer=setTimeout(()=>{if(!panel.hidden)refreshQuota();else setQuota(null);},Math.min(86400000,Date.parse(q.reset_at)-Date.now()+100));sync();}
 function validQuota(q){return q?.limit===3&&[0,1,2,3].includes(q.remaining)&&['available','released','consumed','daily_limit','busy'].includes(q.status)&&Number.isFinite(Date.parse(q.reset_at));}
 async function refreshQuota(){if(!liveHost)return;const seq=++quotaSeq;try{const {data,id}=await call({action:'status'});if(seq!==quotaSeq||id!==sessionUser)return;setQuota(validQuota(data.quota)?data.quota:null);}catch(e){if(seq===quotaSeq){setQuota(null);if(String(e?.message).includes('Inicia sesión')||String(e?.message).includes('Sesión vencida')){quotaText.textContent='Accede con tu correo';quotaHint.textContent='La importación SEC está en prueba privada. Manual y CSV están disponibles sin cuenta.';quotaLogin.hidden=false;quotaRetry.hidden=true;}else{quotaHint.textContent='La importación SEC no está disponible para esta cuenta de prueba. Manual y CSV siguen disponibles.';}}}}
 function options(select,items,placeholder,value,label){select.replaceChildren(create('option',placeholder));select.firstChild.value='';for(const item of items){const o=create('option',label(item));o.value=value(item);select.append(o);}}
 function sync(){reports.disabled=busy||!reportList.length;if(startSelect)startSelect.disabled=busy||!reportList.length;const validStart=!startSelect||(startSelect.value&&reportList.find(r=>r.accession===startSelect.value)?.end<reportList.find(r=>r.accession===reports.value)?.end);apply.disabled=busy||!selectedCompany||!reports.value||!validStart||(entry?!countFields(entry):!quota||quota.remaining<=0);apply.textContent=entry?'Confirmar importación':quota&&quota.remaining===0&&quota.status!=='busy'?'Límite diario alcanzado':'Importar datos';}
 function resetEntry(){entry=null;entryUser=null;result.replaceChildren();result.hidden=true;}
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 function reportLabel(r){return 'FY '+r.end.slice(0,4)+' · '+r.end+(r===reportList[0]?' · Más reciente':'')+(r.amendments?.length?' · revisar enmienda':'');}
 function showSource(){source.replaceChildren();const report=reportList.find(r=>r.accession===reports.value);source.hidden=!report;if(report){source.append(create('span','Fuente: SEC EDGAR'));const add=(r,label)=>{const line=create('span',label+' · Cierre: '+r.end+' · Presentado: '+r.filed+' · ','ai-sec-report-date');const a=create('a','Ver 10-K original');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';line.append(a);source.append(line);};add(report,startSelect?'Ejercicio final':'Informe anual');const first=startSelect&&reportList.find(r=>r.accession===startSelect.value);if(first)add(first,'Ejercicio inicial');}}
 function invalidate(level){epoch++;busy=false;resetEntry();if(level<=1){reportList=[];options(reports,[],'Selecciona un ejercicio',r=>r.accession,r=>r.end);if(startSelect)options(startSelect,[],'Selecciona el ejercicio inicial',r=>r.accession,r=>r.end);}if(level===0){selectedCompany=null;closeSuggestions();}showSource();sync();}
 invalidate(0);
 async function auth(){
  if(!window.AIAccountSession)throw Error('Inicia sesión para consultar SEC.');
  if(!client){client=await window.AIAccountSession.getClient();if(!unsubscribe){const sub=client.auth.onAuthStateChange((e,s)=>{const next=s?.user?.id||null;if(e==='SIGNED_OUT'||(e==='SIGNED_IN'&&sessionUser&&next!==sessionUser)){sessionUser=next;clearWCCache();quotaSeq++;setQuota(null);clearCatalog();invalidate(0);query.value='';notify('La sesión cambió. Vuelve a buscar la empresa.');}});unsubscribe=sub.data.subscription;}}
  const {data,error}=await client.auth.getSession();if(error||!data.session?.access_token||!data.session?.user?.id)throw Error('Inicia sesión para consultar SEC.');
  if(sessionUser&&sessionUser!==data.session.user.id)clearWCCache();sessionUser=data.session.user.id;return {token:data.session.access_token,id:sessionUser};
 }
 async function call(params){const a=await auth();const res=await fetch('/api/sec-account?'+new URLSearchParams(params),{method:params.action==='import'?'POST':'GET',headers:{Authorization:'Bearer '+a.token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(25000)});
  let data;try{data=await res.json();}catch{throw Error('Consulta SEC no disponible. Puedes usar Manual o Importar CSV.');}
  if(params.action==='import'&&a.id===sessionUser){quotaSeq++;setQuota(validQuota(data.quota)?data.quota:null);}
  if(!res.ok){const messages={401:'Sesión vencida. Vuelve a iniciar sesión.',403:'Esta cuenta no está autorizada para consultar SEC.',429:'Cupo o concurrencia de SEC: intenta más tarde.',503:'Consulta SEC no disponible. Puedes usar Manual o Importar CSV.'};throw Error(['account_daily_limit','account_busy','no_compatible_data'].includes(data.code)?String(data.error):messages[res.status]||'No se pudo completar la consulta.');}return {data,id:a.id};
 }
 async function run(task){const current=++epoch;busy=true;sync();notify('Consultando SEC…');try{await task(()=>current===epoch);if(current===epoch)notify('');}catch(e){if(current===epoch)notify(e.message||'Consulta no disponible. Tus cifras se conservan.');}finally{if(current===epoch){busy=false;sync();}}}
 async function loadReports(cik,current){const {data}=await call({action:'reports',cik});if(!current())return;if(String(data.cik)!==cik)throw Error('Identidad no confirmada.');reportList=(data.reports||[]).filter(r=>r.form==='10-K'&&secLink(r.url)&&validDate(r.end)&&validDate(r.filed)&&r.filed>=r.end).sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed));options(reports,reportList,'Selecciona un ejercicio',r=>r.accession,reportLabel);if(reportList.length===1&&!startSelect)reports.value=reportList[0].accession;if(startSelect)options(startSelect,reportList,'Selecciona el ejercicio inicial',r=>r.accession,reportLabel);showSource();if(!reportList.length)throw Error('No hay informes 10-K compatibles.');}
 // The public ticker catalog is fetched once on demand through the authenticated
 // endpoint and filtered in memory. No EDGAR request per keystroke.
 function closeSuggestions(){suggestionEpoch++;if(debounce!==null){clearTimeout(debounce);debounce=null;}matches=[];highlight=-1;suggestions.replaceChildren();suggestions.hidden=true;query.setAttribute('aria-expanded','false');query.removeAttribute('aria-activedescendant');}
 function clearCatalog(){catalogGeneration++;catalog=null;catalogAt=0;catalogPending=null;}
 const normal=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 async function getCatalog(){if(catalog&&Date.now()-catalogAt<3600000)return catalog;if(catalogPending)return catalogPending;
  const generation=catalogGeneration;
  const request=call({action:'catalog'}).then(({data})=>{if(generation!==catalogGeneration)throw Error('La sesión cambió.');if(!Array.isArray(data.companies)||data.companies.length>30000)throw Error('Catálogo SEC no disponible.');
   const rows=data.companies.filter(x=>typeof x.ticker==='string'&&x.ticker.length<=32&&typeof x.name==='string'&&x.name.length<=300&&/^\d{10}$/.test(String(x.cik))).map(x=>({...x,nt:normal(x.ticker),nn:normal(x.name)}));catalog=rows;catalogAt=Date.now();return rows;
  }).finally(()=>{if(catalogPending===request)catalogPending=null;});catalogPending=request;return request;
 }
 function mark(index){highlight=index;[...suggestions.children].forEach((el,i)=>{el.setAttribute('aria-selected',String(i===index));});const item=suggestions.children[index];if(item){query.setAttribute('aria-activedescendant',item.id);item.scrollIntoView({block:'nearest'});}else query.removeAttribute('aria-activedescendant');}
 function selectMatch(item){if(!item)return;closeSuggestions();invalidate(0);selectedCompany=item;query.value=item.ticker+' · '+item.name;sync();run(current=>loadReports(item.cik,current));}
 function displayMatches(rows,value){const q=normal(value);matches=rows.filter(x=>x.nt.includes(q)||x.nn.includes(q)).map(x=>({x,rank:x.nt===q?0:x.nn===q?1:x.nt.startsWith(q)?2:x.nn.startsWith(q)?3:4})).sort((a,b)=>a.rank-b.rank||a.x.ticker.localeCompare(b.x.ticker)).slice(0,8).map(x=>x.x);
  suggestions.replaceChildren();highlight=-1;query.removeAttribute('aria-activedescendant');
  for(const [i,item] of matches.entries()){const li=create('li');li.id='secLiveOption-'+i;li.setAttribute('role','option');li.setAttribute('aria-selected','false');li.append(create('strong',item.ticker),create('span',item.name));li.addEventListener('mousedown',e=>e.preventDefault());li.addEventListener('click',()=>selectMatch(item));suggestions.append(li);}
  suggestions.hidden=!matches.length;query.setAttribute('aria-expanded',String(matches.length>0));notify(matches.length?'':'No se encontraron empresas con ese nombre o ticker.');
 }
 function scheduleSuggestions(){closeSuggestions();const value=query.value.trim();if(!liveHost||!value||selectedCompany)return;const current=suggestionEpoch;
  const search=async()=>{debounce=null;if(current!==suggestionEpoch)return;try{if(!catalog||Date.now()-catalogAt>=3600000)notify('Cargando empresas…');const rows=await getCatalog();if(current!==suggestionEpoch||query.value.trim()!==value||document.activeElement!==query)return;displayMatches(rows,value);}catch(e){if(current===suggestionEpoch)notify(e.message||'No se pudieron cargar las empresas.');}};
  if(catalog&&Date.now()-catalogAt<3600000)search();else debounce=setTimeout(search,220);
 }
 query.addEventListener('input',()=>{invalidate(0);notify('');scheduleSuggestions();});
 query.addEventListener('focus',()=>{if(!selectedCompany)scheduleSuggestions();});
 query.addEventListener('blur',()=>{closeSuggestions();});
 query.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!suggestions.hidden||debounce!==null||catalogPending)){e.preventDefault();closeSuggestions();return;}if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(matches.length){e.preventDefault();mark(highlight<0?(e.key==='ArrowDown'?0:matches.length-1):(highlight+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length);}else if(!selectedCompany){e.preventDefault();scheduleSuggestions();}return;}if(e.key==='Enter'&&matches.length){e.preventDefault();selectMatch(matches[highlight<0?0:highlight]);}});
 reports.addEventListener('change',()=>{invalidate(2);notify('');});if(startSelect)startSelect.addEventListener('change',()=>{invalidate(2);notify('');});
 apply.addEventListener('click',()=>{if(busy)return;if(entry){const selected=entry,owner=entryUser;run(async current=>{const a=await auth();if(!current())return;if(a.id!==owner){invalidate(0);notify('La sesión cambió. Vuelve a consultar.');return;}if(applyEntry(selected,true)){resetEntry();sync();}});return;}
  const cik=selectedCompany?.cik,report=reportList.find(r=>r.accession===reports.value),first=startSelect&&reportList.find(r=>r.accession===startSelect.value);if(!quota||quota.remaining<=0||!cik||!report||(startSelect&&(!first||first.end>=report.end)))return;invalidate(2);quotaSeq++;run(async current=>{const {data,id}=await call({action:'import',cik,accession:report.accession,calculator:mode,...(first?{startAccession:first.accession}:{})});if(!current())return;
   if(data.calculator!==mode||data.report?.accession!==report.accession||data.report?.end!==report.end||data.report?.filed!==report.filed||String(data.report?.cik).replace(/^0+/,'')!==cik.replace(/^0+/,'')||data.report?.url!==report.url||data.unit!=='USD'||data.scale!=='millones'||!data.fields||typeof data.company!=='string')throw Error('Identidad, período o unidad no confirmados.');
   if(first&&(data.metric!=='Ingresos'||data.startReport?.accession!==first.accession||data.startReport?.end!==first.end||data.startReport?.filed!==first.filed||data.startReport?.url!==first.url||String(data.startReport?.cik).replace(/^0+/,'')!==cik.replace(/^0+/,'')))throw Error('Ejercicio inicial no confirmado.');
   const verified={};for(const k of fields){const f=data.fields[k],r=k==='initial'?first:report,returned=k==='initial'?data.startReport:data.report;verified[k]=omitted(k,f,r)&&!returned.amendments?.length?f:f?.state==='imported'&&Number.isFinite(f.value)&&f.value===f.original&&f.unit==='USD'&&f.scale==='millones'&&f.accession===r.accession&&f.end===r.end&&f.source===r.url&&!r.amendments?.length&&!returned.amendments?.length?f:{state:'review',value:null,reason:f?.state==='review'?String(f.reason||'Revisar informe'):'Procedencia no confirmada.',hints:f?.state==='review'&&Array.isArray(f.hints)?f.hints.slice(0,5).filter(h=>typeof h?.label==='string').map(h=>({label:h.label.slice(0,160)})):[]};}
   entry={...data,fields:verified,live:true};entryUser=id;if(mode==='working-capital'&&countFields(entry))storeWCHistory(entry,id,cik,selectedCompany?.name||entry.company);result.hidden=false;result.append(create('strong',data.company+' · '+(first?first.end+' – ':'')+report.end+' · USD millones'));
   const list=create('ul');for(const k of fields)list.append(create('li',labels[k]+': '+(verified[k].state==='imported'?number.format(verified[k].value):omitted(k,verified[k],report)?'No reportado · omitido':'Pendiente · '+verified[k].reason)));result.append(list);if(!countFields(entry))throw Error('No se encontraron cifras compatibles. Tus datos se conservan.');
  });
 });
 document.addEventListener('input',e=>{if([...contextKeys,...fields].includes(e.target.id))invalidate(2);});
 document.addEventListener('change',e=>{if(contextKeys.includes(e.target.id))invalidate(2);});
 document.addEventListener('ai-calc-data-replaced',()=>invalidate(2));
// Only the authenticated preview can retrieve historical data. Cache is in-memory,
// scoped to the authenticated owner and the exact verified SEC issuer.
 const normCik=x=>String(x||'').replace(/^0+/,'');
 function verifiedWCReport(r,cik){
  return r&&r.form==='10-K'&&normCik(r.cik)===normCik(cik)&&/^\d{10}-\d{2}-\d{6}$/.test(r.accession||'')&&validDate(r.end)&&validDate(r.filed)&&r.filed>=r.end&&Array.isArray(r.amendments)&&r.amendments.length===0&&secLink(r.url)&&r.url.startsWith('https://www.sec.gov/Archives/edgar/data/'+normCik(cik)+'/'+r.accession.replace(/-/g,'')+'/');
 }
 function wcField(f,r){return f?.state==='imported'&&Number.isFinite(f.value)&&f.value>=0&&f.original===f.value&&f.unit==='USD'&&f.scale==='millones'&&f.accession===r.accession&&f.end===r.end&&f.source===r.url&&typeof f.tag==='string'&&f.tag.trim()?f.value:null;}
 function storeWCHistory(data,id,cik,alias,save=true){
  if(mode!=='working-capital'||id!==sessionUser||data.calculator!==mode||data.unit!=='USD'||data.scale!=='millones'||typeof data.company!=='string')return;
  const rows=new Map(),history=Array.isArray(data.history)?data.history.slice(0,10):[];
  for(const row of history){
   const r=row?.report;if(row?.calculator!==mode||row.company!==data.company||row.unit!=='USD'||row.scale!=='millones'||!verifiedWCReport(r,cik)||!row.fields)continue;
   const year=Number(r.end.slice(0,4));if(rows.has(year))continue;
   const vals=Object.fromEntries(fields.map(k=>[k,omitted(k,row.fields[k],r)?0:wcField(row.fields[k],r)]));
   if(!Object.values(vals).some(v=>v!==null))continue;
   const cost=validDate(row.cost?.start)&&row.cost.start===row.fields.sales?.start&&vals.sales!==null?wcField(row.cost,r):null;
   rows.set(year,{year,...vals,cost,source:r.url,origin:'SEC EDGAR · 10-K '+year+(omitted('deferredRevenue',row.fields.deferredRevenue,r)?' · ingresos diferidos no reportados (omitidos)':''),issuer:normCik(cik)});
  }
  if(rows.size){wcCache={owner:id,cik:normCik(cik),aliases:new Set([normal(data.company),normal(alias),...(selectedCompany&&normCik(selectedCompany.cik)===normCik(cik)?[normal(selectedCompany.name),normal(selectedCompany.ticker)]:[]),...(normCik(cik)==='320193'?['apple','aapl']:[])]),rows};if(save)try{sessionStorage.setItem(wcStorageKey,JSON.stringify({owner:id,cik:normCik(cik),alias,storedAt:Date.now(),data:{calculator:mode,company:data.company,unit:data.unit,scale:data.scale,history}}));}catch{}}
 }
 function restoreWCHistory(id){
  if(wcCache?.owner===id)return;
  try{const raw=sessionStorage.getItem(wcStorageKey);if(!raw)return;const saved=JSON.parse(raw);
   if(saved.owner!==id||!/^\d{1,10}$/.test(saved.cik)||!Number.isFinite(saved.storedAt)||Date.now()-saved.storedAt>8*3600000||saved.storedAt>Date.now()||typeof saved.alias!=='string'){clearWCCache();return;}
   storeWCHistory(saved.data,id,saved.cik,saved.alias,false);
  }catch{clearWCCache();}
 }
 if(mode==='working-capital'&&liveHost)window.AIWorkingCapitalHistory={
  async period(company,year,currency,scale){
   if(currency!=='USD'||scale!=='millones')throw Error('La importación SEC requiere USD en millones. Usa los datos manuales para otras unidades.');
   if(wcPending||busy)throw Error('Hay una consulta en curso. Intenta nuevamente al finalizar.');
   wcPending=true;
   try{
    const a=await auth(),name=normal(company);restoreWCHistory(a.id);
    if(wcCache?.owner===a.id&&wcCache.aliases.has(name)){
     const row=wcCache.rows.get(year);if(!row)throw Error('Ese período no está disponible en los informes recuperados. Puedes añadirlo manualmente.');
     return {...row};
    }
    let cik;
    if(selectedCompany&&[normal(selectedCompany.name),normal(selectedCompany.ticker)].includes(name))cik=selectedCompany.cik;
    else if(active&&normal(active.company)===name)cik=String(active.report.cik).padStart(10,'0');
    else if(['apple','aapl'].includes(name))cik='0000320193'; // Identidad del ejemplo aprobado.
    else{const catalog=await getCatalog(),matches=catalog.filter(r=>r.nt===name||r.nn===name);if(matches.length!==1)throw Error('Selecciona la empresa exacta en Importar SEC o escribe su ticker o nombre oficial.');cik=matches[0].cik;}
    if(wcCache?.owner===a.id&&wcCache.cik===normCik(cik)){
     const row=wcCache.rows.get(year);if(!row)throw Error('Ese período no está entre los informes recuperados. Puedes añadirlo manualmente.');return {...row};
    }
    const {data:status,id:statusOwner}=await call({action:'status'});
    if(statusOwner!==a.id||sessionUser!==a.id)throw Error('La sesión cambió. Vuelve a acceder.');
    if(validQuota(status.quota)&&status.quota.remaining===0)throw Error('No hay datos históricos de esta empresa guardados en esta pestaña y el cupo SEC de hoy ya se utilizó. El ejemplo Apple 2020–2025 sigue disponible; para otra empresa usa Añadir manualmente o una nueva importación cuando se renueve el cupo.');
    const {data:listing,id:owner}=await call({action:'reports',cik});
    if(owner!==a.id||sessionUser!==a.id||normCik(listing.cik)!==normCik(cik))throw Error('Identidad o sesión no confirmadas.');
    const matches=(listing.reports||[]).filter(r=>verifiedWCReport(r,cik)&&Number(r.end.slice(0,4))===year);
    if(matches.length!==1)throw Error('No hay un 10-K anual compatible y único para ese período.');
    const target=matches[0],{data,id}=await call({action:'import',cik,accession:target.accession,calculator:mode});
    if(id!==a.id||sessionUser!==a.id||data.report?.accession!==target.accession||data.report?.end!==target.end||data.report?.url!==target.url||!verifiedWCReport(data.report,cik))throw Error('Identidad, sesión o período no confirmados.');
    storeWCHistory(data,id,cik,company);
    const row=wcCache?.owner===id&&wcCache.cik===normCik(cik)?wcCache.rows.get(year):null;
    if(!row)throw Error('No se recuperaron partidas compatibles para ese período. Añádelo manualmente.');
    return {...row};
   }finally{wcPending=false;}
  },
  snapshot(company,year,values){if(!wcCache||wcCache.owner!==sessionUser||!wcCache.aliases.has(normal(company)))return null;const r=wcCache.rows.get(year);return r&&fields.every((k,i)=>r[k]!==null&&r[k]===values[i])?{...r}:null;}
 };
 window.addEventListener('storage',e=>{if(e.key==='ai-session-preview-v1'||e.key===null){clearWCCache();quotaSeq++;setQuota(null);clearCatalog();invalidate(0);query.value='';}});
})();
