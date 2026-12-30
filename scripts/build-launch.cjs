// Build a separate, allowlisted launch candidate. Source pages remain editable.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {applySEO,dictionaryGuides,dictionaryTools}=require('./launch-seo.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'public-launch');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const put=(p,data)=>{const dest=path.join(out,p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,data)};
fs.rmSync(out,{recursive:true,force:true});
const pages=JSON.parse(read('data/site-layout.json')).pages.map(p=>p.path)
 .filter(p=>/^(?:index|(?:diccionario|calculadoras(?:\/[a-z-]+)?|contacto|roic|wacc|dcf|margen-de-seguridad|flujo-de-caja-libre)\/index)\.html$/.test(p))
 .concat(['privacidad/index.html','condiciones/index.html']);
if(pages.length!==18)throw Error('Revisar catálogo de lanzamiento: '+pages.length);
const origin='https://tesinversion.com',preview=process.env.CONTEXT!=='production';
const routes=pages.map(p=>'/'+p.replace(/index\.html$/,''));
const versions=new Map();
function asset(p){
 if(versions.has(p))return versions.get(p);
 let data=fs.readFileSync(path.join(root,p));
 if(p.endsWith('.css')||p.endsWith('.js')){
  let s=data.toString();
  if(p==='assets/account-nav.js'){
   s=s.replace(/\/\* F06\.3 [\s\S]*?(?=\/\* H07)/,'')
    .replace("if(production)policy.addEventListener('click',e=>{e.preventDefault();open();});",'')
    .replace('const enabled=production&&', "const enabled=production&&!/^\\/(?:contacto|diccionario)(?:\\/|$)/.test(location.pathname)&&")
    .replace('clearAnalyticsCookies();return;}', 'if(current?.analytics!==true)clearAnalyticsCookies();return;}')
    .replace('allow_google_signals:false', "page_location:location.origin+location.pathname,page_referrer:document.referrer?new URL(document.referrer).origin:'',cookie_expires:MAX_AGE/1000,cookie_update:false,allow_google_signals:false")
    .replace('function apply(){',`let expiry;
function refreshChoice(){
 if(storageOk)current=read();
 else if(current && Date.now()-current.at>=MAX_AGE)current=null;
 apply();render();
 if(dialog.open)checkbox.checked=current?.analytics===true;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshChoice()});
function apply(){
 clearTimeout(expiry);
 if(current)expiry=setTimeout(refreshChoice,Math.max(1,Math.min(2147483647,current.at+MAX_AGE-Date.now())));`)
    .replace('if(!production){const terms','{const terms')
    .replace(/<p class="ai-cookie-draft">.*?<\/p>/,'')
    .replace(/'\+\(!production\?'En esta versión de prueba.*?\:''\)\+'/,'')
    .replace('Solo se activa con tu permiso en producción.','Solo se activa si aceptas las cookies de análisis.')
    .replace(' cuando la solicitas y, cuando corresponde, la sesión',' cuando la solicitas');
   if(s.includes('supabase.co'))throw Error('Acceso privado en navegación');
  }
  if(p==='assets/dictionary-app.js')s="document.getElementById('app').removeAttribute('inert');\n"+s
   .replace('Fórmula educativa habitual, no una definición universal. La metodología propia para el Escáner está pendiente de aprobación.','Esta fórmula es una de las más utilizadas. Comprueba qué partidas incluye cada empresa al presentar su flujo de caja libre.')
   .replace('Próximamente','Test del diccionario')
   .replace('Este nivel todavía no tiene preguntas cargadas. Primero estamos dejando perfecto el nivel básico y luego agregamos los demás.','No se pudo cargar este nivel. Vuelve al menú del test y selecciona otro.');
  if(p==='assets/account-nav.css')s=s.slice(s.indexOf('/* H01'));
  if(p.endsWith('.css'))s=s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s*([{};])\s*/g,'$1').trim();
  data=Buffer.from(s);
 }
 const name=/\.(css|js)$/.test(p)?p.replace(/\.(css|js)$/,'.'+crypto.createHash('sha256').update(data).digest('hex').slice(0,12)+'.$1'):p;
 put(name,data);versions.set(p,name);return name;
}
const legal={
 privacidad:"<h1>Política de privacidad</h1><p>Última actualización: 30 de diciembre de 2026.</p><p>Arquitectura de la Inversión (tesinversion.com) es un proyecto educativo gestionado por Mariana, inversora individual, desde Costa Rica. Para consultas sobre el tratamiento de datos puedes escribir a <a href=\"mailto:info@tesinversion.com\">info@tesinversion.com</a>. Puedes consultar el contenido y utilizar las herramientas de la web sin crear una cuenta ni pagar.</p><h2>Información que se procesa en tu navegador</h2><p>Las cifras de las calculadoras y los PDF que generas se procesan en tu dispositivo. No enviamos esos archivos ni las cifras introducidas a un servidor para calcular los resultados. La selección de informes se guarda temporalmente en la pestaña y puedes vaciarla. Los favoritos, los conceptos entendidos, las preferencias de navegación y la elección de cookies se guardan en tu navegador. Puedes eliminarlos borrando los datos de este sitio desde la configuración del navegador. Evita introducir información personal en las búsquedas del diccionario: el término buscado puede aparecer en la dirección de la página y en registros técnicos.</p><h2>Cookies y medición de visitas</h2><p>Utilizamos almacenamiento local y de sesión para las funciones que solicitas. Las cookies de análisis son opcionales. Si las aceptas, Google Analytics puede recibir información técnica del navegador y dispositivo, identificadores de cookies, información asociada a tu conexión y datos sobre las páginas visitadas y determinadas interacciones, como clics hacia Substack. Los utilizamos para comprender cómo se usa la web y mejorarla. No activamos la personalización publicitaria ni Google Signals desde esta web. Las páginas de contacto y del diccionario quedan fuera de esta medición para proteger los mensajes y las búsquedas.</p><p>Tu elección se guarda durante 180 días. Puedes rechazar la medición y continuar usando las herramientas, o cambiar de opinión desde «Preferencias de cookies» en el pie de página. Al retirar el permiso, desactivamos la medición y eliminamos las cookies de Google Analytics accesibles desde este sitio. Esta acción no borra automáticamente los datos ya recopilados. Puedes consultar cómo <a href=\"https://policies.google.com/technologies/partner-sites?hl=es\">Google utiliza datos de sitios de terceros</a> y sus <a href=\"https://policies.google.com/privacy?hl=es\">prácticas de privacidad</a>.</p><h2>Contacto</h2><p>Si decides enviarnos una consulta mediante el formulario, enviamos tu nombre, correo y mensaje a una función de Netlify que utiliza Resend para remitirlos a nuestro buzón de contacto. Utilizamos los datos solo para atender y dar seguimiento a tu consulta; no te suscribimos a la newsletter por escribirnos. El formulario requiere una autorización expresa, separada de las condiciones de uso. El nombre, el correo y el mensaje son necesarios si eliges enviarlo; sin esos campos o sin autorización, no se envía la consulta. No necesitas contactar para utilizar los recursos. El mensaje se entrega al buzón de Zoho Mail (<a href=\"https://www.zoho.com/privacy.html\">política de privacidad</a>) e incluye la declaración de consentimiento, su versión y una referencia de la solicitud; la fecha de envío queda registrada en el correo. No se crea una cuenta ni una base de datos propia del formulario. Netlify, Resend y Zoho Mail pueden conservar registros técnicos o de entrega conforme a sus políticas; consulta la <a href=\"https://resend.com/legal/privacy-policy\">política de privacidad de Resend</a>. Evita compartir contraseñas, datos bancarios o información financiera personal. Conservamos las comunicaciones y su evidencia de autorización mientras atendemos la consulta y, como plazo ordinario, hasta 12 meses después de cerrarla. Podemos eliminarlas antes cuando ya no sean necesarias o conservarlas durante más tiempo si existe una obligación legal o una necesidad justificada, como atender una solicitud de derechos o una reclamación. Resend conserva los datos de los correos enviados y sus registros de entrega durante 30 días en los planes Free, Pro y Scale; sus plazos no sustituyen los aplicables al buzón de Zoho Mail.</p><h2>Newsletter y plataformas externas</h2><p>Las suscripciones se gestionan en Substack. Al suscribirte allí, la plataforma procesa los datos de tu cuenta y suscripción conforme a su <a href=\"https://substack.com/privacy\">política de privacidad</a>. Como responsable de la publicación, podemos acceder a datos de suscriptores, como correo electrónico y estado de suscripción, para gestionar y enviar el contenido que has solicitado. Puedes cancelar la suscripción desde los correos de la newsletter o desde Substack. Los enlaces a otros sitios y redes sociales te llevan a servicios con sus propias políticas; revisa sus condiciones antes de compartir información.</p><h2>Alojamiento y conservación</h2><p>La web se aloja en Netlify. El alojamiento puede tratar datos técnicos, como la dirección IP, el navegador, las solicitudes recibidas y los registros necesarios para que el servicio funcione y se mantenga seguro. Consulta la <a href=\"https://www.netlify.com/privacy/\">política de privacidad de Netlify</a>. Google Analytics, Netlify, Substack, Resend y Zoho Mail pueden tratar datos fuera de Costa Rica según sus servicios y condiciones. Los datos se conservan según la finalidad que justifica su tratamiento y las obligaciones aplicables; las preferencias locales y la elección de cookies se rigen por lo descrito arriba. Los plazos de los proveedores dependen de sus condiciones y configuraciones.</p><h2>Tus derechos y consultas</h2><p>Puedes solicitar acceso a tus datos personales, su rectificación o supresión cuando corresponda, retirar el consentimiento para el tratamiento opcional o consultar cómo se utilizan. Escríbenos a <a href=\"mailto:info@tesinversion.com\">info@tesinversion.com</a>. Indica qué derecho deseas ejercer y el correo relacionado con tu consulta o suscripción. Atenderemos las solicitudes gratuitamente. Cuando resulte aplicable la Ley 8968 de Costa Rica, resolveremos las solicitudes de acceso, rectificación, supresión y cesión de datos en un plazo de cinco días hábiles desde su recepción, conforme a su artículo 7. Podemos solicitar una verificación proporcionada de tu identidad antes de facilitar información personal. Retirar el consentimiento no invalida el tratamiento previo y puede impedir que continuemos atendiendo tu consulta; ello no afecta el acceso a los recursos públicos de la web. En Costa Rica puedes acudir a la Agencia de Protección de Datos de los Habitantes (PRODHAB) si consideras que tus derechos no han sido respetados.</p><h2>Cambios en esta política</h2><p>Si modificamos las funciones o el tratamiento de datos, actualizaremos esta política y su fecha. Si hace falta un nuevo consentimiento para una finalidad opcional, lo solicitaremos antes de activarla.</p>",
 condiciones:"<h1>Condiciones de uso</h1><p>Última actualización: 22 de diciembre de 2026.</p><p>Arquitectura de la Inversión es un proyecto de educación financiera y análisis fundamental creado por Mariana, inversora individual. La web ofrece artículos, guías, diccionario y siete calculadoras gratuitas. No es necesario abrir una cuenta ni pagar para utilizar estos recursos.</p><h2>Contenido educativo</h2><p>Este contenido es educativo e informativo. No constituye recomendación de compra, venta ni asesoramiento financiero. Soy una inversora individual compartiendo mi análisis y opinión. Invertir implica riesgos, incluyendo la posible pérdida del capital. Haz tu propia investigación y consulta a un profesional si es necesario.</p><p>Las explicaciones, los ejemplos, las tesis y las estimaciones pueden reflejar una metodología personal, hipótesis o información disponible en un momento determinado. Los resultados históricos no garantizan resultados futuros. La web no ejecuta operaciones bursátiles ni gestiona inversiones por cuenta de sus lectores.</p><h2>Calculadoras e informes</h2><p>Las herramientas calculan resultados a partir de las cifras, las monedas, las unidades, los períodos, los supuestos y las opciones que introduces. Completa los datos manualmente. Los ejemplos son educativos y pueden utilizar datos históricos o ilustrativos. Revisa la fuente indicada, el período, la fórmula y los supuestos antes de interpretar los resultados.</p><p>El cálculo del flujo de caja libre, la normalización de CAPEX, el working capital y otros indicadores siguen los criterios que explico en las herramientas. Esos criterios pueden diferir de los usados por una empresa o por otras fuentes. Las cifras faltantes no deben interpretarse como cero. Comprueba los datos en los estados financieros originales. Los PDF reflejan el resultado de los datos introducidos; no constituyen una certificación, auditoría ni valoración profesional.</p><h2>Uso del contenido y las herramientas</h2><p>Puedes consultar el contenido, hacer tus propios cálculos, descargar los informes para tu análisis y compartir enlaces a la web. Los textos, diseños y materiales originales están protegidos por los derechos que correspondan a sus titulares. Para reproducir o comercializar materiales completos fuera de los usos permitidos por la ley, solicita autorización. Las marcas y referencias de terceros pertenecen a sus respectivos titulares.</p><p>No utilices la web para perjudicar a otras personas, introducir contenido malicioso, interferir con el servicio ni obtener acceso no autorizado a sistemas o información.</p><h2>Disponibilidad y correcciones</h2><p>Procuramos revisar las fórmulas, ejemplos y contenidos, pero pueden existir errores, diferencias de criterio, datos desactualizados o interrupciones. Podemos corregir o actualizar los recursos. Las decisiones de inversión son responsabilidad de quien las toma, sin perjuicio de los derechos y responsabilidades que establezca la legislación aplicable.</p><h2>Enlaces externos y privacidad</h2><p>Los artículos, suscripciones y servicios enlazados a plataformas externas se rigen por sus propias condiciones. Consulta nuestra <a href=\"/privacidad/\">política de privacidad</a> para conocer el tratamiento de datos y las preferencias de cookies de esta web.</p><h2>Contacto y cambios</h2><p>Para comunicar un error o consultar estas condiciones, escribe a <a href=\"mailto:info@tesinversion.com\">info@tesinversion.com</a> e indica la página o el cálculo correspondiente. Evita incluir datos financieros personales. Publicaremos la fecha de actualización cuando estas condiciones cambien.</p>"
};

for(const [i,p] of pages.entries()){
 const route=routes[i],key=p.split('/')[0];
 let s=read(p).replace(/<a href="\/escaner\/"[^>]*>Escáner<\/a>/g,'')
 .replace(/<div class="preview">[^<]+<\/div>/g,'')
 .replace(/<article class="card"><div class="card-art scanner-art"[\s\S]*?<\/article>/g,'')
 .replace('#explorar .cards{grid-template-columns:repeat(4,minmax(0,1fr))}','#explorar .cards{grid-template-columns:repeat(3,minmax(0,1fr))}')
 .replace('#explorar .cards{grid-template-columns:repeat(2,minmax(0,1fr))}','#explorar .cards{grid-template-columns:repeat(3,minmax(0,1fr))}')
 .replace(/<section class="ai-premium-teaser"[\s\S]*?<\/section>/g,'')
 .replace('Acceso libre: introduce las cifras o importa un CSV. La conexión SEC está en pruebas.','Introduce las cifras manualmente y descarga tus resultados en PDF.')
 .replace(/<script[^>]*src="\/assets\/sec-pilot\.js(?:\?[^"]*)?"[^>]*><\/script>|<link[^>]*href="\/assets\/sec-pilot\.css(?:\?[^"]*)?"[^>]*>/g,'')
 .replace(/<button[^>]*id="secTab"[^>]*>.*?<\/button>/g,'')
 .replace(/<div class="ai-sec-panel" id="secBox"([^>]+)>[\s\S]*?(?=<div id="secSummary")/g,'<div id="secBox"$1></div>')
 .replace(/<meta name="robots"[^>]*>|<link rel="canonical"[^>]*>/gi,'')
 .replace('</head>','<link rel="canonical" href="'+origin+route+'"><meta name="robots" content="'+(preview?'noindex,nofollow':'index,follow')+'"></head>')
 .replace(/© 2026/g,'© 2027')
 .replace('aria-label="Arquitectura de la Inversión, inicio"','title="Inicio"');
 if(route==='/diccionario/'){
  // Initialize privacy choices before the dictionary data and preserve stored consent.
  const nav=asset('assets/account-nav.js');
  const js=fs.readFileSync(path.join(out,nav),'utf8');
  const banner=js.match(/banner\.innerHTML='([^']+)';/)[1];
  const privacy=js.replace("if(!footer||document.getElementById('ai-cookie-banner'))return;","if(!footer)return;")
   .replace(/const banner=document.createElement\('section'\);[\s\S]*?document.body.append\(banner\);/,"const banner=document.getElementById('ai-cookie-banner');");
  s=s.replace(/<link [^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>/g,'')
   .replace(/<link rel="preload" href="\/assets\/account-nav.js"[^>]*>/g,'')
   .replace('<script fetchpriority="high" src="/assets/account-nav.js"></script>',()=>'<section id="ai-cookie-banner" aria-labelledby="ai-cookie-heading" hidden>'+banner+'</section><script>'+privacy+'</script>');
  // Render the index introduction while terms load. Keep direct term links intact.
  const terms=JSON.parse(read('assets/terminos.js').split('window.DICTIONARY_TERMS = ')[1].trim().replace(/;$/,''));
  const categories=new Set(terms.map(t=>t.cat)).size;
  const intro='<div class="view-header dictionary-index-head"><div><h1>Diccionario del Inversor</h1><p>Encuentra el concepto que buscas. '+terms.length+' términos organizados en '+categories+' categorías, con ejemplos y fórmulas cuando corresponden.</p></div></div>';
  s=s.replace('<div id="cover">','<div id="cover" style="display:none">')
    .replace('<div id="app">','<div id="app" style="display:block">')
    .replace('<h1 class="cover-title">','<h2 class="cover-title">').replace('Diccionario del Inversor</h1>','Diccionario del Inversor</h2>')
    .replace('<h1 class="welcome-title">','<h2 class="welcome-title">').replace('</em></h1>','</em></h2>')
    .replace('<!-- dynamic content here -->',intro+dictionaryGuides+dictionaryTools+'<p role="status">Cargando el diccionario…</p><noscript>Las guías y calculadoras están disponibles; activa JavaScript para buscar términos y hacer los test.</noscript>')
    .replace('<script src="/assets/dictionary-app.js" defer>', '<script src="/assets/dictionary-app.js" defer onerror="document.querySelector(\'#mainContent [role=status]\').textContent=\'No se pudo cargar el diccionario. Recarga la página.\'">');
 }
 // The manual launch exposes a single fiscal year. Retain all historical
 // source markup and JavaScript in the development page for automated import later.
 if(route==='/calculadoras/working-capital/'){
  const historyStart='<section class="panel wc-history" id="wc-history"';
  const historyEnd='<aside class="ai-metric-note wc-note-after"';
  const scriptStart='// Independent, explicitly selected snapshots.';
  if(!s.includes(historyStart)||!s.includes(historyEnd)||!s.includes(scriptStart))throw Error('Revisar retirada del histórico manual de WC');
  s=s.replace(/<a class="wc-history-jump"[^>]*>[\s\S]*?<\/a>/g,'')
    .replace(/<section class="panel wc-history" id="wc-history"[\s\S]*?(?=<aside class="ai-metric-note wc-note-after")/,'')
    .replace(/\/\/ Independent, explicitly selected snapshots\.[\s\S]*?(?=<\/script>)/,'')
    .replace('Analiza el capital de trabajo operativo, su variación anual y su relación con las ventas.','Calcula el capital de trabajo operativo y su proporción sobre las ventas del ejercicio.')
    .replace('<div class="ai-formula-aux"><h3>Métricas complementarias</h3>','<div class="ai-formula-aux"><h3>Métrica complementaria</h3>')
    .replace('<div class="ai-aux-row"><strong>Variación anual</strong><div>WC del ejercicio actual − WC del ejercicio anterior</div></div>','')
    .replace(' Una variación positiva indica mayor capital comprometido en estas partidas, no necesariamente un flujo de efectivo equivalente.','')
    .replace('<div class="ai-source-row"><dt>Costo de ventas (histórico opcional)</dt><dd>Cost of Revenue / Cost of Goods Sold.</dd></div>','')
    .replace(/<a href="\/diccionario\/#term=ccc"[^>]*>[\s\S]*?<\/a>/,'');
  if(/id="wc-history"|href="#wc-history"|wc-history-pdf|Histórico de Working Capital|Costo de ventas \(histórico opcional\)/.test(s))throw Error('Histórico manual visible en lanzamiento');
 }
 if(route==='/calculadoras/')s=s.replace('Calcula el capital de trabajo operativo, su variación anual y su porcentaje sobre ventas.','Calcula el capital de trabajo operativo y su porcentaje sobre ventas.');
 s=s.replace('Esta es una definición educativa habitual, no una fórmula universal ni la metodología propia del Escáner.','Las empresas pueden definir el flujo de caja libre de distintas maneras. Antes de comparar dos cifras, revisa qué inversiones descuenta cada una.')
  .replace('Aquí comparto el proceso que utilizo para analizar empresas, desde entender su modelo de negocio hasta revisar sus estados financieros, sus riesgos y su valoración. Encontrarás conceptos, calculadoras y ejemplos que te ayudarán a interpretar sus cifras y aplicar ese proceso a tus propias inversiones.','Cuando analizo una empresa, empiezo por entender cómo gana dinero. Después reviso sus estados financieros, sus riesgos y cuánto podría valer. Aquí comparto ese proceso con ejemplos, guías y calculadoras que puedes usar con las empresas que te interesan.')
  .replace('Elige el recurso que necesitas.','Puedes buscar un concepto, hacer un cálculo o leer un análisis.')
  .replace('Elige la métrica que necesitas. Cada calculadora tiene sus propios datos, fórmulas y resultados.','Introduce las cifras de la empresa que estás analizando.')
  .replace('¿Cuánto beneficio genera cada 100 de capital invertido?', '¿Cuánto beneficio operativo después de impuestos genera la empresa por cada 100 dólares de capital invertido?')
  .replace('¿Cuánto beneficio operativo genera la empresa por cada 100 de ingresos?', 'De cada 100 dólares de ingresos, ¿cuánto queda como EBITDA y cuánto como beneficio operativo?')
  .replace('</head>','<style>main h1,main h2{text-wrap:balance}main p{text-wrap:pretty}body .ai-site-header .ai-brand small{letter-spacing:.01em} .ai-member-legal a{overflow-wrap:anywhere} .ai-home .hero h1 span{display:inline-block} @media(min-width:681px) and (max-width:900px){#explorar .cards{grid-template-columns:1fr}#explorar .card{display:grid;grid-template-columns:32% 1fr;align-items:center}} @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto!important}}</style></head>');
 if(legal[key])s=s.replace('</head>','<meta name="description" content="'+(key==='privacidad'?'Conoce cómo se procesan tus datos, qué se guarda en tu navegador y cómo gestionar tus preferencias de cookies.':'Consulta las condiciones de uso del contenido educativo, las calculadoras financieras y los informes descargables.')+'"></head>');
 if(legal[key])s=s.replace(' (borrador)','').replace(/(<main[^>]*>)[\s\S]*?<\/main>/,'$1'+legal[key]+'</main>');
 if(p==='index.html')s=s.replace(/<meta name="description"[^>]*>/,'<meta name="description" content="Aprende a analizar empresas con siete calculadoras gratuitas, un diccionario financiero y guías de análisis fundamental y valoración.">');
 if(!s.includes('name="description"'))s=s.replace('</head>','<meta name="description" content="'+(s.match(/<title>(.*?)<\/title>/)?.[1]||'Arquitectura de la Inversión')+'"></head>');
 s=s.replace(/(href|src)=["']\/(assets\/[\w./-]+)(?:\?[^"']*)?["']/g,(_,attr,file)=>attr+'="/'+asset(file)+'"');
 if(/\/calculadoras\/beneficio-neto\/|\/escaner\/|\/cuenta\/|\/laboratorio\/|\/membresia\/|Vista de prueba|BORRADOR DE PRUEBA|En pruebas ·|sec-pilot\.js/i.test(s))throw Error('Revisar ruta '+p);
 s=applySEO(s,route);
 // Keep search snippets and social cards in sync without loading a larger image on the page.
 const title=s.match(/<title>([^<]+)<\/title>/i)?.[1];
 const summary=s.match(/<meta name="description" content="([^"]+)"/i)?.[1];
 if(!title||!summary||/borrador|vista de prueba/i.test(title+summary))throw Error('Metadatos incompletos '+route);
 const brand='Arquitectura de la Inversión';
 const image=origin+'/'+asset('assets/logo-ai.png');
 const cardTitle=title.replace(/ (?:·|\|) (?:Arquitectura de la Inversión|Diccionario del Inversor)$/,'');
 const article=/<meta property="og:type" content="article"/.test(s);
 const tags={
  'og:type':article?'article':'website','og:site_name':brand,'og:url':origin+route,
  'og:title':cardTitle,'og:description':summary,'og:image':image,'og:image:type':'image/png',
  'og:image:width':'400','og:image:height':'400','og:image:alt':'Logo de '+brand,
  'twitter:card':'summary','twitter:site':'@tesinversion','twitter:title':cardTitle,
  'twitter:description':summary,'twitter:image':image,'twitter:image:alt':'Logo de '+brand
 };
 s=s.replace(/<meta\s+(?:name|property)=["'](?:og|twitter):[^>]+>/gi,'')
  .replace('</head>',()=>Object.entries(tags).map(([name,value])=>'<meta '+(name.startsWith('og:')?'property':'name')+'="'+name+'" content="'+value.replaceAll('"','&quot;')+'">').join('')+'</head>');
 put(p,s);
}
for(const m of read('assets/dictionary-app.js').matchAll(/\/(assets\/optimized\/[\w.-]+\.webp)/g))asset(m[1]);
put('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(r=>'<url><loc>'+origin+r+'</loc></url>').join('')+'</urlset>');
put('robots.txt',preview?'User-agent: *\nDisallow: /\n':'User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
put('_headers','/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin\n'+(preview?'  X-Robots-Tag: noindex, nofollow\n':'')+[...versions.values()].filter(x=>/\.(css|js)$/.test(x)).map(x=>'/'+x+'\n  Cache-Control: public, max-age=31536000, immutable\n').join(''));
put('404.html','<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Página no encontrada · Arquitectura de la Inversión</title><style>body{font:1.1rem/1.6 system-ui;color:#182956;background:#f6f8fc;margin:15vh auto;padding:1.5rem;max-width:36rem}a{color:#204bad}h1{line-height:1.15}</style><main><p>Arquitectura de la Inversión</p><h1>No encontramos esta página</h1><p>El enlace puede haber cambiado. Puedes volver al <a href="/">inicio</a>, buscar en el <a href="/diccionario/">diccionario</a> o abrir las <a href="/calculadoras/">calculadoras</a>.</p></main></html>');
if([...versions.keys()].some(p=>/^assets\/(?:sec-pilot|scanner-|account-auth|account-session)/.test(p)))throw Error('Recurso privado en el paquete de lanzamiento');
if(preview){put('__qa/index.html',read('scripts/qa-launch.html'));put('__qa/qa.js',read('scripts/qa-launch.js').replace('__ROUTES__',JSON.stringify(routes)));}
console.log('Launch pages:',pages.length,'assets:',versions.size);
