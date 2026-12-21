class CapexAnalysis extends HTMLElement {
 connectedCallback(){
  if(this.shadowRoot)return;
  const root=this.attachShadow({mode:'open'});
  const scan=this.hasAttribute('period');
  root.innerHTML=`<style>
 :host{display:block;margin:20px 0;color:#182956;font:16px/1.5 system-ui,sans-serif}
 *{box-sizing:border-box}details{background:white;border:1px solid #dce4f2;border-radius:18px;padding:18px}
 summary{cursor:pointer;font-weight:700}p,small{color:#465a76;font-size:14px}
 .fields,.results{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px;margin:14px 0}
 label{font-size:14px;font-weight:600}input,select{font:inherit;font-size:16px;color:inherit;background:#fff;border:1px solid #a2b2ca;border-radius:9px;padding:10px;display:block;width:100%;margin-top:5px}
 input[type=checkbox]{display:inline;width:18px;height:18px;vertical-align:middle;accent-color:#2357cc}
 .results div{background:#f1f6ff;padding:12px;border-radius:12px;overflow-wrap:anywhere}
 strong{display:block;font-size:20px}button{font:inherit;color:#1748a7;background:none;border:0;cursor:pointer;text-decoration:underline;padding:8px 0}
 [hidden]{display:none}
 </style><details><summary>CAPEX de mantenimiento y crecimiento</summary>
 <p id="period"></p>
 <div class="fields"><label>Escala en USD<select id="scale"><option value="1">Dólares</option><option value="1000">Miles</option><option value="1000000">Millones</option></select></label>
 <label>CAPEX total<input id="total" type="number" min="0" step="any" inputmode="decimal"></label></div>
 <label><input type="checkbox" id="split"> La empresa informa mantenimiento y crecimiento por separado</label>
 <div class="fields" id="parts" hidden><label>Mantenimiento reportado<input type="number" id="maintenance" min="0" step="any" inputmode="decimal"></label><label>Crecimiento reportado<input type="number" id="growth" min="0" step="any" inputmode="decimal"></label></div>
 <div id="estimate"><div class="fields"><label>Depreciación y amortización del flujo de caja operativo<input type="number" id="da" min="0" step="any" inputmode="decimal"></label></div>
 <small>Si no hay desglose, se selecciona automáticamente el menor entre CAPEX total y D&A. El mantenimiento y crecimiento resultantes son estimaciones.</small></div>
 <div aria-live="polite"><div class="results"></div><p id="reason"></p></div>
 <button type="button">Restablecer cifras</button></details>`;
  const el=id=>root.getElementById(id);
  el('period').textContent=(scan?this.getAttribute('ticker')+' · Cierre '+this.getAttribute('period')+'. ':'')+'Usa importes positivos del mismo ejercicio y en la misma escala. El desglose entre tangibles e intangibles forma parte del total.';
  if(scan){
   el('scale').value='1000000';el('scale').disabled=true;
  }
  const messages={
   invalid:'Revisa los importes. Usa cifras positivas o cero.',
   missing:'Introduce el CAPEX total del ejercicio.',
   incomplete:'Completa las dos partidas reportadas.',
   conflict:'El desglose no coincide con el total. Revisa las cifras y la escala.',
   fallback:'Sin D&A verificable se conserva el CAPEX reportado. El desglose queda pendiente.',
   reported:'Usamos el mantenimiento informado por la empresa.',
   
   proxy:'Estimación automática: menor entre CAPEX total y D&A. La diferencia frente al total es crecimiento estimado.'
  };
  function update(){
   const split=el('split').checked,scale=Number(el('scale').value);
   el('parts').hidden=!split;el('estimate').hidden=split;
   const read=id=>el(id).validity.badInput?NaN:el(id).value===''?null:el(id).valueAsNumber;
   const r=window.allocateCapex({total:read('total'),scale,reportedSplit:split,...(split?{maintenance:read('maintenance'),growth:read('growth')}:{da:read('da')})});
   const results=root.querySelector('.results');results.replaceChildren();
   const suffix=scale===1?' USD':scale===1000?' mil USD':' M USD';
   const add=(name,value)=>{const card=document.createElement('div'),n=document.createElement('strong');card.append(name,n);n.textContent=value.toLocaleString('es-ES',{maximumFractionDigits:8})+suffix;results.append(card)};
   if(r.selected!=null){
    add('CAPEX total',r.total);
    if(r.maintenance!=null){
     add(r.method==='proxy'?'Mantenimiento estimado':'Mantenimiento reportado',r.maintenance);
     add(r.method==='proxy'?'Crecimiento estimado':'Crecimiento reportado',r.growth);
    }
    add('CAPEX para el cálculo del FCF',r.selected);
   }
   el('reason').textContent=messages[r.method];
  }
  const reset=()=>{for(const id of ['total','da','maintenance','growth'])el(id).value=this.getAttribute(id)??'';
   el('split').checked=this.hasAttribute('reported-split')||(el('maintenance').value!==''&&el('growth').value!=='');
   update()};
  root.querySelector('button').onclick=reset;
  root.addEventListener('input',update);reset();
 }
}
customElements.define('ai-capex',CapexAnalysis);
