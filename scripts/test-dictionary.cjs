// Pruebas de regresión del diccionario sin dependencias externas. Node 22.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const source=JSON.parse(read('data/terminos.json')),app=read('assets/dictionary-app.js'),bundle=read('assets/terminos.js');
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function cut(a,b){const i=app.indexOf(a),j=app.indexOf(b,i);assert.ok(i>=0&&j>i,'No se encuentra '+a);return app.slice(i,j);}
const sandbox={window:{}};vm.runInNewContext(bundle,sandbox);
const cats=JSON.parse(app.match(/const CATS = (\{[^\n]+\});/)[1]);
const search=new Function('TERMS','CATS',cut('function normalizeForSearch','function getShortEnglishName')+';return {getSearchResults,normalizeForSearch};')(source,cats);
const formula=new Function('TERMS',cut('function getFormulaTerms','function copyFormula')+';return getFormulaTerms();')(source);
const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
const fav=new Function('TERMS','localStorage','let favoriteTermIds=new Set();'+cut('function loadFavorites','function updateFavoriteButton')+';return {loadFavorites,saveFavorites,isFavoriteTerm,add:id=>favoriteTermIds.add(id),remove:id=>favoriteTermIds.delete(id)};')(source,localStorage);
const ids=source.map(t=>t.id);
test('JSON y JS coinciden',()=>assert.equal(JSON.stringify(sandbox.window.DICTIONARY_TERMS),JSON.stringify(source)));
test('169 conceptos y IDs únicos',()=>{assert.equal(source.length,169);assert.equal(new Set(ids).size,169)});
test('11 categorías',()=>assert.equal(new Set(source.map(t=>t.cat)).size,11));
test('62 fórmulas',()=>assert.equal(formula.length,62));
test('Sintaxis de JavaScript',()=>assert.doesNotThrow(()=>new vm.Script(app)));
for(const t of source)test('Nombre exacto: '+t.id,()=>assert.equal(search.getSearchResults(t.es)[0]?.id,t.id));
for(const [q,id] of [['ROIC','roic'],['EBITDA','ebitda'],['accion','accion'],['Intrinsic Value','intrinseco'],['arrendamientos operativos','operating-leases']])test('Búsqueda: '+q,()=>assert.equal(search.getSearchResults(q)[0]?.id,id));
for(const [q,id] of [['CAGR','cagr'],['flujo de caja libre','fcf'],['  Ganancia neta  ','beneficio-neto'],['Return on Invested Capital','roic'],['Net Debt','deudaneta']])test('Alias o sigla exacta: '+q,()=>assert.equal(search.getSearchResults(q)[0]?.id,id));
test('Consulta vacía',()=>assert.equal(search.getSearchResults('').length,0));
test('Sin coincidencia',()=>assert.equal(search.getSearchResults('zzzzzz-no-existe').length,0));
test('Normalización',()=>assert.equal(search.normalizeForSearch('  ACCIÓN  '),'accion'));
test('Favoritos: cargar y filtrar',()=>{storage.set('dictionaryFavorites',JSON.stringify(['roic','id-inexistente']));fav.loadFavorites();assert.ok(fav.isFavoriteTerm('roic'));assert.ok(!fav.isFavoriteTerm('id-inexistente'));});
test('Favoritos: guardar',()=>{fav.add('ebitda');fav.saveFavorites();assert.ok(JSON.parse(storage.get('dictionaryFavorites')).includes('ebitda'));});
test('Favoritos: quitar',()=>{fav.remove('roic');fav.saveFavorites();assert.ok(!JSON.parse(storage.get('dictionaryFavorites')).includes('roic'));});
test('Favoritos: recuperar almacenamiento corrupto',()=>{storage.set('dictionaryFavorites','invalid');fav.loadFavorites();assert.ok(!fav.isFavoriteTerm('ebitda'));});
const related=new Function('TERMS',cut('const RELATED_TERMS =','function renderRelatedTerms')+';return {getRelatedTerms,RELATED_TERMS};')(source);
test('169 fichas con definición, inglés y ejemplo',()=>assert.ok(source.every(t=>t.definition?.trim()&&t.en?.trim()&&t.example?.trim())));
test('Relaciones válidas, sin duplicados ni referencias a sí mismas',()=>{for(const t of source){const links=related.getRelatedTerms(t);assert.ok(links.length<=4);assert.equal(new Set(links.map(x=>x.id)).size,links.length);assert.ok(links.every(x=>x.id!==t.id&&ids.includes(x.id)));}});
test('Referencias manuales existentes',()=>{for(const [id,links] of Object.entries(related.RELATED_TERMS)){assert.ok(ids.includes(id));assert.ok(links.every(x=>ids.includes(x)));}});
const formulaAPI=new Function('TERMS','CATS',cut('function getFormulaTerms','function copyFormula')+cut('function normalizeForSearch','function getShortEnglishName')+';return {filterFormulaTerms,FORMULA_TOOLS,FORMULA_NOTES};')(source,cats);
test('Filtros de fórmulas',()=>{assert.equal(formulaAPI.filterFormulaTerms('').length,62);assert.ok(formulaAPI.filterFormulaTerms('ROIC').some(t=>t.id==='roic'));assert.ok(formulaAPI.filterFormulaTerms('','rentabilidad').every(t=>t.cat==='rentabilidad'));assert.equal(formulaAPI.filterFormulaTerms('zzzz-no-existe').length,0);});
test('Conexiones a seis calculadoras',()=>{assert.equal(new Set(Object.values(formulaAPI.FORMULA_TOOLS).map(v=>v[0])).size,6);for(const [id,[slug]] of Object.entries(formulaAPI.FORMULA_TOOLS)){assert.ok(ids.includes(id));assert.ok(fs.existsSync('calculadoras/'+slug+'/index.html'));}});
console.log('TOTAL '+passed+' pruebas superadas');
