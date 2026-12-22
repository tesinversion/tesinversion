/* Homepage quick estimate shares the exact calculator engine. No storage or data transfer. */
(()=>{'use strict';const $=id=>document.getElementById(id),ids=['home-per-eps','home-per-multiple','home-per-growth'];
if(!window.AIPER||!$(ids[0]))return;
const read=id=>$(id).value.trim()===''?NaN:Number($(id).value);
const nf=new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
const format=n=>n===null?'—':n<.005||n>=1e12?n.toExponential(4):nf.format(n);
function update(){const eps=read(ids[0]),multiple=read(ids[1]),rate=read(ids[2]);
 $('home-per-today').textContent=format(AIPER.evaluate(NaN,eps,multiple).estimatedPrice);
 $('home-per-future').textContent=format(AIPER.evaluate(NaN,AIPER.projectEPS(eps,rate,5),multiple).estimatedPrice);
}
ids.forEach(id=>$(id).addEventListener('input',update));update();
})();