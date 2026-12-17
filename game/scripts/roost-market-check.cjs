// Test with a local Vite dev server. These are standalone browser guest
// fixtures for otherwise distant campaign stops.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const dest = process.env.SHOTS;
const key = 'pigeon-chess:roost:1';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local dev server required');
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  const p = await browser.newPage({
    viewport: { width: 375, height: 775 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  p.on('pageerror', (e) => errors.push(e.message));
  const tap = (name) =>
    p
      .getByRole('button', { name, exact: typeof name === 'string' })
      .first()
      .tap();
  const phase = (name) => p.locator('[data-phase="' + name + '"]').waitFor();
  const slot = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)).slots.campaign, key);
  async function resume(data) {
    if (data)
      await p.evaluate(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), { key, data });
    await p.reload();
    await tap('Continue run');
  }
  async function shot(name) {
    if (!dest) return;
    fs.mkdirSync(dest, { recursive: true });
    await p.waitForTimeout(300);
    await p.screenshot({ path: dest + '/' + name + '.jpg', quality: 92 });
  }
  try {
    await p.goto(base + 'story');
    await phase('hub');
    const { boss, shop } = await p.evaluate(async () => {
      const { blank, fresh, route, enter } = await import('/src/components/Roost/campaign.ts');
      const archive = (campaign) => ({ version: 2, slots: { campaign }, meta: blank() });
      for (let seed = 0; seed < 150; seed++) {
        const r = fresh('campaign', 0, 0, seed);
        const step = route(r).findIndex((row) => row[0].kind === 'bakery');
        if (step < 0) continue;
        return {
          boss: archive({ ...r, crumbs: 201, step: 12, phase: 'map' }),
          shop: archive(enter({ ...r, step, crumbs: 165 })),
        };
      }
      throw Error('No bakery');
    });
    const veteran = await p.evaluate(async () => {
      const { blank, fresh, launch, settle } = await import('/src/components/Roost/campaign.ts');
      const r = fresh('campaign', 0, 0, 237);
      r.winter.route = [0, 1, 2, 3, 4, 5];
      Object.assign(r, {
        chapter: 2,
        step: 1,
        path: [0],
        wins: 21,
        nextId: 10,
        life: 6,
        crumbs: 111,
        squad: Array.from({ length: 10 }, (_, i) =>
          i
            ? { id: 'p' + i, kind: 'pawn', xp: 17, evo: 'union', mutation: 'march' }
            : { id: 'p0', kind: 'king', xp: 22 },
        ),
        hand: ['heal', 'heal', 'heal', 'heal', 'time'],
      });
      const won = launch(r);
      won.battle.phase = 'won';
      const [campaign, meta] = settle(won, blank());
      return { version: 2, slots: { campaign }, meta };
    });
    for (const sale of [false, true]) {
      if (sale) veteran.slots.campaign.hand[0] = 'time';
      await resume(veteran);
      await phase('loot');
      await tap(sale ? /Sell a spare Aegis/ : /Swap for Overtime/);
      const dialog = p.getByRole('dialog');
      assert.match(await dialog.innerText(), sale ? /Aegis · 3 → 2/ : /Overtime · 1 → 2/);
      await shot(sale ? 'Sale' : 'Swap');
      await tap(sale ? 'Sell one card' : 'Swap cards');
      await phase('map');
      await resume();
      await phase('map');
      const state = await slot();
      assert.equal(state.crumbs, veteran.slots.campaign.crumbs + (sale ? 12 : 0));
      assert.equal(state.hand.length, sale ? 4 : 5);
      assert.equal(state.hand.filter((k) => k === 'time').length, 2);
    }
    await resume(shop);
    await phase('shop');
    await shot('Bakery');
    for (const cost of [45, 75]) {
      const relic = p
        .locator('button')
        .filter({ has: p.getByText('Relic', { exact: true }) })
        .first();
      await relic.tap();
      const dialog = p.getByRole('dialog');
      await dialog.waitFor();
      assert.match(await dialog.innerText(), cost === 45 ? /One restock/ : /Last paid relic/);
      await tap('Pay ' + cost + ' crumbs');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal((await slot()).crumbs, cost === 45 ? 120 : 45);
      await resume();
      await phase('shop');
      await shot(cost === 45 ? 'Restock' : 'Sold-out');
    }
    assert.equal((await slot()).relics.length, 2);
    await tap(/Aegis/);
    await tap('Pay 12 crumbs');
    assert.equal((await slot()).hand.length, 2);
    await resume(boss);
    await phase('map');
    const supply = p.getByRole('checkbox', { name: /Bell courier/ });
    await supply.check();
    await p.getByRole('checkbox', { name: /Wager/ }).check();
    await resume();
    await phase('map');
    assert.equal(await supply.isChecked(), true);
    assert.equal((await slot()).crumbs, 201);
    await p
      .getByText(/75 crumbs/, { exact: false })
      .first()
      .waitFor();
    await shot('Reserve');
    await tap(/Face the boss.*Pay 50/i);
    await tap('Skip scene');
    await phase('draft');
    await shot('Delivered');
    const saved = await slot();
    assert.equal(saved.crumbs, 151);
    assert.equal(saved.battle.power, 2);
    await resume();
    await phase('draft');
    assert.equal((await slot()).crumbs, 151);
    for (let i = 0; i < 3; i++) await p.locator('[data-rule]').nth(i).tap();
    await tap(/Lock hand/);
    await phase('fight');
    await tap('Concede');
    await p
      .getByRole('dialog')
      .getByRole('button', { name: /Concede/ })
      .tap();
    await phase('lost');
    assert.equal((await slot()).crumbs, 76);
    assert.equal((await slot()).wager, false);
    await p.locator('[data-square]').first().waitFor();
    const before = await slot();
    await shot('loss');
    const reviewCell = p.locator('[data-square][aria-disabled="false"]').first();
    await reviewCell.tap();
    assert.equal(await reviewCell.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await slot(), before);
    const alt = p.getByRole('button', { name: /Preview Encore/ });
    await alt.tap();
    const preview = p.getByRole('dialog');
    await preview.waitFor();
    assert.equal(await preview.locator('li').count(), 5);
    await shot('encore');
    await tap('Close preview');
    assert.deepEqual(await slot(), before);
    await tap('Retry');
    await phase('draft');
    assert.equal((await slot()).battle.power, 1);
    assert.equal((await slot()).wager, false);
    assert.equal((await slot()).crumbs, 76);
    const original = await p.locator('[data-rule]').evaluateAll((rows) => rows.map((el) => el.dataset.rule));
    await resume({ ...boss, slots: { campaign: before } });
    await phase('lost');
    await alt.tap();
    await tap(/Unlock & retry/);
    await phase('draft');
    await shot('second-deal');
    const changed = await p.locator('[data-rule]').evaluateAll((rows) => rows.map((el) => el.dataset.rule));
    assert.ok(changed.filter((id) => !original.includes(id)).length >= 3);
    assert.equal((await slot()).crumbs, 26);
    await tap('Use original');
    assert.deepEqual(
      await p.locator('[data-rule]').evaluateAll((rows) => rows.map((el) => el.dataset.rule)),
      original,
    );
    await tap('Use Encore');
    await p.locator('[data-rule]').first().tap();
    await resume();
    await phase('draft');
    assert.deepEqual((await slot()).draft, [changed[0]]);
    assert.equal((await slot()).crumbs, 26);
    assert.ok(await p.getByRole('button', { name: 'Use original' }).isDisabled());
    assert.deepEqual(errors, []);
    console.log(
      'Checked late card exchanges and sales, repeated purchases, restock, independent supplies, saved reservation, completed duel, wager settlement, retry, Encore preview, unlock and restore.',
    );
  } catch (e) {
    await shot('Market-blocked');
    console.error(errors, (await p.locator('body').innerText()).slice(-440));
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
