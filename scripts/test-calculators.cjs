// F06 fase 5: pruebas sobre el código real de las seis calculadoras.
const fs=require('node:fs');
const AICalcCommon=require('../assets/calculators-common.js');
const AIFCF=require('../assets/fcf-rule.js');
let passed=0;
function check(label,actual,expected){
 if(typeof expected==='number'?(typeof actual!=='number'||!Number.isFinite(actual)||Math.abs(actual-expected)>1e-8*Math.max(1,Math.abs(expected))):actual!==expected)throw Error(label+': esperado '+expected+', obtenido '+actual);
 passed++;
}
function inline(name){return [...fs.readFileSync('calculadoras/'+name+'/index.html','utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('function calc(){'));}
function api(name,functions){const s=inline(name);return new Function('AICalcCommon','AIFCF',s.slice(0,s.indexOf('const $='))+';return {'+functions.join(',')+'}')(AICalcCommon,AIFCF);}
const {operatingMetrics:op}=api('ebitda',['operatingMetrics']);
let r=op(200966,83276,18616);check('EBITDA',r.ebitda,101892);check('margen EBITDA',r.ebitdaMargin,101892/200966*100);check('margen EBIT',r.ebitMargin,83276/200966*100);check('EBIT negativo',op(100,-20,10).ebitda,-10);check('ingresos cero',op(0,10,2).ebitMargin,null);check('D&A negativa',op(100,10,-2).ebitda,null);
const {netPosition:pos}=api('posicion-financiera',['netPosition']);
r=pos(2248,3914,20207,1094);check('deuda',r.debt,6162);check('liquidez',r.liquid,21301);check('caja neta',r.net,-15139);check('deuda negativa inválida',pos(-1,20,5,2).net,null);
const {growthMetrics:g}=api('cagr',['growthMetrics']);
r=g(134902,200966,2023,2025);check('años',r.years,2);check('CAGR',r.cagr,((200966/134902)**.5-1)*100);check('crecimiento total',r.total,(200966/134902-1)*100);check('caída',g(100,81,2020,2022).cagr,-10);check('cero inválido',g(0,100,2020,2022).cagr,null);check('años iguales',g(100,100,2022,2022).cagr,null);
const {wcMetrics:wc}=api('working-capital',['wcMetrics']);
r=wc(5718,39777,69860,416161,9055);check('activos comerciales',r.assets,45495);check('WC operativo',r.wc,-33420);check('WC/ventas',r.ratio,-33420/416161*100);check('WC negativo',r.band,'negative');check('ventas cero',wc(2,3,1,0,0).ratio,null);check('saldo inválido',wc(-1,3,1,10,0).wc,null);
const s=inline('roic'),dom=new Map();const doc={getElementById(id){if(!dom.has(id))dom.set(id,{value:'',textContent:'',style:{}});return dom.get(id);}};
const roic=new Function('document','AICalcCommon',s.slice(0,s.indexOf('// Public manual form'))+';return {calc,items,roicMetrics,roicCSV};')(doc,AICalcCommon);
function setRoic(overrides={}){for(const [k,v] of Object.entries({...{company:'Empresa de prueba',period:'FY',year:2025,currency:'USD',scale:'m',ebit:200,tax:25},...Object.fromEntries(roic.items.map(([k,l,h,v])=>[k,v])),...overrides}))doc.getElementById(k).value=String(v);roic.calc();}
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
const eb=inline('ebitda'),ebGraph=new Function('document','AICalcCommon',eb.slice(0,eb.indexOf('// Public manual form'))+';return {calc};')(graphDoc,AICalcCommon);
for(const [k,v] of Object.entries({...{company:'Empresa de prueba',period:'FY',year:2025,currency:'USD',scale:'millones'},revenue:10,ebit:-1e307,da:2e307}))graphDoc.getElementById(k).value=String(v);
ebGraph.calc();
check('EBITDA escala extrema: cero',Number.parseFloat(graphDoc.getElementById('ebitAxis').style.left),50);
check('EBITDA escala extrema: pérdida',Number.parseFloat(graphDoc.getElementById('ebitBar').style.width),50);
check('EBITDA escala extrema: ganancia',Number.parseFloat(graphDoc.getElementById('ebitdaBar').style.width),50);
check('Posición cero',pos(0,0,0,0).net,0);
check('Posición ignora argumentos adicionales',pos(2248,3914,20207,1094,2213,22940).net,-15139);
check('Posición no contiene comparador',/compareOperatingLeases|leaseKeys|opShort|opLong/.test(inline('posicion-financiera')),false);
check('Posición deuda neta',pos(10,20,5,5).net,20);
check('Posición caja faltante',pos(10,20,NaN,5).net,null);
check('Posición subtotal deuda independiente',pos(10,20,NaN,5).debt,30);
check('Posición subtotal caja independiente',pos(NaN,20,5,5).liquid,10);
check('Posición desbordamiento',pos(1e308,1e308,0,0).net,null);
const pcsv='campo,valor\nshort,10\nlong,20\ncash,5\nsecurities,5';
check('CSV posición válido',parsePositionCSV(pcsv).long,20);
throws('CSV posición rechaza campos retirados',()=>parsePositionCSV(pcsv+'\nopShort,0\nopLong,5'));
check('CSV posición cuatro campos',Object.keys(parsePositionCSV(pcsv)).length,4);
throws('CSV posición hexadecimal',()=>parsePositionCSV(pcsv.replace('short,10','short,0xA')));
throws('CSV posición deuda negativa',()=>parsePositionCSV(pcsv.replace('short,10','short,-10')));
throws('CSV posición partida faltante',()=>parsePositionCSV(pcsv.replace('\nsecurities,5','')));
throws('CSV posición desbordamiento',()=>parsePositionCSV(pcsv.replace('short,10','short,1e308').replace('long,20','long,1e308')));
const {parseGrowthCSV}=api('cagr',['parseGrowthCSV']);
check('CAGR sin cambios',g(100,100,2020,2025).cagr,0);
check('CAGR un año',g(100,125,2024,2025).cagr,25);
check('CAGR caída acumulada',g(100,81,2020,2022).total,-19);
check('CAGR valor final cero',g(100,0,2020,2025).cagr,null);
check('CAGR pérdida inicial',g(-100,100,2020,2025).cagr,null);
check('CAGR ambas pérdidas',g(-100,-50,2020,2025).cagr,null);
check('CAGR pérdida final',g(100,-20,2020,2025).cagr,null);
check('CAGR año invertido',g(100,200,2025,2020).cagr,null);
check('CAGR año invertido sin acumulado',g(100,200,2025,2020).total,null);
check('CAGR año fraccionario',g(100,200,2020.5,2025).years,null);
check('CAGR año fuera de rango',g(100,200,1899,2025).years,null);
check('CAGR datos ausentes',g(NaN,100,2020,2025).cagr,null);
check('CAGR precisión valores cercanos',g(1e100,1e100*(1+1e-14),2020,2025).cagr>0,true);
check('CAGR extremos: tasa anual finita',Number.isFinite(g(1e-300,1e300,1900,2200).cagr),true);
check('CAGR extremos: acumulado fuera de rango',g(1e-300,1e300,1900,2200).total,null);
check('CAGR extremos: tasa fuera de rango',g(1e-300,1e300,2024,2025).cagr,null);
const gcsv='campo,valor\ninitial,100\nfinal,81\nstartYear,2020\nendYear,2022';
check('CSV CAGR válido',parseGrowthCSV(gcsv).final,81);
throws('CSV CAGR hexadecimal',()=>parseGrowthCSV(gcsv.replace('initial,100','initial,0x64')));
throws('CSV CAGR año fraccionario',()=>parseGrowthCSV(gcsv.replace('startYear,2020','startYear,2020.5')));
throws('CSV CAGR cero final',()=>parseGrowthCSV(gcsv.replace('final,81','final,0')));
throws('CSV CAGR falta año',()=>parseGrowthCSV(gcsv.replace('\nendYear,2022','')));
const {parseWCCSV}=api('working-capital',['parseWCCSV']);
check('WC positivo',wc(20,30,10,100,0).wc,40);
check('WC cero',wc(20,30,50,100,0).band,'reference');
check('WC ventas cero conserva saldo',wc(20,30,10,0,0).wc,40);
check('WC ventas negativas sin ratio',wc(20,30,10,-100,0).ratio,null);
check('WC ventas ausentes conserva saldo',wc(20,30,10,NaN,0).wc,40);
check('WC proveedores ausentes conserva activos',wc(20,30,NaN,100,0).assets,50);
check('WC proveedores ausentes sin saldo',wc(20,30,NaN,100,0).wc,null);
check('WC proveedores negativos',wc(20,30,-10,100,0).wc,null);
check('WC inventarios ausentes',wc(NaN,30,10,100,0).wc,null);
check('WC activos desbordados',wc(1e308,1e308,0,100,0).wc,null);
check('WC ratio desbordado',wc(1e308,0,0,1e-300,0).ratio,null);
check('WC inferior a 5%',wc(4,0,0,100,0).band,'reference');
check('WC límite 5%',wc(5,0,0,100,0).band,'reference');
check('WC límite 15%',wc(15,0,0,100,0).band,'reference');
check('WC límite 25%',wc(25,0,0,100,0).band,'elevated');
check('WC superior a 25%',wc(26,0,0,100,0).band,'elevated');
const wcsv='campo,valor\ninventory,20\nreceivables,30\npayables,60\nsales,100\ndeferredRevenue,0';
check('CSV WC válido',parseWCCSV(wcsv).payables,60);
check('CSV WC ventas cero',parseWCCSV(wcsv.replace('sales,100','sales,0')).sales,0);
throws('CSV WC hexadecimal',()=>parseWCCSV(wcsv.replace('inventory,20','inventory,0x14')));
throws('CSV WC saldo negativo',()=>parseWCCSV(wcsv.replace('payables,60','payables,-60')));
throws('CSV WC partida faltante',()=>parseWCCSV(wcsv.replace('\nsales,100','')));
throws('CSV WC desbordamiento',()=>parseWCCSV(wcsv.replace('inventory,20','inventory,1e308').replace('receivables,30','receivables,1e308')));
console.log('CALCULADORAS '+passed+' pruebas financieras superadas');


const {wcHistory,wcIndexed}=api('working-capital',['wcHistory','wcIndexed']);
const years=[{year:2024,deferredRevenue:8249,inventory:7286,receivables:33410,payables:68960,sales:391035,cost:210352},{year:2025,deferredRevenue:9055,inventory:5718,receivables:39777,payables:69860,sales:416161,cost:220960}];
let hist=wcHistory([...years].reverse());check('Histórico 2024',hist[0].wc,-36513);check('Histórico 2025',hist[1].wc,-33420);check('Variación anual',hist[1].delta,3093);check('Ratio 2024',hist[0].ratio,-36513/391035*100);check('Sin año previo',hist[0].delta,null);check('CCC con saldos medios',hist[1].ccc,365*((7286+5718)/2/220960+(33410+39777)/2/416161-(68960+69860)/2/220960));
check('Sin coste, sin CCC',wcHistory([years[0],{...years[1],cost:NaN}])[1].ccc,null);
check('Sin ventas, sin ratio ni CCC',wcHistory([years[0],{...years[1],sales:0}])[1].ccc,null);
check('Sin año consecutivo',wcHistory([years[0],{...years[1],year:2026}])[1].delta,null);
check('Sin saldo previo',wcHistory([{...years[0],payables:NaN},years[1]])[1].delta,null);
check('Años duplicados',wcHistory([years[0],years[0]])[0].wc,null);
check('Sin inventarios no se supone cero',wcHistory([years[0],{...years[1],inventory:NaN}])[1].wc,null);

check('WC límite 20%',wc(20,0,0,100,0).band,'reference');check('WC superior al 20%',wc(20.01,0,0,100,0).band,'elevated');
check('Aporte inventarios',hist[1].contributions.inventory,-1568);check('Aporte clientes',hist[1].contributions.receivables,6367);check('Aporte proveedores',hist[1].contributions.payables,-900);check('Aporte ingresos diferidos',hist[1].contributions.deferredRevenue,-806);check('WC sin dato diferido',wc(20,30,10,100,NaN).wc,null);check('WC con saldo diferido',wc(20,30,10,100,5).wc,35);check('WC diferido negativo inválido',wc(20,30,10,100,-1).wc,null);check('Histórico sin diferidos pendientes',wcHistory([years[0],{...years[1],deferredRevenue:NaN}])[1].wc,null);check('Impacto caja',hist[1].cashImpact,-3093);check('Variación pp',hist[1].ratioDelta,hist[1].ratio-hist[0].ratio);check('Sin comparativo',hist[0].contributions,null);check('Sin año consecutivo, sin impacto',wcHistory([years[0],{...years[1],year:2026}])[1].cashImpact,null);check('Sin ventas, conserva impacto',wcHistory([years[0],{...years[1],sales:NaN}])[1].cashImpact,-3093);check('Sin ventas, sin pp',wcHistory([years[0],{...years[1],sales:NaN}])[1].ratioDelta,null);let indexed=wcIndexed(hist);check('Base común',indexed.baseYear,2024);check('Base 100 ventas',indexed.rows[0].sales,100);check('Índice inventarios',indexed.rows[1].inventory,5718/7286*100);check('Base cero se omite',wcIndexed(wcHistory([{...years[0],inventory:0},years[1]])).baseYear,2025);check('Base ausente',wcIndexed(wcHistory(years.map(r=>({...r,inventory:0})))).baseYear,null);check('Sin dato no es cero',wcIndexed(wcHistory([years[0],{...years[1],inventory:NaN}])).rows[1].inventory,null);check('Inventario cero posterior',wcIndexed(wcHistory([years[0],{...years[1],inventory:0}])).rows[1].inventory,0);console.log('WC histórico y diagnóstico: '+passed+' pruebas acumuladas');

// CCC year-over-year and 10-year bound.
check('CCC inicial sin variación',hist[1].cccDelta,null);const three=wcHistory([...years,{...years[1],year:2026,inventory:6000}]);check('CCC variación consecutiva',three[2].cccDelta,three[2].ccc-three[1].ccc);check('CCC variación sin coste previo',wcHistory([years[0],{...years[1],cost:NaN},{...years[1],year:2026}])[2].cccDelta,null);check('CCC variación sin cierre consecutivo',wcHistory([...years,{...years[1],year:2027}])[2].cccDelta,null);const decade=Array.from({length:10},(_,i)=>({...years[0],year:2016+i}));check('10 años admitidos',wcHistory(decade.reverse()).length,10);check('Años ordenados',wcHistory(decade)[0].year,2016);throws('11 años exceden límite',()=>wcHistory([...decade,{...years[0],year:2026}]));console.log('WC histórico completo: '+passed+' pruebas acumuladas');

const fcfExample={ebit:100,da:20,total:30,interest:-5,tax:20,reportedNetIncome:80,withWC:false,scale:1e6};
check('FCF ilustrativo',AIFCF.calculate(fcfExample).value,75);
check('FCF beneficio neto reportado',AIFCF.calculate(fcfExample).netIncome,80);
check('FCF conversión',AIFCF.calculate(fcfExample).conversion,75/80*100);
check('FCF sin dato',AIFCF.calculate({...fcfExample,interest:null}).value,null);
check('FCF mantenimiento reportado',AIFCF.calculate({...fcfExample,reportedSplit:true,maintenance:15,growth:15}).value,80);
check('FCF desglose inconsistente',AIFCF.calculate({...fcfExample,reportedSplit:true,maintenance:15,growth:25}).value,null);
const currentFCF={inventory:30,receivables:20,payables:25,deferredRevenue:5,deferredRevenueState:'imported'},previousFCF={inventory:24,receivables:19,payables:23,deferredRevenue:4,deferredRevenueState:'imported'};
check('FCF variación WC físico',AIFCF.calculate({...fcfExample,withWC:true,current:currentFCF,previous:previousFCF}).delta,4);
check('FCF físico',AIFCF.calculate({...fcfExample,withWC:true,current:currentFCF,previous:previousFCF}).value,71);
check('FCF WC diferido desconocido',AIFCF.calculate({...fcfExample,withWC:true,current:{...currentFCF,deferredRevenue:null},previous:previousFCF}).value,null);
console.log('FCF manual: '+passed+' pruebas acumuladas');

check('FCF sin neto reportado conserva FCF',AIFCF.calculate({...fcfExample,reportedNetIncome:null}).value,75);
check('FCF sin neto reportado no calcula conversión',AIFCF.calculate({...fcfExample,reportedNetIncome:null}).conversion,null);
check('FCF con pérdida no calcula conversión',AIFCF.calculate({...fcfExample,reportedNetIncome:-10}).conversion,null);
console.log('Beneficio neto reportado y FCF: '+passed+' pruebas');

// PER: benchmark every horizon against the same market price.
const per=require('../assets/per-calculator.js');
for(let n=0;n<=5;n++){
 const estimated=per.evaluate(100,per.projectEPS(6,10,n),20).estimatedPrice;
 const result=per.potentialReturn(100,estimated,n);
 check('PER precio '+n,estimated,120*1.1**n);
 check('PER acumulada '+n,result.cumulative,(1.2*1.1**n-1)*100);
 check('PER anualizada '+n,result.annualized,n?(Math.pow(1.2*1.1**n,1/n)-1)*100:null);
}
check('PER retorno negativo',per.potentialReturn(100,80,1).cumulative,-20);check('PER retorno cero',per.potentialReturn(100,100,2).annualized,0);
for(const [p,v,n] of [[0,100,1],[null,100,1],[100,null,1],[100,-1,1],[100,100,-1]]){const r=per.potentialReturn(p,v,n);check('PER comparación inválida',r.cumulative,null);check('PER anualización inválida',r.annualized,null);}
console.log('PER: rentabilidades y valoración verificadas');

// PER: presentation rounds to two decimals without affecting valuation.
check('PER EPS presentación',per.formatAmount(8.05255),'8,05');
check('PER EPS negativo presentación',per.formatAmount(-8.05255),'-8,05');
check('PER EPS pequeño presentación',per.formatAmount(0.000123456),'1,23e-4');
check('PER importe grande presentación',per.formatAmount(1.23456e13),'1,23e+13');
check('PER cálculo conserva precisión',per.evaluate(100,per.projectEPS(5,10,5),25).estimatedPrice,201.31375);
