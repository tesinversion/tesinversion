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
})();
