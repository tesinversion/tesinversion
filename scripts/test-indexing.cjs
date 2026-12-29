const fs=require('node:fs'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync('public-launch/'+p,'utf8');
const site='https://tesinversion.com';
const urls=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
const expected=["/","/diccionario/","/calculadoras/","/contacto/","/calculadoras/roic/","/calculadoras/ebitda/","/calculadoras/posicion-financiera/","/calculadoras/cagr/","/calculadoras/working-capital/","/calculadoras/free-cash-flow/","/calculadoras/per/","/roic/","/wacc/","/dcf/","/flujo-de-caja-libre/","/margen-de-seguridad/","/privacidad/","/condiciones/"].map(route=>site+route);
assert.deepEqual([...urls].sort(),[...expected].sort());
assert.equal(new Set(urls).size,expected.length);
assert.ok(read('robots.txt').includes('Allow: /\nSitemap: '+site+'/sitemap.xml'));
assert.doesNotMatch(read('_headers'),/noindex/i);
const image=fs.readFileSync('public-launch/assets/logo-ai.png');
assert.equal(image.readUInt32BE(16),400);
assert.equal(image.readUInt32BE(20),400);
const titles=new Set(),summaries=new Set();
for(const url of urls){
 assert.ok(url.startsWith(site+'/')&&url.endsWith('/'));
 const head=read(url.slice(site.length+1)+'index.html').split('</head>')[0];
 assert.ok(head.includes('<link rel="canonical" href="'+url+'">'));
 assert.ok(head.includes('<meta name="robots" content="index,follow">'));
 assert.doesNotMatch(head,/<meta[^>]+noindex/i);
 titles.add(head.match(/<title>([^<]+)<\/title>/)[1]);
 summaries.add(head.match(/<meta name="description" content="([^"]+)"/)[1]);
}
assert.equal(titles.size,expected.length);
assert.equal(summaries.size,expected.length);
assert.match(read('404.html'),/name="robots" content="noindex"/);
console.log('SEO: 18 rutas públicas aprobadas, únicas y 404 excluida');
