// Public launch SEO. One metadata record per canonical URL; no fabricated reviews or ratings.
const metadata={
  "/": [
    "Arquitectura de la Inversión | Análisis fundamental",
    "Aprende a analizar empresas con calculadoras financieras gratuitas, valoración por PER, un diccionario de inversión y guías de análisis fundamental."
  ],
  "/diccionario/": [
    "Diccionario del Inversor: términos financieros",
    "Consulta 169 conceptos de inversión y finanzas en español: términos en inglés, definiciones, fórmulas, ejemplos, buscador y test de conocimientos."
  ],
  "/calculadoras/": [
    "Calculadoras financieras gratuitas: PER, ROIC y más",
    "Valora acciones por PER y calcula ROIC, EBITDA, deuda neta, CAGR, Working Capital y flujo de caja libre. Herramientas gratuitas con resultados en PDF."
  ],
  "/calculadoras/per/": [
    "Calculadora PER: valoración de acciones a 5 años",
    "Calcula el PER actual, el PER forward y el precio estimado hoy y en cinco años usando EPS diluido, un PER objetivo y tus proyecciones de crecimiento."
  ],
  "/calculadoras/roic/": [
    "Calculadora ROIC: retorno sobre el capital invertido",
    "Calcula ROIC, NOPAT y capital invertido a partir del EBIT, la tasa impositiva efectiva y las partidas del balance de una empresa."
  ],
  "/calculadoras/ebitda/": [
    "Calculadora EBITDA, margen EBITDA y margen operativo",
    "Calcula EBITDA a partir del EBIT y la depreciación y amortización. Obtén el margen EBITDA y operativo con los ingresos de la empresa."
  ],
  "/calculadoras/posicion-financiera/": [
    "Calculadora de deuda neta y caja neta",
    "Calcula la deuda financiera total, la caja total y la posición financiera neta de una empresa a partir de las partidas de su balance general."
  ],
  "/calculadoras/cagr/": [
    "Calculadora CAGR: tasa de crecimiento anual compuesta",
    "Calcula la tasa de crecimiento anual compuesta (CAGR) y el crecimiento acumulado de ingresos, beneficios u otra partida entre dos ejercicios."
  ],
  "/calculadoras/working-capital/": [
    "Calculadora Working Capital: capital de trabajo operativo",
    "Calcula el capital de trabajo operativo con inventarios, cuentas por cobrar, cuentas por pagar e ingresos diferidos, y su porcentaje sobre ventas."
  ],
  "/calculadoras/free-cash-flow/": [
    "Calculadora Free Cash Flow (FCF) | Flujo de caja libre",
    "Calcula el flujo de caja libre con EBIT, depreciación y amortización, CAPEX de mantenimiento, intereses, impuestos y variación de Working Capital cuando aplica."
  ],
  "/roic/": [
    "ROIC: qué es, fórmula y ejemplo de cálculo",
    "Descubre qué mide el retorno sobre el capital invertido, cómo calcularlo con NOPAT y capital invertido y cómo interpretar el resultado."
  ],
  "/flujo-de-caja-libre/": [
    "Flujo de caja libre (FCF): qué es, fórmula y ejemplo",
    "Aprende qué es el flujo de caja libre, cómo se calcula con CAPEX de mantenimiento y cómo interpretar el efectivo que genera una empresa."
  ],
  "/wacc/": [
    "WACC: qué es, fórmula y cómo interpretarlo",
    "Entiende el costo promedio ponderado del capital (WACC), cómo se calcula y su relación con el retorno sobre el capital invertido."
  ],
  "/dcf/": [
    "DCF: qué es la valoración por flujos descontados",
    "Aprende cómo funciona la valoración por descuento de flujos de caja (DCF), qué supuestos requiere y cómo interpretar una estimación de valor."
  ],
  "/margen-de-seguridad/": [
    "Margen de seguridad en inversión: fórmula y ejemplo",
    "Aprende qué es el margen de seguridad, cómo calcularlo a partir del precio de mercado y el valor estimado de una acción y por qué importa."
  ],
  "/contacto/": [
    "Contacto | Arquitectura de la Inversión",
    "Contacta con Arquitectura de la Inversión para consultas y sugerencias sobre las herramientas, el diccionario y el contenido educativo."
  ],
  "/privacidad/": [
    "Política de privacidad | Arquitectura de la Inversión",
    "Conoce cómo se procesan tus datos, qué se guarda en tu navegador y cómo gestionar tus preferencias de cookies."
  ],
  "/condiciones/": [
    "Condiciones de uso | Arquitectura de la Inversión",
    "Consulta las condiciones de uso del contenido educativo, las calculadoras financieras y los informes descargables."
  ]
};
const guides={"/roic/":"ROIC","/flujo-de-caja-libre/":"Flujo de caja libre","/wacc/":"WACC","/dcf/":"DCF","/margen-de-seguridad/":"Margen de seguridad"};
const calculators={"/calculadoras/per/":"Valoración por PER","/calculadoras/roic/":"ROIC","/calculadoras/ebitda/":"EBITDA y márgenes","/calculadoras/posicion-financiera/":"Posición financiera","/calculadoras/cagr/":"CAGR","/calculadoras/working-capital/":"Working Capital","/calculadoras/free-cash-flow/":"Free Cash Flow"};
const base='https://tesinversion.com';
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const links=entries=>Object.entries(entries).map(([url,label])=>'<a href="'+url+'">'+esc(label)+' <span aria-hidden="true">→</span></a>').join('');
const dictionaryGuides='<section class="dictionary-guides" aria-labelledby="dictionary-guides-title"><h2 id="dictionary-guides-title">Guías para profundizar</h2><div class="dictionary-guide-links">'+links(guides)+'</div></section>';
const dictionaryTools='<section class="dictionary-guides" aria-labelledby="dictionary-calculators-title"><h2 id="dictionary-calculators-title">Calculadoras financieras</h2><div class="dictionary-guide-links">'+links(calculators)+'</div></section>';
function schema(s,data){return s.replace('</head>','<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script></head>')}
function applySEO(s,route){
 const record=metadata[route];
 if(!record)throw Error('Falta metadata para '+route);
 const [title,description]=record;
 s=s.replace(/<title>[^<]*<\/title>/i,'<title>'+esc(title)+'</title>')
    .replace(/<meta\s+name="description"[^>]*>/gi,'')
    .replace('</head>','<meta name="description" content="'+esc(description)+'"></head>');
 if(route==='/'){
  s=s.replace(/<script type="application\/ld\+json">\{"@context":"https:\/\/schema.org","@type":"WebSite"[\s\S]*?<\/script>/,'');
  s=schema(s,{"@context":"https://schema.org","@type":"WebSite",name:"Arquitectura de la Inversión",url:base+'/',description,inLanguage:"es"});
 }
 const label=calculators[route]||guides[route];
 if(label){
  const calc=Boolean(calculators[route]),parent=calc?'/calculadoras/':'/diccionario/',parentLabel=calc?'Calculadoras':'Diccionario del Inversor';
  if(calc)s=s.replace(/(<a href="\/calculadoras\/" class="ai-calc-breadcrumb">Calculadoras<\/a> \/ )[^<]+/,'$1'+esc(label));
  else s=s.replace(/<div class="eyebrow">Diccionario del Inversor · [^<]+<\/div>/,'<div class="eyebrow"><a href="/diccionario/">Diccionario del Inversor</a> / '+esc(label)+'</div>');
  s=schema(s,{"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:parentLabel,item:base+parent},{"@type":"ListItem",position:2,name:label,item:base+route}]});
 }
 return s;
}
module.exports={applySEO,dictionaryGuides,dictionaryTools,metadata};
