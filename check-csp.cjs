const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:8080';
async function verify() {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      for (const width of [390, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 844 } });
        const problems = [];
        page.on('pageerror', error => problems.push(error.message));
        page.on('requestfailed', request => problems.push(request.url() + ' ' + request.failure()?.errorText));
        page.on('response', response => { if (response.status() >= 400) problems.push(response.status() + ' ' + response.url()); });
        await page.addInitScript(() => {
          window.violations = [];
          document.addEventListener('securitypolicyviolation', event => {
            window.violations.push(event.violatedDirective + ' ' + event.blockedURI);
          });
        });
        for (const path of ['/', '/events.html', '/projects.html', '/about.html']) {
          for (const prefix of ['', '/am']) {
            const url = base + prefix + path;
            const other = base + (prefix ? '' : '/am') + path;
            await page.goto(url);
            assert.equal(await page.locator('html').getAttribute('lang'), prefix ? 'hy' : 'en');
            assert.ok(await page.locator('h1').isVisible());
            assert.ok(await page.evaluate(() => [...document.styleSheets].some(sheet => sheet.href?.endsWith('/assets/site.css'))));
            assert.match(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'), /script-src 'self'/);
            if (path === '/') {
              await page.waitForFunction(() => !!document.querySelector('.term-body .cursor'));
              assert.ok(await page.locator('img.arc').evaluate(img => img.complete && img.naturalWidth > 0));
            }
            assert.deepEqual(await page.evaluate(() => window.violations), []);
            await page.locator('.lang').click();
            await page.waitForURL(other);
            assert.deepEqual(await page.evaluate(() => window.violations), []);
          }
        }
        assert.deepEqual(problems, []);
        console.log(engine.name(), width, '8 pages and 8 language switches passed');
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
