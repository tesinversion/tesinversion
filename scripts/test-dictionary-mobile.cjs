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
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const engine of [chromium, webkit]) await checkSearch(engine);
})().catch(error => { console.error(error); process.exitCode = 1; });
