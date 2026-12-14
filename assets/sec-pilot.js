/* Private-preview pilot: real EDGAR snapshot, no live request from browser. */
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
 function sourceTag(){const tag=document.querySelector('.intro .tag');if(tag&&active)tag.textContent=edited.size?'Datos SEC históricos + manuales · editables':'Datos SEC históricos · editables';}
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
 $('secApply').addEventListener('click',()=>{
  if(!chosen)return;const entry=chosen[mode];if(!fields.every(k=>$(k)&&Object.hasOwn(entry.fields,k)))return;
  if(!countFields(entry)){notify('No se encontraron cifras compatibles. Se conservan tus datos actuales.');return;}
  if(active&&!window.confirm('¿Reemplazar las cifras actuales por el informe seleccionado? Puedes deshacer la importación.'))return;
  cancelPendingCSV();previous={values:Object.fromEntries([...contextKeys,...fields].map(k=>[k,$(k).value])),source:active,edited:[...edited],tag:document.querySelector('.tag')?.textContent};
  $('secUndo').hidden=false;
  // Explicit apply replaces all numerical fields, never leaves mixed sample values.
  $('company').value=entry.company;$('period').value='FY';$('year').value=entry.report.end.slice(0,4);$('currency').value='USD';$('scale').value=mode==='roic'?'m':'millones';
  for(const k of fields)$(k).value=entry.fields[k].state==='imported'?String(entry.fields[k].value):'';
  active=entry;edited.clear();$('secSources').open=false;calc();renderFields();
  notify('');$('secJump').hidden=false; $('secJump').focus();
 });
 $('secJump').addEventListener('click',()=>{const k=fields.find(k=>$(k).value.trim()==='')||fields[0];$(k).scrollIntoView({block:'center'});$(k).focus({preventScroll:true});});
 $('secUndo').addEventListener('click',()=>{if(!previous)return;const old=previous;cancelPendingCSV();clearSource('Importación deshecha.');for(const [k,v] of Object.entries(old.values))$(k).value=v;active=old.source;edited=new Set(old.edited||[]);const tag=document.querySelector('.tag');if(tag&&old.tag)tag.textContent=old.tag;calc();renderFields();notify('Cifras anteriores restauradas.');});
 document.addEventListener('input',e=>{
  if(!active)return;
  if(['company','year','period','currency','scale'].includes(e.target.id)){clearSource('Cambió el contexto: las cifras son manuales. Verifica empresa, período y unidades.');const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos manuales · revisar';}
  else if(fields.includes(e.target.id)){edited.add(e.target.id);renderFields();}
 });
 document.addEventListener('change',e=>{if(active&&['company','year','period','currency','scale'].includes(e.target.id)){clearSource('Cambió el contexto: verifica las cifras manualmente.');const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos manuales · revisar';}});
 document.addEventListener('ai-calc-data-replaced',e=>{clearSource('Importación SEC anterior descartada.');const tag=document.querySelector('.tag');if(tag)tag.textContent=e.detail==='reset'?'Datos de ejemplo · editable':e.detail==='csv'?'Datos CSV · editables':'Datos manuales · editables';});
})();
