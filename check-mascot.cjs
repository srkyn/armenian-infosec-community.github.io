const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      for (const viewport of [{width: 390, height: 844}, {width: 1440, height: 900}]) {
        for (const path of ['/', '/am/']) {
          for (const [port, lazy] of [[8081, false], [8080, true]]) {
            const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
            const mascot = '/images/AIC_logo.png';
            const url = 'http://127.0.0.1:' + port;
            let requests = 0;
            page.on('request', request => { if (request.url() === url + mascot) requests++; });
            await page.goto(url + path, { waitUntil: 'networkidle' });
            const image = page.locator('img[src="' + mascot + '"]');
            assert.ok(await image.evaluate(el => el.getBoundingClientRect().top > innerHeight));
            assert.equal(requests, lazy ? 0 : 1, 'mascot requests at the top');
            await image.scrollIntoViewIfNeeded();
            await page.waitForFunction(src => document.querySelector('img[src="' + src + '"]').naturalWidth > 0, mascot);
            assert.ok(await image.isVisible());
            assert.equal(requests, 1, 'mascot requests after scrolling');
            await page.close();
          }
          console.log(engine.name(), viewport.width, path, 'verified: one request before, zero at the top after, image loaded on scroll');
        }
      }
    } finally {
      await browser.close();
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
