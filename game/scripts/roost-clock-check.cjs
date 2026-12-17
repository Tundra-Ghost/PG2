// A guest save with one square marked twice, then two actual power uses.
// This harness imports the game engine from the developer server.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const key = 'pigeon-chess:roost:1';
const dir = process.env.SHOTS;
const flat = !!process.env.FLAT;
(async () => {
  const b = await chromium.launch({ args: [flat ? '--disable-webgl' : '--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({
      viewport: { width: 393, height: 810 },
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(45000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const snap = async (n) => {
      if (!dir) return;
      fs.mkdirSync(dir, { recursive: true });
      await p.waitForTimeout(500);
      await p.screenshot({ path: dir + '/' + (flat ? 'flat-' : 'live-') + n + '.jpg', quality: 95 });
    };
    const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)).slots.campaign.battle, key);
    await p.goto(base + 'story/');
    await p.locator('[data-phase="hub"]').waitFor();
    const at = await p.evaluate(async (k) => {
      const { fresh, blank, spec, launch } = await import('/src/components/Roost/campaign.ts');
      const { lockHand, offer } = await import('/src/components/Roost/hand.ts');
      const run = fresh('campaign', 7, 0, 13);
      const encounter = launch(run, { ...spec(run), district: 9, goal: 'boss', size: 6, seed: 42 });
      const r = lockHand({ ...encounter, draft: offer(encounter.battle).slice(0, 3) });
      const battle = r.battle;
      const at = battle.units.find((u) => !u.enemy).at;
      battle.danger = [at];
      battle.delayed = [at];
      battle.hazard = 'rewind';
      battle.warning = 'Rewind · 1 damage on red. Next · same tile';
      localStorage.setItem(k, JSON.stringify({ version: 2, meta: blank(), slots: { campaign: r } }));
      return at;
    }, key);
    await p.reload();
    await p.getByRole('button', { name: 'Continue run', exact: true }).tap();
    const grid = p.locator('[data-arena-grid]');
    await grid.waitFor();
    const square = (i) => grid.locator('[data-square="' + i + '"]');
    const target = square(at);
    assert.match(await target.getAttribute('aria-label'), /Rewind now and next round/);
    await snap('double');
    await target.tap();
    await p.getByRole('button', { name: 'Inspect piece', exact: true }).tap();
    await p
      .getByText(/Blue clock/)
      .first()
      .waitFor();
    await snap('inspect');
    await p.getByRole('button', { name: 'Back to fight', exact: true }).first().tap();
    const roll = p.getByRole('button', { name: /Loaded dice/ }).first();
    assert.match(await p.locator('#captain-power').innerText(), /next round/);
    const before = await read();
    for (let i = 1; i >= 0; i--) {
      await roll.tap();
      await snap('aim-' + i);
      await grid.locator('[data-square][aria-label*="available"]').first().tap();
      await p.waitForFunction(
        ([k, i]) => JSON.parse(localStorage.getItem(k)).slots.campaign.battle.power === i,
        [key, i],
      );
      const after = await read();
      assert.deepEqual(after.danger, before.danger);
      assert.equal(after.turn, before.turn);
      assert.equal(after.bread.length, before.bread.length + 2 - i);
      await snap('roll-' + i);
    }
    assert.deepEqual(errors, []);
    console.log('Clock: double warning, inspect, and two rerolls kept the red square due this turn.', {
      flat,
    });
  } catch (e) {
    console.error(e);
    throw e;
  } finally {
    await b.close();
  }
})().catch(() => {
  process.exitCode = 1;
});
