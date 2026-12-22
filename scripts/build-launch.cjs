// Build a separate, allowlisted launch candidate. Source pages remain editable.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'public-launch');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const put=(p,data)=>{const dest=path.join(out,p);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,data)};
fs.rmSync(out,{recursive:true,force:true});
const pages=JSON.parse(read('data/site-layout.json')).pages.map(p=>p.path)
 .filter(p=>/^(?:index|(?:diccionario|calculadoras(?:\/[a-z-]+)?|contacto|roic|wacc|dcf|margen-de-seguridad|flujo-de-caja-libre)\/index)\.html$/.test(p))
 .concat(['privacidad/index.html','condiciones/index.html']);
if(pages.length!==17)throw Error('Revisar catálogo de lanzamiento: '+pages.length);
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
    .replace('const enabled=production&&', "const enabled=production&&!location.pathname.startsWith('/contacto')&&")
    .replace('allow_google_signals:false', 'cookie_expires:MAX_AGE/1000,cookie_update:false,allow_google_signals:false')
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
 privacidad:'<h1>Política de privacidad</h1><p>Puedes leer las guías y usar las calculadoras sin crear una cuenta.</p><h2>Datos que se guardan en tu dispositivo</h2><p>Las cifras y los archivos CSV se procesan en tu navegador. Los PDF se generan allí mismo. Si añades resultados a un informe, la selección se conserva en la pestaña hasta que la vacíes o cierres la sesión de navegación. Los favoritos y las preferencias del diccionario se guardan en tu navegador. Puedes eliminarlos borrando los datos del sitio.</p><h2>Cookies y medición de visitas</h2><p>Tu navegador guarda tu elección durante 180 días. Al vencer ese plazo, volvemos a pedirte permiso. Puedes rechazar las cookies de análisis y seguir usando las herramientas. Si aceptas la medición, Google Analytics recibe información sobre las páginas que visitas y cómo usas el sitio, incluidos los clics en enlaces a Substack. La página de contacto queda fuera de esta medición. Puedes cambiar tu decisión en «Preferencias de cookies», al pie de la página. Si retiras el permiso, desactivamos la medición y eliminamos las cookies de Google Analytics accesibles desde este sitio.</p><h2>Contacto y suscripciones</h2><p>El formulario abre tu aplicación de correo. Solo recibimos el mensaje si lo envías. Usamos la información que compartes para atender tu consulta. Substack gestiona las suscripciones de acuerdo con su <a href="https://substack.com/privacy">política de privacidad</a>.</p><h2>Alojamiento y proveedores</h2><p>Netlify aloja esta web y puede registrar datos técnicos, como la dirección IP y las solicitudes recibidas, para mantener el servicio y protegerlo. Los proveedores pueden procesar datos fuera de Costa Rica.</p><h2>Consultas sobre tus datos</h2><p>Para consultar o corregir tus datos, solicitar su eliminación o retirar tu consentimiento, escribe a <a href="mailto:info@tesinversion.com">info@tesinversion.com</a>.</p>',
 condiciones:'<h1>Condiciones de uso</h1><h2>Contenido educativo</h2><p>Comparto mi análisis y opinión como inversor individual. El contenido es educativo e informativo. No constituye recomendación de compra, venta ni asesoramiento financiero. Invertir implica riesgos, incluida la posible pérdida del capital.</p><h2>Calculadoras e informes</h2><p>Puedes utilizar las seis calculadoras de forma gratuita, introducir cifras manualmente o importar un CSV. Los resultados dependen de los datos, las unidades y los supuestos que elijas. Comprueba las cifras en los informes originales de cada empresa y revisa las fórmulas antes de utilizar los resultados.</p><h2>Enlaces externos</h2><p>Al abrir un artículo o suscribirte en Substack, se aplican las condiciones de esa plataforma.</p><h2>Contacto</h2><p>Si encuentras un error, escribe a <a href="mailto:info@tesinversion.com">info@tesinversion.com</a> e indica la página y el cálculo que revisaste. Evita incluir información financiera personal. Puedes consultar la <a href="/privacidad/">política de privacidad</a>.</p>'
};

for(const [i,p] of pages.entries()){
 const route=routes[i],key=p.split('/')[0];
 let s=read(p).replace(/<a href="\/escaner\/"[^>]*>Escáner<\/a>/g,'')
 .replace(/<div class="preview">[^<]+<\/div>/g,'')
 .replace(/<article class="card"><div class="card-art scanner-art"[\s\S]*?<\/article>/g,'')
 .replace('#explorar .cards{grid-template-columns:repeat(4,minmax(0,1fr))}','#explorar .cards{grid-template-columns:repeat(3,minmax(0,1fr))}')
 .replace('#explorar .cards{grid-template-columns:repeat(2,minmax(0,1fr))}','#explorar .cards{grid-template-columns:repeat(3,minmax(0,1fr))}')
 .replace(/<section class="ai-premium-teaser"[\s\S]*?<\/section>/g,'')
 .replace('Acceso libre: introduce las cifras o importa un CSV. La conexión SEC está en pruebas.','Introduce las cifras manualmente o importa un archivo CSV. Puedes descargar tus resultados en PDF.')
 .replace('Vista de prueba: al pulsar Enviar se abre tu aplicación de correo. Debes confirmar el envío allí; la web no guarda estos datos.','Se abrirá tu aplicación de correo para que revises y envíes el mensaje. La web no guarda estos datos.')
 .replace('disabled>Enviar</button>','disabled>Preparar correo</button>')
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
    .replace('<div id="app">','<div id="app" style="display:block" inert>')
    .replace('<!-- dynamic content here -->',intro+'<p role="status">Cargando el diccionario…</p><noscript>Activa JavaScript para buscar términos y hacer los test.</noscript>')
    .replace('<script src="/assets/dictionary-app.js" defer>', '<script src="/assets/dictionary-app.js" defer onerror="document.querySelector(\'#mainContent [role=status]\').textContent=\'No se pudo cargar el diccionario. Recarga la página.\'">');
 }
 if(route==='/calculadoras/working-capital/')s=s
  .replace(/Añade el ejercicio del formulario[^<]+/,'Añade el ejercicio actual o introduce otro año y completa sus cifras. Puedes editar o quitar cualquier fila.')
  .replace(/Prueba el ejemplo Apple 2020–2025[^<]+/,'Si estás usando el ejemplo de Apple, elige un año de 2020 a 2025 para cargar sus cifras. Para otras empresas, usa «Añadir manualmente».')
  .replace('>Añadir período</button>','>Cargar año de Apple</button>')
  .replace(/La tabla histórica se conserva[^<]+/,'El histórico se conserva mientras mantengas abierta esta página. Importar un CSV no cambia las filas añadidas. Descarga el PDF antes de salir.')
  .replace(/La importación automática SEC requiere[^']+/,'Selecciona un año de Apple entre 2020 y 2025 o usa «Añadir manualmente».')
  .replace(' del ejemplo verificado Apple (sin consulta ni consumo de cupo).',' del ejemplo de Apple.');
 s=s.replace('Esta es una definición educativa habitual, no una fórmula universal ni la metodología propia del Escáner.','Las empresas pueden definir el flujo de caja libre de distintas maneras. Antes de comparar dos cifras, revisa qué inversiones descuenta cada una.')
  .replace('Aquí comparto el proceso que utilizo para analizar empresas, desde entender su modelo de negocio hasta revisar sus estados financieros, sus riesgos y su valoración. Encontrarás conceptos, calculadoras y ejemplos que te ayudarán a interpretar sus cifras y aplicar ese proceso a tus propias inversiones.','Cuando analizo una empresa, empiezo por entender cómo gana dinero. Después reviso sus estados financieros, sus riesgos y cuánto podría valer. Aquí comparto ese proceso con ejemplos, guías y calculadoras que puedes usar con las empresas que te interesan.')
  .replace('Elige el recurso que necesitas.','Puedes buscar un concepto, hacer un cálculo o leer un análisis.')
  .replace('Elige la métrica que necesitas. Cada calculadora tiene sus propios datos, fórmulas y resultados.','Empieza con un ejemplo o introduce las cifras de la empresa que estás analizando.')
  .replace('¿Cuánto beneficio genera cada 100 de capital invertido?', '¿Cuánto beneficio operativo después de impuestos genera la empresa por cada 100 dólares de capital invertido?')
  .replace('<button id="contact-send"', '<p class="ai-contact-note">Usaré tu nombre, correo y mensaje para responder tu consulta si decides enviarla. Consulta la <a href="/privacidad/">política de privacidad</a>.</p><button id="contact-send"')
  .replace('¿Cuánto beneficio operativo genera la empresa por cada 100 de ingresos?', 'De cada 100 dólares de ingresos, ¿cuánto queda como EBITDA y cuánto como beneficio operativo?')
  .replace('</head>','<style>main h1,main h2{text-wrap:balance}main p{text-wrap:pretty}body .ai-site-header .ai-brand small{letter-spacing:.01em} .ai-member-legal a{overflow-wrap:anywhere} .ai-home .hero h1 span{display:inline-block} @media(min-width:681px) and (max-width:900px){#explorar .cards{grid-template-columns:1fr}#explorar .card{display:grid;grid-template-columns:32% 1fr;align-items:center}} @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto!important}}</style></head>');
 if(legal[key])s=s.replace('</head>','<meta name="description" content="'+(key==='privacidad'?'Conoce cómo se procesan tus datos, qué se guarda en tu navegador y cómo gestionar tus preferencias de cookies.':'Consulta las condiciones de uso del contenido educativo, las calculadoras financieras y los informes descargables.')+'"></head>');
 if(legal[key])s=s.replace(' (borrador)','').replace(/(<main[^>]*>)[\s\S]*?<\/main>/,'$1'+legal[key]+'</main>');
 if(p==='index.html')s=s.replace(/<meta name="description"[^>]*>/,'<meta name="description" content="Aprende a analizar empresas con seis calculadoras gratuitas, un diccionario financiero y guías de análisis fundamental y valoración.">');
 if(!s.includes('name="description"'))s=s.replace('</head>','<meta name="description" content="'+(s.match(/<title>(.*?)<\/title>/)?.[1]||'Arquitectura de la Inversión')+'"></head>');
 s=s.replace(/(href|src)=["']\/(assets\/[\w./-]+)(?:\?[^"']*)?["']/g,(_,attr,file)=>attr+'="/'+asset(file)+'"');
 if(/\/calculadoras\/beneficio-neto\/|\/escaner\/|\/cuenta\/|\/laboratorio\/|\/membresia\/|Vista de prueba|BORRADOR DE PRUEBA|En pruebas ·|sec-pilot\.js/i.test(s))throw Error('Revisar ruta '+p);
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
put('_headers','/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n'+(preview?'  X-Robots-Tag: noindex, nofollow\n':'')+[...versions.values()].filter(x=>/\.(css|js)$/.test(x)).map(x=>'/'+x+'\n  Cache-Control: public, max-age=31536000, immutable\n').join(''));
put('404.html','<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Página no encontrada · Arquitectura de la Inversión</title><style>body{font:1.1rem/1.6 system-ui;color:#182956;background:#f6f8fc;margin:15vh auto;padding:1.5rem;max-width:36rem}a{color:#204bad}h1{line-height:1.15}</style><main><p>Arquitectura de la Inversión</p><h1>No encontramos esta página</h1><p>El enlace puede haber cambiado. Puedes volver al <a href="/">inicio</a>, buscar en el <a href="/diccionario/">diccionario</a> o abrir las <a href="/calculadoras/">calculadoras</a>.</p></main></html>');
if([...versions.keys()].some(p=>/^assets\/(?:sec-pilot|scanner-|account-auth|account-session)/.test(p)))throw Error('Recurso privado en el paquete de lanzamiento');
console.log('Launch pages:',pages.length,'assets:',versions.size);
