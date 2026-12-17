// Exercise the turn preview and the real resolver from the same four-bird
// position as bossStep.test.ts. Only create fixtures on a local dev server.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173/';
const key = 'pigeon-chess:roost:1';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local dev server required');
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 393, height: 812 }, hasTouch: true });
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(60000);
    const tap = (name) => page.getByRole('button', { name, exact: true }).first().tap();
    const square = (at) => page.locator('[data-square="' + at + '"]');
    const saved = () => page.evaluate((k) => localStorage.getItem(k), key);
    const shot = async (name) => {
      if (!process.env.SHOTS) return;
      fs.mkdirSync(process.env.SHOTS, { recursive: true });
      await page.waitForTimeout(420);
      await page.screenshot({ path: process.env.SHOTS + '/' + name + '.jpg', quality: 94 });
    };
    await page.goto(base + 'story/');
    await page.locator('[data-phase="hub"]').waitFor();
    await page.evaluate(async (key) => {
      const { fresh, blank, launch, spec } = await import('/src/components/Roost/campaign.ts');
      const run = {
        ...fresh('campaign', 0, 0, 4100),
        step: 12,
        path: Array(12).fill(0),
        wins: 9,
        relics: ['haste', 'fang'],
      };
      const r = launch(run, { ...spec(run), size: 8 });
      delete r.draft;
      const unit = (id, at, kind, hp, enemy = false) => ({ id, at, kind, hp, maxHp: hp, enemy, xp: 0 });
      Object.assign(r.battle, {
        units: [
          { ...unit('@1', 18, 'king', 3, true), boss: true },
          unit('p0', 60, 'king', 3),
          unit('p1', 42, 'rook', 1),
          unit('p2', 57, 'rook', 1),
        ],
        leader: 'p0',
        mark: '@1',
        targets: [18],
        danger: [],
        terrain: {},
        bread: [],
        holes: [],
      });
      localStorage.setItem(key, JSON.stringify({ slots: { campaign: r }, meta: blank(), version: 2 }));
    }, key);
    await page.reload();
    await tap('Continue run');
    await page.locator('[data-arena-renderer]').waitFor();
    await shot('step-before');
    assert.match(await page.locator('[data-extra]').innerText(),/2 actions left/i);
    const initial = await saved();
    await square(42).tap();
    await tap('Preview');
    await square(18).tap();
    await square(9).locator('[data-boss-step]').waitFor();
    await page
      .getByText(/Boss sidesteps to b7/i)
      .first()
      .waitFor();
    assert.equal(await saved(), initial);
    await shot('step-preview');
    await square(18).tap();
    const dialog = page.getByRole('dialog', { name: 'Battle options' });
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /c6 → b7/i);
    assert.match(await dialog.innerText(), /still have 1 move/i);
    await shot('step-result');
    await tap('Back to fight');
    assert.match(await page.locator('[data-extra]').innerText(),/Extra action · last move/i);
    await shot('step-battle');
    const { battle } = JSON.parse(await saved()).slots.campaign;
    assert.equal(battle.units.find((u) => u.boss).at, 9);
    assert.equal(battle.phase, 'player');
    await square(57).tap();
    await square(9).tap();
    await page.locator('[data-phase="loot"]').waitFor();
    assert.deepEqual(errors, []);
    console.log('Royal sidestep matched the preview and preserved the winning bonus move.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
