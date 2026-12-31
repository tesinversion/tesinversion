/* Homepage quick estimate shares the exact calculator engine. No storage or data transfer. */
(()=>{'use strict';const $=id=>document.getElementById(id),ids=['home-per-eps','home-per-multiple','home-per-growth'];
if(!window.AIPER||!$(ids[0]))return;
const read=id=>$(id).value.trim()===''?NaN:Number($(id).value);
const format=AIPER.formatAmount;
function update(){const eps=read(ids[0]),multiple=read(ids[1]),rate=read(ids[2]);
 $('home-per-today').textContent=format(AIPER.evaluate(NaN,eps,multiple).estimatedPrice);
 $('home-per-future').textContent=format(AIPER.evaluate(NaN,AIPER.projectEPS(eps,rate,5),multiple).estimatedPrice);
}
ids.forEach(id=>$(id).addEventListener('input',update));update();
})();