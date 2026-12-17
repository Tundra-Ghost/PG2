// Rehearse the opening with all its real controls. Capture after the
// miniature comes into focus, including a cut skipped in the middle.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const dir = process.env.SHOTS;
const calm = process.env.STILL === '1';
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const errors = [];
    const p = await browser.newPage({
      viewport: { width: 393, height: 810 },
      hasTouch: true,
      reducedMotion: calm ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(60000);
    p.on('pageerror', (e) => errors.push(e.message));
    const snap = async (name) => {
      if (!dir) return;
      fs.mkdirSync(dir, { recursive: true });
      await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 95 });
    };
    const scene = p.locator('[data-cinema="live"]');
    const button = (name) => p.getByRole('button', { name, exact: true }).first();
    const tap = async (name) => button(name).tap();
    const target = async (name) => p.locator('[data-cinema="live"][data-moment="' + name + '"]').waitFor();
    const line = async (n) => scene.getByText(n + ' / 19', { exact: true }).waitFor();
    await p.goto(base + 'story');
    await tap('Start run');
    await scene.waitFor();
    await tap('Automatic advance');
    assert.equal(await button('Automatic advance').getAttribute('aria-pressed'), 'false');
    await tap('Skip scene');
    await line(1);
    for (let i = 2; i <= 9; i++) {
      await tap('Next');
      await line(i);
    }
    await target('capture');
    await p.waitForTimeout(calm ? 700 : 2190);
    await snap('Strike');
    await tap('Pause scene');
    await p.getByRole('dialog').waitFor();
    await snap('Cut');
    await p.keyboard.press('Escape');
    await p.getByRole('dialog').waitFor({ state: 'hidden' });
    await target('capture');
    await tap('Next');
    await line(10);
    assert.equal(await scene.getAttribute('data-moment'), null);
    await tap('Previous line');
    await target('capture');
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForTimeout(calm ? 550 : 900);
    await snap('Before');
    for (let i = 10; i <= 14; i++) {
      await tap('Next');
      await line(i);
    }
    await target('contract');
    await p.waitForTimeout(calm ? 500 : 3300);
    await snap('Contract-wide');
    await p.setViewportSize({ width: 360, height: 740 });
    await p.waitForTimeout(calm ? 650 : 2950);
    await snap('Contract-phone');
    await tap('Next');
    await line(15);
    await snap('Reaction');
    await tap('Skip scene');
    await p.locator('[data-phase="map"]').waitFor();
    assert.deepEqual(errors, []);
    console.log('Capture, pause, replay, five-to-three draft, reaction and map passed.', { calm });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
