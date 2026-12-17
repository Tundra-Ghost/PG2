// Run against a Vite dev server. Delay the first settings chunk deliberately
// to exercise both cancel and completion from the same cold menu.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const p = await browser.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true });
    p.setDefaultTimeout(60000);
    p.on('pageerror', (e) => errors.push(e.message));
    let release;
    const pending = new Promise((r) => {
      release = r;
    });
    await p.route('**/components/Settings/Settings.tsx*', async (route) => {
      await pending;
      await route.continue();
    });
    await p.addInitScript(() => {
      localStorage.setItem('pg2-tutorial', 'skipped');
      window.parkFrames = 0;
      window.parkInstance = null;
      // One draw per frame is enough. Count updates from the park context only.
      let scheduled = false;
      for (const fn of ['drawElements', 'drawArrays']) {
        const draw = WebGL2RenderingContext.prototype[fn];
        WebGL2RenderingContext.prototype[fn] = function (...args) {
          if (!scheduled && this.canvas?.hasAttribute('data-park-renderer')) {
            scheduled = true;
            window.parkFrames++;
            window.parkInstance ??= this.canvas;
            requestAnimationFrame(() => {
              scheduled = false;
            });
          }
          return draw.apply(this, args);
        };
      }
    });
    const gear = p.getByRole('button', { name: 'Settings', exact: true }).first();
    const frozen = async (label) => {
      await p.waitForTimeout(600);
      const before = await p.evaluate(() => window.parkFrames);
      await p.waitForTimeout(1150);
      assert.equal(await p.evaluate(() => window.parkFrames), before, label);
      return before;
    };
    const checkResume = (frames) => p.waitForFunction((n) => window.parkFrames > n, frames);
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('[data-park-ready]');
    await checkResume(1);
    await gear.press('Enter');
    await p.getByRole('dialog', { name: 'Opening settings' }).waitFor();
    const a = await frozen('while loading');
    await p.keyboard.press('Escape');
    await checkResume(a);
    assert.ok(await gear.evaluate((el) => el === document.activeElement));
    await gear.press('Enter');
    await p.getByRole('dialog', { name: 'Opening settings' }).waitFor();
    release();
    await p.locator('[data-settings-screen]').waitFor();
    const b = await frozen('while looking at settings');
    await p.keyboard.press('Escape');
    await p.locator('[data-settings-screen]').waitFor({ state: 'hidden' });
    await checkResume(b);
    assert.ok(await gear.evaluate((el) => el === document.activeElement));
    await p.locator('[data-park-more-button]').tap();
    await p.getByRole('dialog', { name: 'More' }).waitFor();
    const c = await frozen('under More');
    await p.keyboard.press('Escape');
    await checkResume(c);
    assert.ok(await p.evaluate(() => window.parkInstance === document.querySelector('[data-park-ready]')));
    assert.deepEqual(errors, []);
    console.log(
      'Opening, cancelling and loading Settings, then More froze and resumed one live park. Focus returned.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
