// Two tabs, one isolated guest. Only the fresh tab can advance the archive.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const key = 'pigeon-chess:roost:1';
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    const press = (p, name) => p.getByRole('button', { name, exact: true }).first().tap();
    const phase = (p, id) => p.locator('[data-phase="' + id + '"]').waitFor();
    async function open() {
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(base + 'story/');
      await phase(p, 'hub');
      return p;
    }
    const first = await open();
    await press(first, 'Start run');
    await press(first, 'Skip scene');
    await press(first, 'Skip scene');
    await press(first, 'Start battle');
    await phase(first, 'draft');
    const second = await open();
    await press(second, 'Continue run');
    await phase(second, 'draft');
    await first.bringToFront();
    await phase(first, 'draft');
    await first.locator('[data-rule]').nth(2).tap();
    const snapshot = await first.evaluate((k) => localStorage.getItem(k), key);
    assert.equal(JSON.parse(snapshot).slots.campaign.draft.length, 1);
    await second.bringToFront();
    await phase(second, 'conflict');
    await press(second, 'Load latest save');
    await press(second, 'Continue run');
    await phase(second, 'draft');
    assert.equal(await second.locator('[data-rule][aria-pressed="true"]').count(), 1);
    assert.equal(await second.evaluate((k) => localStorage.getItem(k), key), snapshot);
    await second.locator('[data-rule]').nth(0).tap();
    await first.bringToFront();
    await phase(first, 'conflict');
    await first.evaluate((k) => localStorage.removeItem(k), key);
    await press(first, 'Load latest save');
    await phase(first, 'hub');
    await first.getByRole('button', { name: 'Start run', exact: true }).waitFor();
    await second.bringToFront();
    await phase(second, 'conflict');
    assert.equal(await second.evaluate((k) => localStorage.getItem(k), key), null);
    assert.deepEqual(errors, []);
    console.log('Passed two-tab hand, reload, reverse ownership and storage clear checks.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
