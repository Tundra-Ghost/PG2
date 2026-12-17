// Observe the actual WebGL drawing buffer during a driver reset, including
// the reduced motion path that does not render on a continuous clock.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const p = await b.newPage({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(45000);
    const button = (name) => p.getByRole('button', { name, exact: true });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (e) => {
      if (/too many active WebGL|shader error|program link failed|gl_invalid/i.test(e.text()))
        errors.push(e.text());
    });
    await p.addInitScript(() => {
      localStorage.setItem('pg2-tutorial', 'skipped');
      window.draws = 0;
      const proto = WebGL2RenderingContext.prototype;
      const draw = proto.drawElements;
      proto.drawElements = function (...a) {
        if (this.canvas?.hasAttribute('data-park-renderer')) window.draws++;
        return draw.apply(this, a);
      };
    });
    const ready = p.locator('[data-park-ready]');
    const current = p.locator('[data-park-renderer]');
    async function rest(label) {
      await p.waitForTimeout(700);
      const n = await p.evaluate(() => window.draws);
      assert.ok(n > 0);
      await p.waitForTimeout(1000);
      assert.equal(await p.evaluate(() => window.draws), n, 'idle ' + label);
      return n;
    }
    async function powerCycle(photo) {
      await current.evaluate((el) => {
        window.live = el;
        window.ext = el.getContext('webgl2').getExtension('WEBGL_lose_context');
        if (!window.ext) throw Error('WebGL context reset unavailable.');
        window.ext.loseContext();
      });
      await ready.waitFor({ state: 'detached' });
      assert.equal(await current.count(), 1);
      assert.equal(await current.evaluate((el) => getComputedStyle(el).opacity), '0');
      assert.notEqual(
        await current.evaluate(
          (el) => getComputedStyle(el.closest('[aria-hidden="true"]'), '::before').content,
        ),
        'none',
      );
      if (photo) {
        await p.waitForFunction(() => document.querySelector('button[aria-label="Take photo"]')?.disabled);
      } else {
        await button('Park camera').waitFor({ state: 'hidden' });
        assert.ok(await button('Rule the Roost').isVisible());
      }
      const n = await rest('lost');
      await p.evaluate(() => window.ext.restoreContext());
      await ready.waitFor();
      await p.waitForFunction((n) => window.draws > n, n);
      assert.ok(await current.evaluate((el) => el === window.live && getComputedStyle(el).opacity === '1'));
      if (photo)
        await p.waitForFunction(
          () => document.querySelector('button[aria-label="Take photo"]')?.disabled === false,
        );
      await rest('restored');
    }
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await ready.waitFor();
    await rest('menu');
    await powerCycle(false);
    await button('Park camera').tap();
    await button('Courier').tap();
    await rest('camera');
    await powerCycle(true);
    await button('Take photo').click();
    await button('Retake').waitFor();
    await rest('photo');
    await p.goBack();
    await button('Take photo').waitFor();
    for (let i = 0; i < 6; i++) {
      await button('Change lighting').tap();
      await p.locator('main[data-sky="' + (i % 3) + '"] [data-park-ready]').waitFor();
      assert.equal(await current.count(), 1);
    }
    await button('Close camera').tap();
    await p.locator('[data-park-more-button]').tap();
    await p.getByRole('button', { name: 'Statistics', exact: true }).tap();
    await p.locator('[data-park-top]').waitFor({ state: 'hidden' });
    await p.goBack();
    await ready.waitFor();
    assert.equal(await p.getByRole('dialog').count(), 0);
    await rest('return from Statistics');
    assert.deepEqual(errors, []);
    console.log(
      'The park drew on demand, survived two GPU resets, cycled six skies, and returned directly from Statistics.',
    );
  } catch (e) {
    console.error(errors);
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
