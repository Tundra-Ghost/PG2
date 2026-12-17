// Exercise both ends of a slow first deal, including a deliberate image failure.
// Use a local preview to avoid sending synthetic traffic to the public service.
const { chromium } = require('playwright');
const { mkdirSync } = require('node:fs');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const sheet = /\/(?:arcana|powers|wonders|curses|spells|veil|armies)(?:-[\w-]+)?\.webp(?:\?.*)?$/;
(async () => {
  const browser = await chromium.launch({ args: ['--disable-webgl'] });
  try {
    for (const saveData of [true, false]) {
      const p = await browser.newPage({
        hasTouch: true,
        viewport: { width: 375, height: 796 },
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
      });
      await p.addInitScript(
        (saveData) =>
          Object.defineProperty(navigator, 'connection', {
            value: { saveData, type: saveData ? 'cellular' : 'wifi', effectiveType: '4g' },
          }),
        saveData,
      );
      const fetched = new Set(),
        errors = [];
      p.on('request', (r) => {
        if (r.resourceType() === 'image' && sheet.test(r.url())) fetched.add(r.url());
      });
      p.on('pageerror', (e) => errors.push(e.message));
      if (saveData)
        await p.route(sheet, (r) => (r.request().resourceType() === 'image' ? r.abort() : r.continue()));
      const press = (name) => p.getByRole('button', { name, exact: true }).first().tap();
      const phase = (key) => p.locator('[data-phase="' + key + '"]').waitFor();
      await p.goto(base + 'story');
      await phase('hub');
      await press('Start run');
      await phase('intro');
      await press('Skip scene');
      await press('Skip scene');
      await phase('map');
      await p.waitForTimeout(1150);
      const before = [...fetched].sort();
      await press('Start battle');
      await phase('draft');
      const cards = p.locator('[data-rule]');
      assert.equal(await cards.count(), 5);
      const art = await cards.evaluateAll((nodes) =>
        nodes.map((card) => {
          const ink = card.querySelector('i[style*="background-image"]');
          if (!ink || !ink.parentElement.querySelector(':scope > svg')) throw new Error('Missing seal');
          return new URL(getComputedStyle(ink).backgroundImage.slice(5, -2), location.href).href;
        }),
      );
      const expected = [...new Set(art)].sort();
      assert.deepEqual(before, saveData ? [] : expected);
      for (let i = 0; i < 3; i++) await cards.nth(i).tap();
      assert.deepEqual([...fetched].sort(), expected);
      if (process.env.SHOTS) {
        mkdirSync(process.env.SHOTS, { recursive: true });
        await p.screenshot({
          path: process.env.SHOTS + '/' + (saveData ? 'seals' : 'loaded') + '.jpg',
          quality: 94,
        });
      }
      await press('Lock hand');
      await phase('fight');
      assert.deepEqual(errors, []);
      console.log(
        saveData ? 'Data saver with failed sheets' : 'Wi-Fi warmup',
        before.length,
        'preloads,',
        expected.length,
        'sheets, first battle playable.',
      );
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
