// F06 fase 5: pruebas sobre el código real de las seis calculadoras.
const fs=require('node:fs');
const AICalcCommon=require('../assets/calculators-common.js');
let passed=0;
function check(label,actual,expected){
 if(typeof expected==='number'?(typeof actual!=='number'||!Number.isFinite(actual)||Math.abs(actual-expected)>1e-8*Math.max(1,Math.abs(expected))):actual!==expected)throw Error(label+': esperado '+expected+', obtenido '+actual);
 passed++;
}
function inline(name){return [...fs.readFileSync('calculadoras/'+name+'/index.html','utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('function calc(){'));}
function api(name,functions){const s=inline(name);return new Function('AICalcCommon',s.slice(0,s.indexOf('const $='))+';return {'+functions.join(',')+'}')(AICalcCommon);}
const {operatingMetrics:op}=api('ebitda',['operatingMetrics']);
let r=op(200966,83276,18616);check('EBITDA',r.ebitda,101892);check('margen EBITDA',r.ebitdaMargin,101892/200966*100);check('margen EBIT',r.ebitMargin,83276/200966*100);check('EBIT negativo',op(100,-20,10).ebitda,-10);check('ingresos cero',op(0,10,2).ebitMargin,null);check('D&A negativa',op(100,10,-2).ebitda,null);
const {netPosition:pos,compareOperatingLeases:lease}=api('posicion-financiera',['netPosition','compareOperatingLeases']);
r=pos(308,59620,35873,45719);check('deuda',r.debt,59928);check('liquidez',r.liquid,81592);check('caja neta',r.net,-21664);check('ajuste leases',lease(r,2213,22940).net,3489);check('cambio de posición',lease(r,2213,22940).changed,true);check('deuda negativa inválida',pos(-1,20,5,2).net,null);
const {netMetrics:net}=api('beneficio-neto',['netMetrics']);
r=net(200966,83276,2656,25474,0,60458);check('antes de impuestos',r.pretax,85932);check('beneficio neto',r.net,60458);check('margen neto',r.margin,60458/200966*100);check('conciliación',r.diff,0);check('beneficio fiscal',net(100,10,0,-2,0,12).net,12);check('ingresos cero',net(0,10,0,2,0,8).margin,null);
const {growthMetrics:g}=api('cagr',['growthMetrics']);
r=g(134902,200966,2023,2025);check('años',r.years,2);check('CAGR',r.cagr,((200966/134902)**.5-1)*100);check('crecimiento total',r.total,(200966/134902-1)*100);check('caída',g(100,81,2020,2022).cagr,-10);check('cero inválido',g(0,100,2020,2022).cagr,null);check('años iguales',g(100,100,2022,2022).cagr,null);
const {wcMetrics:wc}=api('working-capital',['wcMetrics']);
r=wc(5718,39777,69860,416161);check('activos comerciales',r.assets,45495);check('WC operativo',r.wc,-24365);check('WC/ventas',r.ratio,-24365/416161*100);check('WC negativo',r.band,'negative');check('ventas cero',wc(2,3,1,0).ratio,null);check('saldo inválido',wc(-1,3,1,10).wc,null);
const s=inline('roic'),dom=new Map();const doc={getElementById(id){if(!dom.has(id))dom.set(id,{value:'',textContent:'',style:{}});return dom.get(id);}};
const roic=new Function('document','AICalcCommon',s.slice(0,s.indexOf('function mode('))+';return {calc,items,sample,roicMetrics,roicCSV};')(doc,AICalcCommon);
function setRoic(overrides={}){for(const [k,v] of Object.entries({...roic.sample,...Object.fromEntries(roic.items.map(([k,l,h,v])=>[k,v])),...overrides}))doc.getElementById(k).value=String(v);roic.calc();}
const get=id=>doc.getElementById(id).textContent;
const pf=new Intl.NumberFormat('es-ES',{minimumFractionDigits:1,maximumFractionDigits:2});
setRoic();check('ROIC base sin arrendamientos',get('roic'),pf.format(150/1160*100)+'%');
setRoic({cash:99999,leaseShort:99999,leaseLong:99999});check('Efectivo y leases excluidos',get('roic'),pf.format(150/1160*100)+'%');
setRoic({ebit:2109.716,tax:22.5,equity:3914.742,short:930.961,long:1791.112,invest:0});check('Ferrari FY2025',get('roic'),pf.format(2109.716*.775/6636.815*100)+'%');
setRoic({invest:0});check('Sin valores negociables',get('roic'),pf.format(150/1230*100)+'%');
setRoic({invest:200});check('Solo valores negociables restan capital',get('roic'),pf.format(150/1030*100)+'%');
setRoic({ebit:-200});check('ROIC negativo',get('roic'),pf.format(-150/1160*100)+'%');
setRoic({tax:101});check('tasa inválida',get('roic'),'—');
setRoic({ebit:''});check('EBIT faltante',get('roic'),'—');
setRoic({equity:-1200});check('capital no positivo',get('roic'),'—');
setRoic({equity:-100,short:200,long:300,invest:0});check('Patrimonio negativo con capital positivo',get('roic'),pf.format(150/400*100)+'%');
setRoic({tax:100});check('Tasa 100%',get('roic'),pf.format(0)+'%');
setRoic({tax:0});check('Tasa cero',get('roic'),pf.format(200/1160*100)+'%');
setRoic({tax:-1});check('Tasa negativa no admitida',get('roic'),'—');
setRoic({short:-1});check('Deuda inválida sin subtotal',get('debtTotal'),'—');check('Deuda inválida sin ROIC',get('roic'),'—');
setRoic({invest:''});check('Valores negociables faltantes no son cero',get('roic'),'—');
setRoic({period:'Q2'});check('ROIC trimestral sin anualizar',get('roic'),pf.format(150/1160*100)+'%');
setRoic({year:2025.5});check('Año fraccionario',get('roic'),'—');
check('Motor ROIC: Ferrari',roic.roicMetrics(2109.716,22.5,3914.742,930.961,1791.112,0).roic,2109.716*.775/6636.815*100);
check('Motor ROIC: desbordamiento',Number.isNaN(roic.roicMetrics(1e308,0,1e-300,0,0,0).roic),true);
const roicCsv='campo,valor\nebit,200\ntax,25\nequity,850\nshort,80\nlong,300\ninvest,70';
check('CSV ROIC válido',roic.roicCSV(roicCsv).invest,70);
throws('CSV ROIC sin valores negociables',()=>roic.roicCSV(roicCsv.replace('\ninvest,70','')));
throws('CSV ROIC hexadecimal',()=>roic.roicCSV(roicCsv.replace('ebit,200','ebit,0xc8')));
throws('CSV ROIC capital cero',()=>roic.roicCSV(roicCsv.replace('invest,70','invest,1230')));
function throws(label,fn){let failed=false;try{fn()}catch(e){failed=true;}check(label,failed,true);}
check('Número manual vacío',Number.isNaN(AICalcCommon.readNumber({value:''})),true);
check('Número manual cero',AICalcCommon.readNumber({value:'0'}),0);
check('Corrección manual de dato',AICalcCommon.readNumber({value:'-12.5'}),-12.5);
check('CSV BOM y cero',AICalcCommon.parseCSV('\uFEFFcampo,valor\r\nx,0',['x']).x,0);
throws('CSV duplicado',()=>AICalcCommon.parseCSV('campo,valor\nx,0\nx,1',['x']));
throws('CSV desconocido',()=>AICalcCommon.parseCSV('campo,valor\ny,0',['x']));
throws('CSV vacío',()=>AICalcCommon.parseCSV('campo,valor\nx,',['x']));
throws('CSV no finito',()=>AICalcCommon.parseCSV('campo,valor\nx,Infinity',['x']));
throws('CSV negativo restringido',()=>AICalcCommon.parseCSV('campo,valor\nx,-1',['x'],{nonnegative:true}));
const {parseOperatingCSV}=api('ebitda',['parseOperatingCSV']);
check('EBITDA con ingresos cero',op(0,10,2).ebitda,12);
check('EBITDA con ingresos desconocidos',op(NaN,10,2).ebitda,12);
check('Margen operativo sin D&A',op(100,20,NaN).ebitMargin,20);
check('EBITDA sin D&A',op(100,20,NaN).ebitda,null);
check('D&A cero confirmada',op(100,20,0).ebitda,20);
check('EBITDA pérdida con margen negativo',op(100,-40,10).ebitdaMargin,-30);
check('EBITDA margen superior a 100',op(100,110,20).ebitdaMargin,130);
check('Margen con ingreso negativo',op(-100,20,5).ebitdaMargin,null);
check('EBITDA desbordamiento',op(100,1e308,1e308).ebitda,null);
check('CSV ingresos cero',parseOperatingCSV('campo,valor\nrevenue,0\nebit,-10\nda,5').revenue,0);
throws('CSV ingresos negativos',()=>parseOperatingCSV('campo,valor\nrevenue,-1\nebit,10\nda,2'));
throws('CSV D&A negativa',()=>parseOperatingCSV('campo,valor\nrevenue,100\nebit,10\nda,-2'));
throws('CSV hexadecimal',()=>parseOperatingCSV('campo,valor\nrevenue,0x64\nebit,10\nda,2'));
throws('CSV EBITDA desbordamiento',()=>parseOperatingCSV('campo,valor\nrevenue,100\nebit,1e308\nda,1e308'));

check('CSV EBITDA válido',parseOperatingCSV('campo,valor\nrevenue,100\nebit,-10\nda,5').ebit,-10);
throws('CSV EBITDA incompleto',()=>parseOperatingCSV('campo,valor\nrevenue,100\nebit,10'));
const {parsePositionCSV}=api('posicion-financiera',['parsePositionCSV']);
throws('CSV posición arrendamiento parcial',()=>parsePositionCSV('campo,valor\nshort,1\nlong,2\ncash,3\nsecurities,4\nopShort,5'));
// Regresión de gráficos: conservar el signo y la escala común.
setRoic({ebit:-200});
const capStyle=doc.getElementById('capitalBar').style,retStyle=doc.getElementById('returnBar').style;
const axis=Number.parseFloat(doc.getElementById('returnAxis').style.left);
check('ROIC negativo a la izquierda del cero',Number.parseFloat(retStyle.left)<axis,true);
check('ROIC negativo termina en cero',Number.parseFloat(retStyle.left)+Number.parseFloat(retStyle.width),axis);
check('ROIC capital empieza en cero',Number.parseFloat(capStyle.left),axis);
setRoic({ebit:20000});check('ROIC mayor al 100 conserva escala',Number.parseFloat(doc.getElementById('returnBar').style.width),100);
setRoic({ebit:''});check('ROIC sin datos limpia barra',doc.getElementById('returnBar').style.width,'0%');
const graphDom=new Map(),graphDoc={getElementById(id){if(!graphDom.has(id))graphDom.set(id,{value:'',textContent:'',style:{}});return graphDom.get(id);}};
const eb=inline('ebitda'),ebGraph=new Function('document','AICalcCommon',eb.slice(0,eb.indexOf('function mode('))+';return {calc,sample};')(graphDoc,AICalcCommon);
for(const [k,v] of Object.entries({...ebGraph.sample,revenue:10,ebit:-1e307,da:2e307}))graphDoc.getElementById(k).value=String(v);
ebGraph.calc();
check('EBITDA escala extrema: cero',Number.parseFloat(graphDoc.getElementById('ebitAxis').style.left),50);
check('EBITDA escala extrema: pérdida',Number.parseFloat(graphDoc.getElementById('ebitBar').style.width),50);
check('EBITDA escala extrema: ganancia',Number.parseFloat(graphDoc.getElementById('ebitdaBar').style.width),50);
console.log('CALCULADORAS '+passed+' pruebas financieras superadas');
