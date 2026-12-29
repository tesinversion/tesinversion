/* Controles comunes de accesibilidad; no contiene fórmulas financieras. */
(() => {
 const pick=document.getElementById('pickCsv'),file=document.getElementById('file');
 if(pick&&file)pick.addEventListener('click',()=>file.click());
 document.querySelectorAll('.field,.balance-line').forEach(row=>{
  const input=row.querySelector('input[id],select[id]'),hint=row.querySelector('small');
  if(input&&hint){hint.id=hint.id||input.id+'-ayuda';input.setAttribute('aria-describedby',hint.id);}
 });
 document.querySelectorAll('.periodrow select').forEach(s=>{
  if(s.id==='scale'&&!s.hasAttribute('aria-label')&&!document.querySelector('label[for="scale"]'))s.setAttribute('aria-label','Escala');
 });

 // Mostrar el origen de las cifras junto al resultado y conservarlo al exportar.
 const tag=document.querySelector('.intro .tag');
 const result=document.getElementById('resultados');
 const panel=document.getElementById('ai-report-panel');
 const details=document.getElementById('secSources');
 if(!tag||!result||!panel||!result.contains(panel))return;
 const origin=document.createElement('div');
 origin.id='ai-result-origin';
 const label=document.createElement('span');
 label.id='ai-origin-label';
 const report=document.querySelector('a[data-example-report]');
 const isROIC=document.getElementById('secBox')?.dataset.calculator==='roic';
 panel.before(origin);
 function syncOrigin(){
  const text=tag.textContent.trim();
  const fromSEC=details&&!details.hidden;
  const example=!fromSEC&&text.startsWith('Datos de ejemplo');
  label.textContent=fromSEC?(text.includes('+ manuales')?'Datos de la SEC con cambios manuales':'Datos de la SEC'):
   example?(isROIC?'Ejemplo con cifras ficticias':'Datos del ejemplo'):
   text.startsWith('Datos CSV')?(text.includes('+')?'CSV con cambios manuales':'Datos del archivo CSV'):
   text.includes('revisar')?'Datos manuales · Revisa el período y las unidades':'Datos manuales';
  origin.replaceChildren(label);
  if(example&&report&&!isROIC){
   const link=document.createElement('a');
   link.href=report.href;
   link.target='_blank';
   link.rel='noopener noreferrer';
   link.textContent='Ver informe 10-K ↗';
   link.setAttribute('aria-label','Ver el informe 10-K del ejemplo en una pestaña nueva');
   origin.append(link);
  }else if(fromSEC){
   const button=document.createElement('button');
   button.type='button';
   button.textContent='Ver fuentes y cifras originales';
   button.setAttribute('aria-controls','secSources');
   button.addEventListener('click',()=>{
    details.open=true;
    details.querySelector('summary')?.focus({preventScroll:true});
    details.scrollIntoView({block:'start'});
   });
   origin.append(button);
  }
 }
 const observer=new MutationObserver(syncOrigin);
 observer.observe(tag,{childList:true,subtree:true,characterData:true});
 if(details)observer.observe(details,{attributes:true,attributeFilter:['hidden']});
 syncOrigin();
})();
