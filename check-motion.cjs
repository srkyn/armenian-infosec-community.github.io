const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');

async function check(browser, engine, path, reducedMotion) {
  const page = await browser.newPage({ reducedMotion });
  try {
    await page.goto('http://127.0.0.1:8080' + path);
    const dot = page.locator('.dot-next');
    const animation = await dot.evaluate(el => {
      const style = getComputedStyle(el, '::after');
      return [style.animationName, style.animationDuration, style.animationIterationCount];
    });
    if (reducedMotion === 'reduce') {
      assert.equal(animation[0], 'none');
      assert.match(await page.locator('.term-body').innerText(), /cat values\.txt/);
    } else {
      assert.deepEqual(animation, ['ring', '2.4s', '2']);
      await page.waitForFunction(() => document.getAnimations().some(animation => animation.animationName === 'ring'), null, {timeout: 3000});
      const cursor = page.locator('.term-body .cursor');
      await cursor.waitFor({ state: 'visible' });
      assert.equal(await cursor.evaluate(el => getComputedStyle(el).animationName), 'none');
      await page.waitForFunction(() => !document.getAnimations().some(animation => animation.animationName === 'ring'), null, {timeout: 6000});
      await cursor.waitFor({ state: 'visible' });
    }
    console.log(engine, path, reducedMotion, 'passed');
  } finally {
    await page.close();
  }
}

(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      await Promise.all(['/', '/am/'].flatMap(path =>
        ['no-preference', 'reduce'].map(mode => check(browser, engine.name(), path, mode))
      ));
    } finally {
      await browser.close();
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
