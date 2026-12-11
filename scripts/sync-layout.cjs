// Render shared layout at development time. No runtime requests or dependencies.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const cfg=JSON.parse(read('data/site-layout.json')),header=read('scripts/partials/header.html').trim(),footer=read('scripts/partials/footer.html').trim();
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function renderHeader(p){
 const top=p.embedded?' target="_top"':'';
 const nav=cfg.links.map(({label,href})=>'<a'+(href==='/contacto/'?' class="ai-contact-nav"':'')+' href="'+esc(href)+'"'+top+(p.active===href?' aria-current="'+esc(p.current)+'"':'')+'>'+esc(label)+'</a>').join('')+
 '<a href="'+esc(cfg.newsletter.href)+'"'+top+' class="ai-newsletter" aria-label="Newsletter: suscribirse"><span class="ai-newsletter-long">'+esc(cfg.newsletter.label)+'<span class="ai-newsletter-arrow" aria-hidden="true"> ↗</span></span><span class="ai-newsletter-short" aria-hidden="true">'+esc(cfg.newsletter.short)+'</span></a>';
 return header.replace('{{TOP}}',top).replace('{{NAV}}',nav);
}
function renderFooter(p){return footer.replace('{{NOTE}}',p.embedded?'<p>Los cálculos y los archivos CSV se procesan en tu navegador.</p>':'');}
const guides=JSON.parse(read('data/paginas-seo.json'));
for(const guide of guides){const p=guide.slug+'/index.html';if(!cfg.pages.some(x=>x.path===p))cfg.pages.push({path:p,active:'/diccionario/',current:'page',embedded:false});}
const check=process.argv.includes('--check');let changed=0;
assert.equal(new Set(cfg.pages.map(p=>p.path)).size,cfg.pages.length,'Duplicate page');
for(const p of cfg.pages){
 const old=read(p.path),headers=old.match(/<header class="ai-site-header">[\s\S]*?<\/header>/g),footers=old.match(/<footer(?:\s[^>]*)?>[\s\S]*?<\/footer>/g);
 assert.equal(headers?.length,1,p.path+' header');assert.equal(footers?.length,1,p.path+' footer');
 const next=old.replace(headers[0],renderHeader(p)).replace(footers[0],renderFooter(p));
 assert.ok(!next.includes('{{NAV}}')&&!next.includes('{{NOTE}}'),p.path+' marker');
 if(next!==old){changed++;if(!check)fs.writeFileSync(path.join(root,p.path),next);else console.error('Desactualizado: '+p.path);}
}
console.log('LAYOUT '+cfg.pages.length+' pages/templates; '+changed+' changed');
if(check&&changed)process.exitCode=1;
