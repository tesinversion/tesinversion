// Smoke test against the public preview. Each browser uses an isolated, signed-out session.
const { chromium, webkit, devices } = require('playwright');
const assert = require('node:assert/strict');

async function checkSearch(engine) {
  const browser = await engine.launch();
  const name = engine.name();
  try {
    const profile = engine === webkit ? devices['iPhone 13'] : devices['Pixel 5'];
    const page = await browser.newPage({ ...profile, deviceScaleFactor: 1 });
    page.setDefaultTimeout(12000);
    await page.goto(process.env.PREVIEW + '/diccionario/', { waitUntil: 'domcontentloaded' });
    const search = page.locator('#searchInput');
    const clear = page.locator('#searchClear');
    const submit = page.locator('#dictionary-search-submit');
    const results = page.locator('.dictionary-index-head');
    await results.waitFor();
    await page.locator('#ai-cookie-banner [data-cookie="reject"]').tap();
    await page.locator('#ai-cookie-banner').waitFor({ state: 'hidden' });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    for (const [width, height] of [[320,568], [355,768], [375,812], [390,844], [430,932], [844,390]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(w => innerWidth === w, width);
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
      const box = await search.evaluate(input => {
        const style = getComputedStyle(input);
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
        const available = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return { hint: input.placeholder, available, needed: Math.ceil(ctx.measureText(input.placeholder).width),
          fontSize: parseFloat(style.fontSize), overflow: document.documentElement.scrollWidth - innerWidth };
      });
      console.log('SEARCH', name, width, JSON.stringify(box));
      assert.ok(box.hint.includes('ROIC') && box.hint.includes('FCF'));
      assert.ok(box.fontSize >= 16 && box.available >= box.needed && box.overflow <= 1);
      assert.equal(await clear.isVisible(), false);
      if (width === 320 || width === 390) {
        await page.screenshot({ path: 'performance-netlify/search-' + name + '-' + width + '.png' });
        await search.tap();
        await search.fill('ROIC');
        await page.locator('#autocomplete [role="option"][data-id]').first().waitFor();
        assert.equal(await search.getAttribute('aria-expanded'), 'true');
        const left = await clear.boundingBox(), right = await submit.boundingBox();
        assert.ok(left && right && left.x + left.width <= right.x);
        await clear.tap();
        assert.equal(await search.inputValue(), '');
        assert.equal(await search.getAttribute('aria-expanded'), 'false');
        await results.waitFor();
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await search.fill('ROIC');
    await page.setViewportSize({ width: 320, height: 568 });
    assert.equal(await search.inputValue(), 'ROIC');
    await submit.tap();
    await page.locator('#mainContent .search-hd').waitFor();
    assert.match(await page.locator('#mainContent .search-hd').innerText(), /ROIC/i);
    console.log('SEARCH OK', name);
    await checkSuggestions(page, name);
  } finally {
    await browser.close();
  }
}

// Simular únicamente la franja que cubre el teclado sin reducir el viewport de diseño.
// La prueba no utiliza un dispositivo físico ni abre un teclado nativo.
async function setKeyboardArea(page, height, offsetTop = 0) {
  await page.evaluate(({height, offsetTop}) => {
    const view = window.visualViewport;
    for (const key of ['height', 'offsetTop']) delete view[key];
    document.getElementById('test-keyboard')?.remove();
    if (height) {
      Object.defineProperties(view, {
        height: {configurable:true, value:height},
        offsetTop: {configurable:true, value:offsetTop}
      });
      const keyboard = document.createElement('div');
      keyboard.id = 'test-keyboard';
      keyboard.textContent = 'Área cubierta por el teclado simulado';
      keyboard.style.cssText = 'position:fixed;inset:'+(height+offsetTop)+'px 0 0;z-index:2147483646;background:#e7eaf1;color:#263756;text-align:center;padding:12px;font:13px sans-serif';
      document.body.append(keyboard);
    }
    view.dispatchEvent(new Event('resize'));
    view.dispatchEvent(new Event('scroll'));
  }, {height, offsetTop});
}

async function checkSuggestions(page, name) {
  const input = page.locator('#searchInput');
  const list = page.locator('#autocomplete');
  const options = list.locator('[role="option"][data-id]');
  for (const [width, height, visible, offset] of [[320,568,280,0],[355,768,286,0],[390,844,375,18],[844,390,166,0]]) {
    await page.setViewportSize({width,height});
    await page.goto(process.env.PREVIEW+'/diccionario/', {waitUntil:'domcontentloaded'});
    await input.tap();
    await input.fill(width===355?'Capital':'capital');
    if(width===355)await page.locator('#app .header').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
    await options.first().waitFor();
    const before = await list.evaluate(el => Math.round(el.getBoundingClientRect().bottom));
    await setKeyboardArea(page, visible, offset);
    await page.waitForFunction(() => {
      const box = document.querySelector('#autocomplete').getBoundingClientRect();
      const view = window.visualViewport;
      return box.height >= 48 && box.bottom <= view.height + view.offsetTop - 8;
    });
    const dimensions = await list.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      const canScroll = el.scrollHeight > el.clientHeight;
      el.scrollTop = el.scrollHeight;
      return {bottom:Math.round(bounds.bottom), canScroll};
    });
    console.log('SUGGESTIONS',name,width,JSON.stringify({before,limit:visible+offset,...dimensions}));
    assert.ok(dimensions.canScroll && await options.count() > 1);
    if (width === 390) await page.screenshot({path:'performance-netlify/keyboard-'+name+'.png'});
    const item = width===355 ? list.locator('[data-id="workingcapital"]') : options.last();
    if(width===355){
      await item.evaluate(el=>{
        const box=el.parentElement;
        box.scrollTop=el.offsetTop-(box.clientHeight-el.offsetHeight)/2;
      });
      const bounds=await item.boundingBox(), container=await list.boundingBox();
      assert.ok(bounds.y >= container.y && bounds.y + bounds.height <= container.y + container.height);
      await page.screenshot({path:'performance-netlify/working-capital-'+name+'.png'});
    }
    const id = await item.getAttribute('data-id');
    await item.tap();
    await list.waitFor({state:'hidden'});
    assert.equal(await input.getAttribute('aria-expanded'),'false');
    await page.waitForFunction(id => document.activeElement?.id === 'term-'+id, id);
    assert.equal(new URL(page.url()).hash,'#term='+id);
    if(width===355) console.log('WORKING CAPITAL OK', name, id);
    await setKeyboardArea(page, 0);
  }
  await page.setViewportSize({width:390,height:844});
  await input.tap();
  await input.fill('ROIC');
  await options.first().waitFor();
  await setKeyboardArea(page, 350);
  await input.press('Enter');
  await page.locator('#mainContent .search-hd').waitFor();
  assert.ok(await input.evaluate(el => el !== document.activeElement));
  assert.equal(await list.evaluate(el => el.style.getPropertyValue('--suggestions-room')), '');
  await setKeyboardArea(page, 0);
  await input.tap();
  await options.first().waitFor();
  const reopened=await list.evaluate(el=>({height:el.getBoundingClientRect().height,room:parseFloat(el.style.getPropertyValue('--suggestions-room'))}));
  console.log('REOPENED',name,JSON.stringify(reopened));
  assert.ok(reopened.height > 240 && reopened.room > 240);
  await input.press('Escape');
  await list.waitFor({state:'hidden'});
  console.log('KEYBOARD OK', name);
}

(async () => {
  for (const engine of [chromium, webkit]) await checkSearch(engine);
})().catch(error => { console.error(error); process.exitCode = 1; });
