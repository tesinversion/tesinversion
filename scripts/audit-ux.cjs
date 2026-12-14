// F06.3 — auditoría de navegador reproducible, sin credenciales ni datos de usuarios.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const axe=require.resolve('axe-core/axe.min.js');
const root='http://127.0.0.1:8765';
const routes=['/','/diccionario/','/calculadoras/','/calculadoras/roic/','/calculadoras/ebitda/','/calculadoras/posicion-financiera/','/calculadoras/beneficio-neto/','/calculadoras/cagr/','/calculadoras/working-capital/','/roic/','/wacc/','/dcf/','/flujo-de-caja-libre/','/margen-de-seguridad/','/contacto/','/cuenta/'];
const widths=[320,390,768,1440],report={views:[],functional:[],issues:[]};
const output='ux-audit';fs.mkdirSync(output,{recursive:true});
(async()=>{
const browser=await chromium.launch({headless:true});
for(const width of widths){
 const context=await browser.newContext({viewport:{width,height:width<768?844:1000},reducedMotion:'reduce'});
 // Avoid sending analytics or user context to external origins. This also makes the local check deterministic.
 await context.route('**/*',route=>route.request().url().startsWith(root)?route.continue():route.abort());
 for(const route of routes){
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   const res=await page.goto(root+route,{waitUntil:'domcontentloaded',timeout:20000});
   await page.waitForTimeout(150);
   const audit=async(view)=>{
    const dimensions=await page.evaluate(()=>{
     const w=document.documentElement.clientWidth;
     return {width:w,scrollWidth:document.documentElement.scrollWidth,headerCount:document.querySelectorAll('.ai-site-header').length,footerCount:document.querySelectorAll('footer').length,offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&r.right>w+2&&s.position!=='fixed'&&s.visibility!=='hidden'&&s.display!=='none'}).slice(0,8).map(e=>({tag:e.tagName,cls:String(e.className).slice(0,80),width:Math.round(e.getBoundingClientRect().width)}))};
    });
    await page.addScriptTag({path:axe});
    const ax=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary})).slice(0,12),count:v.nodes.length}))});
    const item={route,width,view,status:res.status(),dimensions,errors:[...errors],accessibility:ax};report.views.push(item);
    if(res.status()!==200||dimensions.scrollWidth>dimensions.width+2||dimensions.headerCount!==1||dimensions.footerCount!==1||errors.length||ax.length)report.issues.push(item);
    if(width===390||width===1440){const name=route.replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'inicio';await page.screenshot({path:output+'/'+name+'-'+view+'-'+width+'.png',fullPage:true,timeout:20000});}
   };
   if(route==='/'){
    const banner=page.locator('#ai-cookie-banner'),settings=page.locator('#ai-cookie-settings');
    const initialChoice=await banner.isVisible();
    const noAnalytics=()=>page.locator('script[src*="googletagmanager.com"]').count();
    const before=(await noAnalytics())===0;
    await banner.locator('[data-cookie="reject"]').click();
    const rejected=!(await banner.isVisible())&&(await page.evaluate(()=>JSON.parse(localStorage.getItem('ai-cookie-consent-v1')).analytics))===false;
    await page.reload({waitUntil:'domcontentloaded'});
    const persists=!(await banner.isVisible())&&(await noAnalytics())===0;
    await page.getByRole('button',{name:'Preferencias de cookies',exact:true}).click();
    const configurable=await settings.isVisible()&&!(await settings.locator('#ai-cookie-analytics').isChecked());
    await settings.locator('#ai-cookie-analytics').check();
    await settings.locator('[data-cookie="save"]').click();
    const accepted=(await page.evaluate(()=>JSON.parse(localStorage.getItem('ai-cookie-consent-v1')).analytics))===true&&(await noAnalytics())===0;
    await page.getByRole('button',{name:'Preferencias de cookies',exact:true}).click();
    await settings.locator('[data-cookie="reject"]').click();
    const revoked=(await page.evaluate(()=>JSON.parse(localStorage.getItem('ai-cookie-consent-v1')).analytics))===false&&(await noAnalytics())===0;
    const privacyCheck={route,width,block:'H07',initialChoice,before,rejected,persists,configurable,accepted,revoked};
    report.functional.push(privacyCheck);if(Object.entries(privacyCheck).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(privacyCheck);
   }
   await audit('initial');
   if(route==='/'){
    const hero=page.locator('section.hero');
    const heroData=await hero.evaluate(e=>({
     oneTitle:e.querySelectorAll('h1').length===1,
     labelled:e.getAttribute('aria-labelledby')===e.querySelector('h1').id,
     graphic:!!e.querySelector('.visual-flow[role="img"][aria-label]'),
     assumption:e.querySelector('.board-note')?.textContent.includes('20%')===true,
     illustrative:e.querySelector('.board-tag').textContent.includes('ilustrativo'),
     layout:e.scrollWidth<=e.clientWidth+2,
     links:[...e.querySelectorAll('a')].every(a=>a.getBoundingClientRect().height>=44)
    }));
    const explore=hero.locator('a[href="#explorar"]');await explore.click();
    const resourceJump=await page.evaluate(()=>location.hash==='#explorar'&&!!document.getElementById('explorar'));
    const subscribe=(await hero.locator('.buttons a.outline').getAttribute('href'))==='https://tesinversion.substack.com/subscribe';
    const calc=(await hero.locator('.board-link').getAttribute('href'))==='/calculadoras/';
    const heroCheck={route,width,block:'H02',...heroData,resourceJump,subscribe,calc};
    report.functional.push(heroCheck);if(Object.entries(heroCheck).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(heroCheck);

    const cards=page.locator('#explorar .cards > .card');
    const resources=await cards.evaluateAll(es=>es.map(e=>{const a=e.querySelector('.small-link'),r=e.getBoundingClientRect(),ar=a.getBoundingClientRect();return {title:e.querySelector('h3').textContent,href:a.getAttribute('href'),target:ar.height>=44,fit:ar.right<=r.right+1&&ar.left>=r.left-1,decorative:e.querySelector('.card-art').getAttribute('aria-hidden')==='true',status:e.querySelector('.status').textContent,links:e.querySelectorAll('a').length};}));
    const expected=['/diccionario/','/calculadoras/','/escaner/','https://tesinversion.substack.com/'];
    const destinations=await Promise.all(expected.slice(0,3).map(async href=>(await context.request.get(root+href)).status()===200));
    const cardCheck={route,width,block:'H03',count:resources.length===4,order:resources.every((x,i)=>x.href===expected[i]),targets:resources.every(x=>x.target&&x.fit&&x.links===1),decorative:resources.every(x=>x.decorative),availability:resources[2]?.status.includes('En pruebas')===true,destinations:destinations.every(Boolean)};
    report.functional.push(cardCheck);if(Object.entries(cardCheck).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(cardCheck);
    const homeSearch=page.locator('#explorar .search form'),input=homeSearch.locator('input');
    await input.fill('   ');
    const rejectsBlank=await input.evaluate(e=>!e.checkValidity());
    await input.fill('ROIC');
    const realQuery=await input.evaluate(e=>e.checkValidity());
    await Promise.all([page.waitForURL(u=>u.pathname==='/diccionario/'&&u.searchParams.get('q')==='ROIC'),homeSearch.locator('button').click()]);
    await page.locator('.search-hd h2').waitFor({state:'visible'});
    const searchResults=(await page.locator('.search-hd h2').innerText()).includes('ROIC')&&(await page.locator('.terms-list').count())>0;
    await page.goto(root+'/#explorar',{waitUntil:'domcontentloaded'});
    await page.locator('.ai-menu-toggle').waitFor({state:'attached'});
    const toolLinks=['/calculadoras/roic/','/calculadoras/ebitda/','/calculadoras/posicion-financiera/','/calculadoras/beneficio-neto/','/calculadoras/cagr/','/calculadoras/working-capital/'];
    const guideLinks=['/roic/','/flujo-de-caja-libre/','/wacc/','/dcf/','/margen-de-seguridad/'];
    const actualTools=await page.locator('#calculadoras .ai-home-tool').evaluateAll(es=>es.map(e=>e.getAttribute('href')));
    const actualGuides=await page.locator('#explorar .guide-links a').evaluateAll(es=>es.map(e=>e.getAttribute('href')));
    const homeTargets=await Promise.all([...toolLinks,...guideLinks].map(async href=>(await context.request.get(root+href)).status()===200));
    const example=await page.locator('#calculadoras .hero-demo').evaluate(e=>e.querySelector('.value').textContent.includes('24,64')&&e.querySelector('.home-roic-note').textContent.includes('22,5%')&&e.querySelector('.home-roic-source').href.includes('sec.gov/Archives/'));
    const homeCheck={route,width,block:'H04',rejectsBlank,realQuery,searchResults,tools:JSON.stringify(actualTools)===JSON.stringify(toolLinks),guides:JSON.stringify(actualGuides)===JSON.stringify(guideLinks),destinations:homeTargets.every(Boolean),example};
    report.functional.push(homeCheck);if(Object.entries(homeCheck).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(homeCheck);
    const articleLinks=['https://tesinversion.substack.com/p/como-analizar-una-empresa-en-bolsa','https://tesinversion.substack.com/p/como-analizar-el-balance-general','https://tesinversion.substack.com/p/como-analizar-un-estado-de-resultados'];
    const readingCards=await page.locator('#articulos .article-grid > a.article').evaluateAll(es=>es.map(e=>({href:e.getAttribute('href'),title:!!e.querySelector('h3')?.textContent.trim(),decorative:e.querySelector('svg')?.getAttribute('aria-hidden')==='true',fit:e.scrollWidth<=e.clientWidth+2,target:e.querySelector('.arrow').getBoundingClientRect().height>=44,oneLink:e.querySelectorAll('a').length===0})));
    const free=await page.locator('#recurso-gratuito').evaluate(e=>({link:e.querySelector('a').href==='https://tesinversion.substack.com/p/pdf-plantilla-gratuita-25-preguntas',access:e.querySelector('.resource-access').textContent.includes('suscribirte gratis'),target:e.querySelector('a').getBoundingClientRect().height>=44}));
    const readingCheck={route,width,block:'H05',count:readingCards.length===3,order:readingCards.every((x,i)=>x.href===articleLinks[i]),cards:readingCards.every(x=>x.title&&x.decorative&&x.fit&&x.target&&x.oneLink),archive:(await page.locator('#articulos .section-head .small-link').getAttribute('href'))==='https://tesinversion.substack.com/archive',freeResource:free.link&&free.access&&free.target};
    report.functional.push(readingCheck);if(Object.entries(readingCheck).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(readingCheck);
    const subscription='https://tesinversion.substack.com/subscribe';
    const newsletter=await page.locator('#newsletter').evaluate(e=>({labelled:e.getAttribute('aria-labelledby')===e.querySelector('h3').id,free:e.querySelector('.eyebrow').textContent.includes('gratuita'),destination:e.querySelector('a').href,oneLink:e.querySelectorAll('a').length===1,target:e.querySelector('a').getBoundingClientRect().height>=44,fit:e.scrollWidth<=e.clientWidth+2,noForm:e.querySelectorAll('form,input').length===0,external:e.querySelector('.newsletter-note').textContent.includes('Substack')}));
    const allSubscribe=await page.locator('header .ai-newsletter,.hero .buttons a.outline,#newsletter a.pill').evaluateAll(es=>es.map(a=>a.href));
    // Verify actual browser navigation, intercept external page so no subscription or tracking occurs.
    const subPage=await context.newPage();let requested=false;
    try{
     await subPage.route(subscription,async route=>{requested=true;await route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Subscription navigation test</title><p>External destination intercepted.</p>'});});
     await subPage.goto(root+'/#newsletter',{waitUntil:'domcontentloaded'});
     await Promise.all([subPage.waitForURL(subscription),subPage.locator('#newsletter a.pill').click()]);
    }finally{await subPage.close();}
    const subCheck={route,width,block:'H06',labelled:newsletter.labelled,free:newsletter.free,destination:newsletter.destination===subscription,oneLink:newsletter.oneLink,target:newsletter.target,fit:newsletter.fit,noForm:newsletter.noForm,external:newsletter.external,consistent:allSubscribe.length===3&&allSubscribe.every(x=>x===subscription),navigation:requested};
    report.functional.push(subCheck);if(Object.entries(subCheck).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(subCheck);
    const toggle=page.locator('.ai-menu-toggle'),nav=page.locator('.ai-site-nav');
    const mobile=width<=1050;const visible=await toggle.isVisible();
    const initialNav=await nav.isVisible();let linksVisible=true,closed=true,active=false;
    if(mobile){await toggle.click();linksVisible=await nav.isVisible()&&await nav.locator('a[href="/escaner/"]').isVisible();await audit('menu-open');await page.keyboard.press('Escape');closed=!(await nav.isVisible())&&(await toggle.getAttribute('aria-expanded'))==='false';await toggle.click();}
    await nav.locator('a[href="/#articulos"]').click();
    await page.waitForFunction(()=>location.hash==='#articulos'&&document.querySelector('.ai-site-nav a[href="/#articulos"]').getAttribute('aria-current')==='location');
    active=(await nav.locator('a[href="/"]').getAttribute('aria-current'))===null;
    const result={route,width,headerMobile:mobile,visible:visible===mobile,initialNav:initialNav===!mobile,linksVisible,closed,active,closedAfterLink:!mobile||!(await nav.isVisible())};
    report.functional.push(result);if(Object.entries(result).filter(([k])=>!['route','width','headerMobile'].includes(k)).some(([,v])=>!v))report.issues.push(result);
   }

   const logo=await page.locator('.ai-brand img').evaluate(async img=>{try{await img.decode();return img.naturalWidth>0&&img.src.includes('/assets/optimized/');}catch{return false;}});if(!logo)report.issues.push({route,width,error:'Logo optimizado no cargado'});
   if(route==='/diccionario/'){
    const portraits=await page.evaluate(async()=>{const urls=Object.values(INVESTOR_PROFILE_IMAGES);return Promise.all(urls.map(async src=>{const im=await loadImage(src);return !!im&&im.naturalWidth>0;}));});if(portraits.length!==6||portraits.some(x=>!x))report.issues.push({route,width,error:'Fotografía no cargada'});
    await page.evaluate(()=>showApp());await page.waitForTimeout(100);await audit('indice');
    const indexCheck=await page.locator('#mainContent').evaluate(e=>({title:e.querySelector('h1')?.textContent==='Diccionario del Inversor',categories:e.querySelectorAll('section.idx-section').length,terms:e.querySelectorAll('.idx-link').length,headings:e.querySelectorAll('.idx-section h2').length,stats:[...e.querySelectorAll('.dictionary-index-stats strong')].map(x=>Number(x.textContent))}));
    const expectedStats=await page.evaluate(()=>getDictionaryStats());
    await page.getByRole('button',{name:'Conoce el diccionario',exact:true}).click();
    const welcomeVisible=await page.locator('#welcome').isVisible()&&!(await page.locator('#app').isVisible());
    await audit('bienvenida');
    await page.getByRole('button',{name:'Volver al índice',exact:false}).click();
    const returned=await page.locator('#app').isVisible()&&await page.locator('.dictionary-intro-button').isVisible();
    const d01={route,width,block:'D01',title:indexCheck.title,terms:indexCheck.terms===expectedStats.termsCount,categories:indexCheck.categories===expectedStats.categoriesCount,headings:indexCheck.headings===expectedStats.categoriesCount,stats:JSON.stringify(indexCheck.stats)===JSON.stringify([expectedStats.termsCount,expectedStats.categoriesCount,expectedStats.formulasCount]),welcomeVisible,returned};
    report.functional.push(d01);if(Object.entries(d01).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(d01);

    const dSearch=page.locator('#searchInput'),dOptions=page.locator('#autocomplete [data-id]');
    await dSearch.fill('CAGR');
    await dOptions.first().waitFor({state:'visible'});
    const exact=(await dOptions.first().getAttribute('data-id'))==='cagr';
    await dSearch.press('ArrowDown');
    const keyboard=(await dSearch.getAttribute('aria-activedescendant'))===(await dOptions.first().getAttribute('id'))&&(await dOptions.first().getAttribute('aria-selected'))==='true';
    await dSearch.press('Enter');
    await page.waitForURL(u=>u.hash==='#term=cagr');
    const opensTerm=(await page.locator('#term-cagr').count())===1;
    await dSearch.fill('ROIC');await dSearch.press('Escape');await page.waitForTimeout(180);
    const closes=(await dSearch.getAttribute('aria-expanded'))==='false'&&!(await page.locator('#autocomplete').isVisible());
    await dSearch.fill('EBIDTA');await dOptions.first().waitFor({state:'visible'});
    const typo=(await dOptions.first().getAttribute('data-id'))==='ebitda';
    await dOptions.first().click();await page.waitForURL(u=>u.hash==='#term=ebitda');
    await dSearch.fill('flujo de caja libre');await page.getByRole('button',{name:'Buscar concepto',exact:true}).click();
    await page.locator('.search-hd').waitFor({state:'visible'});
    const submitted=await page.evaluate(()=>new URL(location.href).searchParams.get('q')==='flujo de caja libre'&&!location.hash);
    await page.reload({waitUntil:'domcontentloaded'});await page.locator('.search-hd').waitFor({state:'visible'});
    const reloadSearch=(await dSearch.inputValue())==='flujo de caja libre';
    await page.getByRole('button',{name:'Limpiar búsqueda',exact:true}).click();
    const cleared=await page.evaluate(()=>!new URL(location.href).searchParams.has('q')&&!!document.querySelector('.index-grid'));
    const d02={route,width,block:'D02',exact,keyboard,opensTerm,closes,typo,submitted,reloadSearch,cleared};
    report.functional.push(d02);if(Object.entries(d02).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(d02);
    const catCounts=await page.evaluate(()=>Object.entries(CATS).map(([k])=>[k,TERMS.filter(t=>t.cat===k).length]));
    let categories=true;
    for(const [k,count] of catCounts){await page.evaluate(k=>showAllCat(k),k);categories=categories&&(await page.locator('#termsList article.term-card').count())===count;}
    await page.goto(root+'/diccionario/#term=roic',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.activeElement?.id==='term-roic');
    const direct=await page.evaluate(()=>location.hash==='#term=roic'&&!!document.querySelector('#term-roic h3#term-title-roic'));
    const sections=await page.locator('#term-roic').evaluate(e=>!!e.querySelector('.tc-def p')&&!!e.querySelector('.tc-example p')&&!!e.querySelector('.tc-formula-text'));
    await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.activeElement?.id==='term-roic');
    const reload=await page.evaluate(()=>location.hash==='#term=roic');
    const relatedBtn=page.locator('#term-roic .tc-related-btn').first();
    const relatedId=await page.evaluate(()=>getRelatedTerms(TERMS.find(t=>t.id==='roic'))[0].id);
    await relatedBtn.click();await page.waitForURL(u=>u.hash==='#term='+relatedId);
    const related=await page.locator('#term-'+relatedId).count()===1;
    await page.getByRole('button',{name:'Volver al índice',exact:false}).click();
    const returnIndex=await page.locator('.index-grid').isVisible();
    await page.evaluate(()=>showAllCat('all'));
    const all=await page.locator('#termsList article.term-card').count()===169;
    const unique=await page.evaluate(()=>new Set([...document.querySelectorAll('#termsList .term-card')].map(x=>x.id)).size===169);
    const d03={route,width,block:'D03',categories,direct,sections,reload,related,returnIndex,all,unique};
    report.functional.push(d03);if(Object.entries(d03).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(d03);
    await page.evaluate(()=>showFormulas());await page.waitForTimeout(100);await audit('formulas');
    const formulaCount=await page.locator('#formula-results article.formula-card').count()===62;
    await page.locator('#formula-query').fill('ROIC');
    const formulaFilter=await page.locator('[data-formula-id="roic"]').count()===1&&(await page.locator('#formula-results article.formula-card').count())<62;
    await page.locator('#formula-category').selectOption('rentabilidad');
    const categoryFilter=await page.evaluate(()=>[...document.querySelectorAll('#formula-results [data-formula-id]')].every(e=>TERMS.find(t=>t.id===e.dataset.formulaId).cat==='rentabilidad'));
    const roicLink=await page.locator('[data-formula-id="roic"] a').getAttribute('href')==='/calculadoras/roic/';
    await page.locator('#formula-query').fill('zzzz-no-existe');
    const formulaEmpty=await page.locator('.formula-no-results').isVisible();
    await page.locator('#formula-query').fill('');await page.locator('#formula-category').selectOption('all');
    const restored=await page.locator('#formula-results article.formula-card').count()===62;
    const d04={route,width,block:'D04',formulaCount,formulaFilter,categoryFilter,roicLink,formulaEmpty,restored};
    report.functional.push(d04);if(Object.entries(d04).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(d04);

    await page.evaluate(()=>showQuiz());await page.waitForTimeout(100);await audit('test');
    await page.goto(root+'/diccionario/#test-basico',{waitUntil:'domcontentloaded'});
    const directQuiz=await page.locator('.quiz-question-card').count()===5&&await page.evaluate(()=>location.hash==='#test-basico');
    let quizOK=true;
    for(const level of ['basico','intermedio','avanzado']){
      await page.evaluate(l=>startQuizLevel(l),level);
      const qs=await page.evaluate(()=>activeQuiz.questions.map(q=>q.correct));
      await page.getByRole('button',{name:'Ver resultado',exact:true}).click();
      quizOK=quizOK&&qs.length===5&&(await page.locator('.quiz-warning').innerText()).includes('pregunta 1');
      for(let i=0;i<qs.length;i++)await page.locator('#quiz-question-'+i+' .quiz-option').nth(qs[i]).click();
      await page.getByRole('button',{name:'Ver resultado',exact:true}).click();
      quizOK=quizOK&&(await page.locator('.quiz-result-score').innerText()).includes('5/5')&&(await page.locator('.quiz-review-item.is-correct').count())===5&&(await page.locator('.quiz-option:disabled').count())===20;
    }
    await page.evaluate(()=>startInvestorProfileTest());
    await page.getByRole('button',{name:'Ver mi perfil',exact:true}).click();
    const incomplete=(await page.locator('.quiz-warning').innerText()).includes('pregunta 1');
    for(let i=0;i<12;i++)await page.locator('#profile-question-'+i+' .quiz-option').first().click();
    await page.getByRole('button',{name:'Ver mi perfil',exact:true}).click();
    const profileOK=await page.locator('#profileResult').isVisible()&&(await page.locator('.profile-score-row').count())===6&&(await page.locator('.profile-method-note').innerText()).includes('No constituye asesoramiento');
    await page.getByRole('button',{name:'Generar tarjeta para compartir',exact:true}).click();
    await page.locator('#profileCardPreviewArea canvas').waitFor({state:'visible'});
    const canvasOK=await page.locator('#profileCardPreviewArea canvas').evaluate(c=>c.width===1080&&c.height===1350&&c.toDataURL('image/png').startsWith('data:image/png'));
    const downloadPromise=page.waitForEvent('download',{timeout:8000});await page.getByRole('button',{name:'Descargar tarjeta PNG',exact:true}).click();const download=await downloadPromise;
    const png=download.suggestedFilename().endsWith('.png');
    const d05={route,width,block:'D05',directQuiz,quizOK,incomplete,profileOK,canvasOK,png};report.functional.push(d05);if(Object.entries(d05).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(d05);

    await page.goto(root+'/diccionario/#term=roic',{waitUntil:'domcontentloaded'});
    const favBtn=page.locator('#term-roic [data-fav-id]'),learnBtn=page.locator('#term-roic [data-learned-id]');
    await favBtn.click();await learnBtn.click();
    const savedLocal=await page.evaluate(()=>JSON.parse(localStorage.getItem('dictionaryFavorites')).includes('roic')&&JSON.parse(localStorage.getItem('adi_learned_terms_v1')).includes('roic'));
    await page.reload({waitUntil:'domcontentloaded'});
    const restoredLocal=(await favBtn.getAttribute('aria-pressed'))==='true'&&(await learnBtn.getAttribute('aria-pressed'))==='true';
    await page.evaluate(()=>showIndex());
    const indexProgress=(await page.locator('#learningProgressText').innerText()).includes('1 de 169');
    await page.getByRole('button',{name:'Ver entendidos',exact:true}).click();
    const learnedView=(await page.locator('#dictionary-saved-list .term-card').count())===1&&(await page.locator('#term-roic').count())===1;
    await page.locator('[data-saved-filter="pending"]').click();
    const pending=(await page.locator('#dictionary-saved-list .term-card').count())===168;
    await page.locator('[data-saved-filter="favorites"]').click();
    const favoriteView=(await page.locator('#dictionary-saved-list .term-card').count())===1;
    const tab=await context.newPage();await tab.goto(root+'/diccionario/#term=roic',{waitUntil:'domcontentloaded'});
    await tab.locator('#term-roic [data-fav-id]').click();
    await page.waitForFunction(()=>document.querySelector('#dictionary-saved-count')?.textContent==='0 términos');
    const crossTab=(await page.locator('#dictionary-saved-list .favorites-empty').count())===1;await tab.close();
    await page.evaluate(()=>toggleFavorite('ebitda'));
    await page.locator('[data-saved-filter="learned"]').click();
    page.once('dialog',d=>d.dismiss());await page.getByRole('button',{name:'Reiniciar progreso',exact:true}).click();
    const cancelReset=(await page.locator('#learningProgressText').innerText()).includes('1 de 169');
    page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Reiniciar progreso',exact:true}).click();
    const reset=(await page.locator('#learningProgressText').innerText()).includes('0 de 169')&&(await page.locator('#dictionary-saved-list .term-card').count())===0&&await page.evaluate(()=>JSON.parse(localStorage.getItem('dictionaryFavorites')).includes('ebitda'));
    const d06={route,width,block:'D06',savedLocal,restoredLocal,indexProgress,learnedView,pending,favoriteView,crossTab,cancelReset,reset};
    report.functional.push(d06);if(Object.entries(d06).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(d06);
    await page.evaluate(()=>showIndex());
    const guideURLs=await page.locator('.dictionary-guide-links a').evaluateAll(es=>es.map(e=>e.getAttribute('href')));
    const guideChecks=await Promise.all(guideURLs.map(async href=>(await context.request.get(root+href)).status()===200));
    const d07={route,width,block:'D07',fiveGuides:guideURLs.length===5&&new Set(guideURLs).size===5,guideDestinations:guideChecks.every(Boolean)};
    report.functional.push(d07);if(Object.entries(d07).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(d07);
    await page.evaluate(()=>showFavorites());await page.waitForTimeout(100);await audit('favoritos');
    await page.goto(root+'/diccionario/#term=operating-leases');await page.waitForTimeout(400);await audit('termino');
   }
   if(route==='/calculadoras/'){
    const catalog=await page.locator('.ai-catalog-grid .ai-catalog-card').evaluateAll(es=>es.map(e=>({href:e.getAttribute('href'),name:e.querySelector('h2').textContent,fit:e.scrollWidth<=e.clientWidth+2,cta:e.querySelector('.ai-catalog-card-bottom strong').getBoundingClientRect().height>=44,oneLink:!e.querySelector('a'),icon:e.querySelector('svg')?.getAttribute('aria-hidden')==='true'})));
    const expected=['roic','ebitda','posicion-financiera','beneficio-neto','cagr','working-capital'].map(s=>'/calculadoras/'+s+'/');
    const destinations=await Promise.all(expected.map(async href=>(await context.request.get(root+href)).status()===200));
    const note=await page.locator('.ai-catalog-method').innerText();
    const c01={route,width,block:'C01',count:catalog.length===6,order:JSON.stringify(catalog.map(x=>x.href))===JSON.stringify(expected),cards:catalog.every(x=>x.name&&x.fit&&x.cta&&x.oneLink&&x.icon),destinations:destinations.every(Boolean),method:note.includes('CSV')&&note.includes('SEC')&&note.includes('pruebas'),noDemoLink:await page.locator('.ai-catalog-intro a[href="/cuenta/"]').count()===0,roic:!(await page.locator('.ai-catalog-card').first().innerText()).includes('descontar el efectivo')};
    report.functional.push(c01);if(Object.entries(c01).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(c01);
   }
   if(route.startsWith('/calculadoras/')&&route!=='/calculadoras/'){
    const result=page.locator('#resultados .big').first();
    const initial=await result.innerText();
    await page.locator('#importTab').click();
    const picker=page.locator('#pickCsv');
    const fileChooserPromise=page.waitForEvent('filechooser',{timeout:3000});
    await picker.click();const chooser=await fileChooserPromise;
    await chooser.setFiles({name:'invalido.csv',mimeType:'text/csv',buffer:Buffer.from('campo,valor\ninvalido,1\n')});
    await page.waitForTimeout(100);
    const invalidPreserved=(await result.innerText())===initial;
    await page.locator('#clear').click();const clear=(await result.innerText()).trim()==='—';
    await page.locator('#reset').click();const reset=(await result.innerText())===initial;
    const mobileJump=width<=720?await page.locator('.ai-mobile-result').isVisible():true;
    const resultItem={route,width,initial,invalidPreserved,clear,reset,mobileJump};
    report.functional.push(resultItem);if(!invalidPreserved||!clear||!reset||!mobileJump)report.issues.push(resultItem);
    if(route==='/calculadoras/roic/'){
     await page.locator('#manualTab').click();
     await page.locator('#ebit').fill('-200');
     const negative=(await result.innerText()).startsWith('-')&&(await page.locator('.intro .tag').innerText()).includes('manuales');
     await page.locator('#tax').fill('101');const invalidTax=(await result.innerText()).trim()==='—'&&(await page.locator('#status').innerText()).includes('0–100%');
     await page.locator('#reset').click();await page.locator('#invest').fill('');const missingInvest=(await result.innerText()).trim()==='—';
     await page.locator('#reset').click();await page.locator('#period').selectOption('Q2');const quarter=(await result.innerText())===initial&&(await page.locator('#resultPeriod').innerText()).includes('Q2');
     await page.locator('#currency').selectOption('EUR');const unit=(await page.locator('#resultContext').innerText()).includes('EUR');
     await page.locator('#reset').click();await page.locator('#importTab').click();
     await page.locator('#file').setInputFiles({name:'roic.csv',mimeType:'text/csv',buffer:Buffer.from('campo,valor\nebit,150\ntax,20\nequity,500\nshort,100\nlong,200\ninvest,0')});
     await page.waitForFunction(()=>document.getElementById('fileStatus').textContent.includes('Importado.'));
     const csv=(await result.innerText())==='15,0%'&&(await page.locator('#company').inputValue())==='Datos importados';
     await page.locator('#reset').click();await page.locator('#manualTab').click();
     const c02={route,width,block:'C02',negative,invalidTax,missingInvest,quarter,unit,csv};report.functional.push(c02);if(Object.entries(c02).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(c02);
    }
    if(route==='/calculadoras/ebitda/'){
     await page.locator('#manualTab').click();await page.locator('#da').fill('');
     const missingDA=(await result.innerText()).trim()==='—'&&(await page.locator('#ebitMargin').innerText())!=='—'&&(await page.locator('#status').innerText()).includes('D&A pendiente');
     await page.locator('#reset').click();await page.locator('#revenue').fill('0');
     const zeroRevenue=(await result.innerText())===initial&&(await page.locator('#ebitdaMargin').innerText())==='—'&&(await page.locator('#ebitMargin').innerText())==='—';
     await page.locator('#reset').click();await page.locator('#ebit').fill('-20000');
     const negative=(await result.innerText()).startsWith('-')&&(await page.locator('.intro .tag').innerText()).includes('manuales');
     await page.locator('#reset').click();await page.locator('#period').selectOption('Q2');const quarter=(await result.innerText())===initial&&(await page.locator('#unit').innerText()).includes('Q2');
     await page.locator('#company').fill('Prueba');const contextLabel=(await page.locator('#resultCompany').innerText())==='Prueba';
     await page.locator('#reset').click();await page.locator('#importTab').click();
     await page.locator('#file').setInputFiles({name:'ebitda.csv',mimeType:'text/csv',buffer:Buffer.from('campo,valor\nrevenue,100\nebit,20\nda,5')});
     await page.waitForFunction(()=>document.getElementById('fileStatus').textContent.includes('Cifras importadas.'));
     const csv=(await result.innerText())==='25'&&(await page.locator('#ebitdaMargin').innerText())==='25,00%'&&(await page.locator('#ebitMargin').innerText())==='20,00%'&&(await page.locator('#company').inputValue())==='Datos importados';
     await page.locator('#reset').click();await page.locator('#manualTab').click();
     const c03={route,width,block:'C03',missingDA,zeroRevenue,negative,quarter,contextLabel,csv};report.functional.push(c03);if(Object.entries(c03).filter(([k])=>!['route','width','block'].includes(k)).some(([,v])=>!v))report.issues.push(c03);
    }
    if(route==='/calculadoras/roic/'||route==='/calculadoras/ebitda/'){
     const original=await page.locator('#ebit').inputValue();await page.locator('#secTab').click();
     await page.locator('#secQuery').fill('Microsoft');await page.locator('#secApply').waitFor({state:'visible'});await page.waitForFunction(()=>!document.getElementById('secApply').disabled);
     const previewPreserved=(await page.locator('#ebit').inputValue())===original;
     const previewShown=(await page.locator('#secPreview').count())===0&&(await page.locator('#secApply').innerText())==='Aplicar datos actuales';
     await page.locator('#secApply').click();const applied=(await page.locator('#ebit').inputValue())==='128528';
     const missing=await page.locator(route.includes('roic')?'#tax':'#da').inputValue()==='';
     const compact=(await page.locator('#secStatus').innerText())===''&&!(await page.locator('#secSources').getAttribute('open'))&&(await page.locator('#secApplied').count())===0;
     await page.locator('#secJump').click();const jump=await page.evaluate(()=>document.activeElement.id)===(route.includes('roic')?'tax':'da');
     await page.locator('#ebit').fill('123');await page.locator('#secSources summary').click();const manual=await page.locator('#secFields').innerText();
     await page.locator('[data-field="ebit"]').click();const restored=(await page.locator('#ebit').inputValue())==='128528';
     const summaryShown=(await page.locator('#secSummary').innerText()).includes('Pendientes');
     const populated=route.includes('roic')?(await page.locator('#short').inputValue())==='2999'&&(await page.locator('#long').inputValue())==='40152'&&(await page.locator('#invest').inputValue())===''&&(await page.locator('#leaseShort').count())===0:(await page.locator('#revenue').inputValue())==='281724';
     await audit('sec');
     await page.locator('#secUndo').click();const undone=(await page.locator('#ebit').inputValue())===original;
     await page.locator('#secApply').click();
     await page.locator('#year').fill('2024');const invalidated=(await page.locator('#secFields li').count())===0;
     await page.locator('#reset').click();await page.locator('#manualTab').click();
     const check={route,width,previewPreserved,previewShown,applied,missing,summaryShown,populated,undone,compact,jump,manual:manual.includes('Editado manualmente'),restored,invalidated};
     report.functional.push(check);if(Object.entries(check).filter(([k])=>!['route','width'].includes(k)).some(([,v])=>!v))report.issues.push(check);
    }

   }
  }catch(e){report.issues.push({route,width,error:String(e),errors});}
  await page.close();
 }
 await context.close();
}
// H07 production-host simulation. All remote requests are intercepted.
const privacyContext=await browser.newContext({viewport:{width:390,height:844}});
const privacyPage=await privacyContext.newPage();let googleRequests=0;
try{
 await privacyPage.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='tesinversion.com'){
   const local=await privacyContext.request.get(root+url.pathname+url.search);
   return route.fulfill({response:local});
  }
  if(url.hostname==='www.googletagmanager.com'&&url.pathname==='/gtag/js'){
   googleRequests++;return route.fulfill({status:200,contentType:'application/javascript',body:'window.__analyticsStubLoaded=true;'});
  }
  return route.abort();
 });
 await privacyPage.goto('https://tesinversion.com/',{waitUntil:'domcontentloaded'});
 const initial=googleRequests===0&&await privacyPage.evaluate(()=>window['ga-disable-G-VCZWBBCFV7']===true);
 await privacyPage.locator('#ai-cookie-banner [data-cookie="reject"]').click();
 const rejected=googleRequests===0;
 await privacyPage.getByRole('button',{name:'Preferencias de cookies',exact:true}).click();
 await privacyPage.locator('#ai-cookie-analytics').check();
 await privacyPage.locator('#ai-cookie-settings [data-cookie="save"]').click();
 await privacyPage.waitForFunction(()=>window.__analyticsStubLoaded===true);
 const accepted=googleRequests===1&&await privacyPage.evaluate(()=>window['ga-disable-G-VCZWBBCFV7']===false);
 await privacyPage.evaluate(()=>{document.cookie='_ga=GA1.test; Path=/';});
 await privacyPage.getByRole('button',{name:'Preferencias de cookies',exact:true}).click();
 await privacyPage.locator('#ai-cookie-settings [data-cookie="reject"]').click();
 const revoked=await privacyPage.evaluate(()=>{const n=window.dataLayer?.length||0;window.gtag?.('event','test_after_revoke');return window['ga-disable-G-VCZWBBCFV7']===true&&!document.cookie.includes('_ga=')&&(window.dataLayer?.length||0)===n;});
 await privacyPage.goto('https://tesinversion.com/diccionario/',{waitUntil:'domcontentloaded'});
 const crossPage=googleRequests===1&&await privacyPage.evaluate(()=>window['ga-disable-G-VCZWBBCFV7']===true);
 const cfg=JSON.parse(fs.readFileSync('data/site-layout.json','utf8'));
 const staticGate=cfg.pages.every(p=>!fs.readFileSync(p.path,'utf8').includes('googletagmanager.com/gtag/js'));
 const privacyProduction={block:'H07-production-simulated',initial,rejected,accepted,revoked,crossPage,staticGate};
 report.functional.push(privacyProduction);if(Object.entries(privacyProduction).filter(([k])=>k!=='block').some(([,v])=>!v))report.issues.push(privacyProduction);
}catch(e){report.issues.push({block:'H07-production-simulated',error:String(e)});}
await privacyContext.close();
await browser.close();
fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
console.log('VIEWS '+report.views.length+' FUNCTIONAL '+report.functional.length+' ISSUES '+report.issues.length);
for(const issue of report.issues)console.log(JSON.stringify(issue));
if(report.issues.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
