/** Run against the dev server or a beta build, with an empty profile. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.BASE_URL || 'http://127.0.0.1:5173/';
const shots = process.env.SHOTS;
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ hasTouch: true, viewport: { width: 360, height: 740 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const button = (name) => p.getByRole('button', { name, exact: true });
    const tap = (name) => button(name).first().tap();
    const snap = async (name) => {
      if (!shots) return;
      fs.mkdirSync(shots, { recursive: true });
      await p.waitForTimeout(240);
      await p.screenshot({ path: shots + '/' + name + '.jpg', quality: 93 });
    };
    const stage = p.locator('[data-cinema]');
    const shot = (index) => stage.getByText(index + ' / 17', { exact: true }).waitFor();
    await p.goto(base + 'story');
    await tap('Start run');
    await p.locator('[data-cinema="live"]').waitFor();
    await tap('Automatic advance');
    // Software rendering can take longer to settle than the first line.
    await tap('Pause scene');
    await tap('Replay scene');
    await shot(1);
    for (let n = 2; n <= 5; n++) {
      await tap('Next');
      await shot(n);
      await snap('Line-' + n);
    }
    await tap('Pause scene');
    await tap('1.5×');
    assert.equal(await button('1.5×').getAttribute('aria-pressed'), 'true');
    await snap('Pause');
    await tap('Dialogue so far');
    const lines = p.getByRole('group', { name: 'Dialogue so far' }).getByRole('button');
    assert.equal(await lines.count(), 5);
    await snap('History');
    await lines.nth(2).tap();
    await shot(3);
    await p.setViewportSize({ width: 780, height: 360 });
    await snap('Reverse');
    await tap('Pause scene');
    await snap('Pause-landscape');
    await tap('Replay scene');
    await shot(1);
    // Stop at the DOM update. On a busy software renderer, a second
    // Playwright round trip can be longer than the whole second line.
    await stage.getByText('1 / 17', { exact: true }).evaluate((count) => {
      const observer = new MutationObserver(() => {
        if (count.textContent !== '2 / 17') return;
        observer.disconnect();
        document.querySelector('[data-cinema] [aria-label="Automatic advance"]').click();
      });
      observer.observe(count, { subtree: true, characterData: true, childList: true });
    });
    await tap('Automatic advance');
    await shot(2);
    assert.equal(await button('Automatic advance').getAttribute('aria-pressed'), 'false');
    await p.setViewportSize({ width: 1280, height: 800 });
    await snap('Two-shot');
    const disabled = await stage.locator('canvas').evaluate((el) => {
      const ext = el.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      ext?.loseContext();
      return !!ext;
    });
    assert.ok(disabled);
    await p.locator('[data-cinema="flat"]').waitFor();
    await tap('Next');
    await shot(3);
    await snap('Fallback');
    await tap('Skip scene');
    await p.getByText('The bench made its choice', { exact: true }).first().waitFor();
    await tap('Skip scene');
    await p.locator('[data-phase="map"]').waitFor();
    assert.deepEqual(errors, []);
    console.log(
      'Passed animated casting, controls, rewind, speed, orientation, context loss and return to map.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
