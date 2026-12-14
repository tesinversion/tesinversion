/* Private-preview pilot: historical snapshot and separately authorized live EDGAR requests. */
(()=>{'use strict';
 const host=location.hostname;
 if(!['localhost','127.0.0.1','deploy-preview-7--fabulous-tulumba-30323b.netlify.app','test-f06-integracion-imagenes-20261210--fabulous-tulumba-30323b.netlify.app'].includes(host))return;
 const $=id=>document.getElementById(id),tab=$('secTab'),panel=$('secBox');
 if(!tab||!panel)return;
 const mode=panel.dataset.calculator,fields=mode==='roic'?['ebit','tax','equity','short','long','invest']:['revenue','ebit','da'];
 const labels={ebit:'EBIT',tax:'Tasa impositiva efectiva',equity:'Patrimonio',short:'Deuda corriente',long:'Deuda no corriente',leaseShort:'Arrendamientos operativos corrientes',leaseLong:'Arrendamientos operativos no corrientes',invest:'Valores negociables CP',cash:'Efectivo',revenue:'Ingresos',da:'Depreciación y amortización'};
 const number=new Intl.NumberFormat('es-ES',{maximumFractionDigits:6});
 let snapshot=null,active=null,chosen=null,loading=false,previous=null,edited=new Set();
 const secLink=url=>typeof url==='string'&&/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/[A-Za-z0-9_.-]+\.htm[l]?$/.test(url);
 function cancelPendingCSV(){if(typeof csvRevision==='number')csvRevision++;}
 function sourceTag(){const tag=document.querySelector('.intro .tag');if(tag&&active)tag.textContent=(active.live?'Datos SEC dinámicos':'Datos SEC históricos')+(edited.size?' + manuales':'')+' · editables';}
 const contextKeys=['company','period','year','currency','scale'];
 const countFields=entry=>fields.filter(k=>entry.fields[k].state==='imported'&&Number.isFinite(entry.fields[k].value)).length;
 const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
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
    const source=create('small','Original: '+number.format(field.original)+' · '+field.tag+' · Cierre: '+field.end+' · '+field.unit+' '+field.scale);row.append(source);
    if(secLink(field.source)){const a=create('a','Informe original 10-K');a.href=field.source;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}
    const restore=create('button','Restaurar original','secondary ai-sec-restore');restore.type='button';restore.dataset.field=k;restore.disabled=matches;
    restore.addEventListener('click',()=>{cancelPendingCSV();input.value=String(field.original);edited.delete(k);calc();renderFields();});row.append(restore);
   if(field.reason)row.append(create('small',field.reason));}else if(field.reason){row.append(create('small',field.reason));if(field.suggestion){const b=create('button','Usar aproximación: '+number.format(field.suggestion.value),'secondary');b.type='button';b.addEventListener('click',()=>{cancelPendingCSV();input.value=String(field.suggestion.value);edited.add(k);calc();renderFields();});row.append(create('small',field.suggestion.description),b);}}
   $('secFields').append(row);
  }
  refreshSummary();sourceTag();
 }
 function selectMatches(){
  if(!snapshot)return;const q=normalize($('secQuery').value);
  const matches=snapshot.companies.filter(c=>q&&(normalize(c.ticker).includes(q)||normalize(c[mode].company).includes(q)));
  const sel=$('secCompany');sel.replaceChildren(create('option','Selecciona una empresa'));sel.firstChild.value='';
  for(const c of matches){const o=create('option',c.ticker+' · '+c[mode].company);o.value=c.ticker;sel.append(o);}
  chosen=null;$('secApply').disabled=true;$('secReport').textContent='';
  if(matches.length===1){sel.value=matches[0].ticker;selectCompany();}
  else notify(matches.length?matches.length+' coincidencias. Selecciona la empresa.':q?'No está disponible en este piloto. Puedes introducir los datos manualmente.':'Escribe un nombre o ticker.');
 }
 function selectCompany(){
  chosen=snapshot?.companies.find(c=>c.ticker===$('secCompany').value)||null;
  $('secApply').disabled=!chosen;$('secReport').replaceChildren();
  if(!chosen)return;
  const r=chosen[mode].report,link=create('a','Ver informe 10-K original');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
  $('secReport').append(create('span','Cierre fiscal: '+r.end+' · USD millones. '),link);
  notify('');
 }
 async function load(){
  if(snapshot||loading)return;loading=true;
  try{const r=await fetch('/data/sec-pilot-snapshot.json',{cache:'no-store'});if(!r.ok)throw Error();snapshot=await r.json();
  if(!Array.isArray(snapshot.companies))throw Error('Piloto inválido');
  // Adaptar únicamente el piloto ROIC de FY2025. Conservar snapshot original para los demás módulos.
  if(mode==='roic')for(const company of snapshot.companies){
   const entry=company.roic, f=entry.fields;
   if(f.tax?.state==='review')f.tax={...f.tax,reason:'Introduce la tasa efectiva publicada para este ejercicio.'};
   if(company.ticker==='MSFT'&&entry.report.end==='2025-06-30'&&f.short.value===6171&&f.long.value===83152){
    f.short={...f.short,value:2999,original:2999,tag:'10-K balance y nota 11 (deuda)',reason:'Deuda CP 0 + vencimientos de deuda LP 2.999; sin arrendamientos.'};
    f.long={...f.long,value:40152,original:40152,tag:'10-K balance y nota 11 (deuda)',reason:'Deuda LP reportada; sin arrendamientos.'};
   }else for(const k of ['short','long'])f[k]={state:'review',value:null,reason:'Confirmar deuda financiera y excluir todos los arrendamientos en las notas.'};
   if(f.invest.tag!=='MarketableSecuritiesCurrent')f.invest={state:'review',value:null,reason:'Verificar exclusivamente valores negociables CP; la partida amplia de inversiones puede contener derivados u otros activos.'};
  }
  // Reject invalid provenance rather than retaining stale or incompatible values.
  for(const company of snapshot.companies){const entry=company[mode];if(!entry?.report||!secLink(entry.report.url)||!entry.fields)throw Error('Informe inválido');for(const k of fields){const f=entry.fields[k];if(!f||f.state==='imported'&&(!Number.isFinite(f.value)||f.value!==f.original||f.unit!=='USD'||f.scale!=='millones'||f.accession!==entry.report.accession||f.end!==entry.report.end||f.source!==entry.report.url||entry.report.amendments?.length))entry.fields[k]={state:'review',value:null,reason:'Origen o período no confirmado; revisar el 10-K.'};}}
  selectMatches();}
  catch{snapshot=null;chosen=null;$('secApply').disabled=true;notify('No se pudo cargar el piloto. Manual y CSV siguen disponibles.');}
  finally{loading=false;}
 }
 function show(){panel.hidden=false;AICalcCommon.setCSVMode($,false);$('manualTab').classList.remove('active');$('manualTab').setAttribute('aria-pressed','false');tab.classList.add('active');tab.setAttribute('aria-pressed','true');load();}
 function hide(){panel.hidden=true;tab.classList.remove('active');tab.setAttribute('aria-pressed','false');}
 tab.hidden=false;tab.addEventListener('click',show);
 $('manualTab').addEventListener('click',hide);$('importTab').addEventListener('click',hide);
 $('secQuery').addEventListener('input',selectMatches);$('secCompany').addEventListener('change',selectCompany);
 function applyEntry(entry,forceConfirm=false){
  if(!entry||!fields.every(k=>$(k)&&Object.hasOwn(entry.fields,k)))return;
  if(!countFields(entry)){notify('No se encontraron cifras compatibles. Se conservan tus datos actuales.');return;}
  if((active||forceConfirm)&&!window.confirm('¿Reemplazar las cifras actuales por el informe seleccionado? Puedes deshacer la importación.'))return;
  cancelPendingCSV();previous={values:Object.fromEntries([...contextKeys,...fields].map(k=>[k,$(k).value])),source:active,edited:[...edited],tag:document.querySelector('.tag')?.textContent};
  $('secUndo').hidden=false;
  // Explicit apply replaces all numerical fields, never leaves mixed sample values.
  $('company').value=entry.company;$('period').value='FY';$('year').value=entry.report.end.slice(0,4);$('currency').value='USD';$('scale').value=mode==='roic'?'m':'millones';
  for(const k of fields)$(k).value=entry.fields[k].state==='imported'?String(entry.fields[k].value):'';
  active=entry;edited.clear();$('secSources').open=false;calc();renderFields();
  notify('');$('secJump').hidden=false; $('secJump').focus();
 }
 $('secApply').addEventListener('click',()=>{if(chosen)applyEntry(chosen[mode]);});
 $('secJump').addEventListener('click',()=>{const k=fields.find(k=>$(k).value.trim()==='')||fields[0];$(k).scrollIntoView({block:'center'});$(k).focus({preventScroll:true});});
 $('secUndo').addEventListener('click',()=>{if(!previous)return;const old=previous;cancelPendingCSV();clearSource('Importación deshecha.');for(const [k,v] of Object.entries(old.values))$(k).value=v;active=old.source;edited=new Set(old.edited||[]);const tag=document.querySelector('.tag');if(tag&&old.tag)tag.textContent=old.tag;calc();renderFields();notify('Cifras anteriores restauradas.');});
 document.addEventListener('input',e=>{
  if(!active)return;
  if(['company','year','period','currency','scale'].includes(e.target.id)){clearSource('Cambió el contexto: las cifras son manuales. Verifica empresa, período y unidades.');const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos manuales · revisar';}
  else if(fields.includes(e.target.id)){edited.add(e.target.id);renderFields();}
 });
 document.addEventListener('change',e=>{if(active&&['company','year','period','currency','scale'].includes(e.target.id)){clearSource('Cambió el contexto: verifica las cifras manualmente.');const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos manuales · revisar';}});
 document.addEventListener('ai-calc-data-replaced',e=>{clearSource('Importación SEC anterior descartada.');const tag=document.querySelector('.tag');if(tag)tag.textContent=e.detail==='reset'?'Datos de ejemplo · editable':e.detail==='csv'?'Datos CSV · editables':'Datos manuales · editables';});
 // Explicit, on-demand live access. Historical controls remain independent.
 if(host==='deploy-preview-7--fabulous-tulumba-30323b.netlify.app'&&location.protocol==='https:'){
  const box=create('details',undefined,'ai-sec-sources');box.id='secLive';
  const summary=create('summary','Consultar SEC en vivo · piloto privado');
  const note=create('p','Busca una empresa y selecciona un 10-K anual en USD. Solo se aplican los datos cuando lo confirmas.');
  const status=create('p','', 'ai-sec-pilot-note');status.id='secLiveStatus';status.setAttribute('role','status');
  function field(tag,id,label){const l=create('label',label),el=create(tag);l.htmlFor=id;el.id=id;box.append(l,el);return el;}
  function button(id,label){const b=create('button',label,'secondary');b.id=id;b.type='button';box.append(b);return b;}
  box.append(summary,note);const query=field('input','secLiveQuery','Empresa o ticker');query.type='search';query.maxLength=100;query.autocomplete='off';
  const search=button('secLiveSearch','Buscar en SEC');const companies=field('select','secLiveCompany','Empresa encontrada');
  const reportsButton=button('secLiveReports','Consultar informes');const reports=field('select','secLiveReport','Informe anual original');
  const read=button('secLiveRead','Consultar cifras');const result=create('div');result.id='secLivePreview';box.append(result);
  const apply=button('secLiveApply','Aplicar cifras consultadas');box.append(status);panel.append(box);
  let epoch=0,busy=false,companyList=[],reportList=[],entry=null,client=null,unsubscribe=null,entryUser=null;
  const tell=s=>{status.textContent=s;};
  function options(select,items,placeholder,value,label){select.replaceChildren(create('option',placeholder));select.firstChild.value='';for(const item of items){const o=create('option',label(item));o.value=value(item);select.append(o);}}
  function sync(){search.disabled=busy||!query.value.trim();reportsButton.disabled=busy||!companies.value;read.disabled=busy||!reports.value;apply.disabled=busy||!entry||!countFields(entry);}
  function resetEntry(){entry=null;entryUser=null;result.replaceChildren();}
  function invalidate(level){epoch++;busy=false;resetEntry();if(level<=1){reportList=[];options(reports,[],'Selecciona informe',x=>x.accession,x=>x.end);}if(level===0){companyList=[];options(companies,[],'Selecciona empresa',x=>x.cik,x=>x.name);}sync();}
  invalidate(0);
  async function auth(){
   if(!window.AIAccountSession)throw Error('Inicia sesión para consultar SEC.');
   if(!client){client=await window.AIAccountSession.getClient();if(!unsubscribe){const sub=client.auth.onAuthStateChange(e=>{if(e==='SIGNED_OUT'){invalidate(0);tell('Sesión cerrada. Tus cifras se conservan.');}});unsubscribe=sub.data.subscription;}}
   const {data,error}=await client.auth.getSession();if(error||!data.session?.access_token||!data.session?.user?.id)throw Error('Inicia sesión para consultar SEC.');
   return {token:data.session.access_token,id:data.session.user.id};
  }
  async function call(params){
   const a=await auth();
   const res=await fetch('/api/sec-account?'+new URLSearchParams(params),{headers:{Authorization:'Bearer '+a.token},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(25000)});
   const data=await res.json();if(!res.ok){const messages={401:'Sesión vencida. Vuelve a iniciar sesión.',403:'Esta cuenta no está autorizada para el piloto.',429:'Cupo o concurrencia de SEC: intenta más tarde.',503:'Consulta dinámica no disponible. Puedes usar los datos históricos, manual o CSV.'};throw Error(messages[res.status]||'No se pudo completar la consulta.');}
   return {data,id:a.id};
  }
  async function run(params,done){const current=++epoch;busy=true;sync();tell('Consultando…');try{const x=await call(params);if(current!==epoch)return;done(x);tell('');}catch(e){if(current===epoch)tell(e.message||'Consulta no disponible. Tus cifras se conservan.');}finally{if(current===epoch){busy=false;sync();}}}
  query.addEventListener('input',()=>{invalidate(0);tell('');});
  companies.addEventListener('change',()=>invalidate(1));reports.addEventListener('change',()=>invalidate(2));
  search.addEventListener('click',()=>{invalidate(0);run({action:'search',q:query.value.trim()},({data})=>{companyList=Array.isArray(data.companies)?data.companies:[];options(companies,companyList,'Selecciona empresa',x=>x.cik,x=>x.ticker+' · '+x.name);if(companyList.length===1)companies.value=companyList[0].cik;if(!companyList.length)result.textContent='No se encontraron coincidencias.';});});
  reportsButton.addEventListener('click',()=>{const cik=companies.value;invalidate(1);run({action:'reports',cik},({data})=>{if(String(data.cik)!==cik)throw Error('Identidad no confirmada.');reportList=(data.reports||[]).filter(r=>r.form==='10-K'&&secLink(r.url));options(reports,reportList,'Selecciona informe',r=>r.accession,r=>r.end+' · 10-K'+(r.amendments?.length?' · revisar enmienda':''));if(reportList.length===1)reports.value=reportList[0].accession;if(!reportList.length)result.textContent='No hay informes 10-K compatibles.';});});
  read.addEventListener('click',()=>{const cik=companies.value,report=reportList.find(r=>r.accession===reports.value);if(!report)return;invalidate(2);run({action:'import',cik,accession:report.accession,calculator:mode},({data,id})=>{
   if(data.calculator!==mode||data.report?.accession!==report.accession||data.report?.end!==report.end||String(data.report?.cik).replace(/^0+/,'')!==cik.replace(/^0+/,'')||data.report?.url!==report.url||data.unit!=='USD'||data.scale!=='millones'||!data.fields||typeof data.company!=='string')throw Error('Identidad, período o unidad no confirmados.');
   const verified={};for(const k of fields){const f=data.fields[k];verified[k]=f?.state==='imported'&&Number.isFinite(f.value)&&f.value===f.original&&f.unit==='USD'&&f.scale==='millones'&&f.accession===report.accession&&f.end===report.end&&f.source===report.url&&!report.amendments?.length?f:{state:'review',value:null,reason:f?.state==='review'?String(f.reason||'Revisar informe'):'Procedencia no confirmada.'};}
   entry={...data,fields:verified,live:true};entryUser=id;result.append(create('strong',data.company+' · '+report.end+' · USD millones'));
   const link=create('a','Ver 10-K original');link.href=report.url;link.target='_blank';link.rel='noopener noreferrer';result.append(create('p'),link);
   const list=create('ul');for(const k of fields)list.append(create('li',labels[k]+': '+(verified[k].state==='imported'?number.format(verified[k].value):'Pendiente · '+verified[k].reason)));result.append(list);
  });});
  apply.addEventListener('click',async()=>{if(!entry||busy)return;const current=epoch,selected=entry,owner=entryUser;busy=true;sync();try{const a=await auth();if(current!==epoch||a.id!==owner){invalidate(0);tell('La sesión cambió. Vuelve a consultar.');return;}applyEntry(selected,true);}catch(e){tell('No se pudo comprobar la sesión. Tus cifras se conservan.');}finally{if(current===epoch){busy=false;sync();}}});
  // Switching inputs or restoring/importing other data invalidates any pending live result.
  document.addEventListener('input',e=>{if([...contextKeys,...fields].includes(e.target.id))invalidate(2);});
  document.addEventListener('change',e=>{if(contextKeys.includes(e.target.id))invalidate(2);});
  document.addEventListener('ai-calc-data-replaced',()=>invalidate(2));
  window.addEventListener('storage',e=>{if(e.key==='ai-session-preview-v1'||e.key===null)invalidate(0);});
 }

})();
