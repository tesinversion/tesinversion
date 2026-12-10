/* Private-preview pilot: real EDGAR snapshot, no live request from browser. */
(()=>{'use strict';
 const host=location.hostname;
 if(!['localhost','127.0.0.1','deploy-preview-7--fabulous-tulumba-30323b.netlify.app','test-f06-integracion-imagenes-20261210--fabulous-tulumba-30323b.netlify.app'].includes(host))return;
 const $=id=>document.getElementById(id),tab=$('secTab'),panel=$('secBox');
 if(!tab||!panel)return;
 const mode=panel.dataset.calculator,fields=mode==='roic'?['ebit','tax','equity','short','long','leaseShort','leaseLong','invest','cash']:['revenue','ebit','da'];
 const labels={ebit:'EBIT',tax:'Tasa impositiva operativa',equity:'Patrimonio',short:'Deuda corriente',long:'Deuda no corriente',leaseShort:'Arrendamientos operativos corrientes',leaseLong:'Arrendamientos operativos no corrientes',invest:'Inversiones a corto plazo',cash:'Efectivo',revenue:'Ingresos',da:'Depreciación y amortización'};
 const number=new Intl.NumberFormat('es-ES',{maximumFractionDigits:6});
 let snapshot=null,active=null,chosen=null,loading=false;
 const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 function create(tag,str,cls){const el=document.createElement(tag);if(str!==undefined)el.textContent=str;if(cls)el.className=cls;return el;}
 function notify(text){$('secStatus').textContent=text;}
 function clearSource(text){active=null;$('secFields').replaceChildren();$('secApplied').textContent=text||'No hay una importación SEC activa.';}
 function renderFields(){
  $('secFields').replaceChildren();if(!active)return;
  for(const k of fields){
   const field=active.fields[k],input=$(k),current=input.value.trim(),row=create('li',undefined,'ai-sec-field');
   row.append(create('strong',labels[k]));
   const state=current===''?'Pendiente de completar':field.state==='imported'&&Number(current)===field.original?'Importado de SEC':'Editado manualmente';
   row.append(create('span',state,'ai-sec-state'));
   if(field.state==='imported'){
    const source=create('small','Original: '+number.format(field.original)+' · '+field.tag);row.append(source);
    const restore=create('button','Restaurar original','secondary ai-sec-restore');restore.type='button';restore.dataset.field=k;restore.disabled=current!==''&&Number(current)===field.original;
    restore.addEventListener('click',()=>{input.value=String(field.original);calc();renderFields();});row.append(restore);
   }else if(field.reason)row.append(create('small',field.reason));
   $('secFields').append(row);
  }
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
  notify('Revisa la empresa y el informe. Aplicar sustituirá las cifras actuales; los campos pendientes quedarán vacíos.');
 }
 async function load(){
  if(snapshot||loading)return;loading=true;
  try{const r=await fetch('/data/sec-pilot-snapshot.json',{cache:'no-store'});if(!r.ok)throw Error();snapshot=await r.json();selectMatches();}
  catch{notify('No se pudo cargar el piloto. Manual y CSV siguen disponibles.');}
  finally{loading=false;}
 }
 function show(){panel.hidden=false;AICalcCommon.setCSVMode($,false);$('manualTab').classList.remove('active');$('manualTab').setAttribute('aria-pressed','false');tab.classList.add('active');tab.setAttribute('aria-pressed','true');load();}
 function hide(){panel.hidden=true;tab.classList.remove('active');tab.setAttribute('aria-pressed','false');}
 tab.hidden=false;tab.addEventListener('click',show);
 $('manualTab').addEventListener('click',hide);$('importTab').addEventListener('click',hide);
 $('secQuery').addEventListener('input',selectMatches);$('secCompany').addEventListener('change',selectCompany);
 $('secApply').addEventListener('click',()=>{
  if(!chosen)return;const entry=chosen[mode];if(!fields.every(k=>$(k)&&Object.hasOwn(entry.fields,k)))return;
  // Explicit apply replaces all numerical fields, never leaves mixed sample values.
  $('company').value=entry.company;$('period').value='FY';$('year').value=entry.report.end.slice(0,4);$('currency').value='USD';$('scale').value=mode==='roic'?'m':'millones';
  for(const k of fields)$(k).value=entry.fields[k].state==='imported'?String(entry.fields[k].value):'';
  active=entry;calc();renderFields();$('secApplied').textContent='Datos de '+chosen.ticker+' · cierre '+entry.report.end+'. Puedes corregir cualquier campo.';
  const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos SEC · editables';
  notify('Aplicado. Revisa las partidas pendientes y completa manualmente lo necesario.');
 });
 document.addEventListener('input',e=>{
  if(!active)return;
  if(['company','year','period','currency','scale'].includes(e.target.id)){clearSource('Cambió el contexto: las cifras son manuales. Verifica empresa, período y unidades.');const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos manuales · revisar';}
  else if(fields.includes(e.target.id))renderFields();
 });
 document.addEventListener('change',e=>{if(active&&['company','year','period','currency','scale'].includes(e.target.id)){clearSource('Cambió el contexto: verifica las cifras manualmente.');const tag=document.querySelector('.tag');if(tag)tag.textContent='Datos manuales · revisar';}});
 document.addEventListener('ai-calc-data-replaced',e=>{clearSource('Importación SEC anterior descartada.');const tag=document.querySelector('.tag');if(tag)tag.textContent=e.detail==='reset'?'Datos de ejemplo · editable':'Datos manuales / CSV · editables';});
})();
