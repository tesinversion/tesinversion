/* Alturas reales de las barras del diccionario, incluidas pantallas pequeñas. */
(() => {
 const header=document.querySelector('#app .header'),filters=document.getElementById('mobileCatNav');
 if(!header||!filters)return;
 const sync=()=>{document.documentElement.style.setProperty('--dictionary-tools-height',header.offsetHeight+'px');document.documentElement.style.setProperty('--dictionary-filter-height',filters.offsetHeight+'px');};
 if('ResizeObserver' in window){const observer=new ResizeObserver(sync);observer.observe(header);observer.observe(filters);}
 window.addEventListener('resize',sync,{passive:true});sync();
})();
