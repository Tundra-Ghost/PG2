// Touch targeting for the three powers that preview by default. Uses the developer server.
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
    for (const [hero, title] of [
      [3, 'Sewer call'],
      [5, 'Pilfer'],
      [6, 'Masonry'],
    ]) {
      const at = await p.evaluate(
        async ([k, hero]) => {
          const { fresh, blank, spec, launch } = await import('/src/components/Roost/campaign.ts');
          const { lockHand, offer } = await import('/src/components/Roost/hand.ts');
          const run = fresh('campaign', hero, 0, 13);
          const encounter = launch(run, { ...spec(run), goal: 'clear', size: 6, seed: 42 });
          const r = lockHand({ ...encounter, draft: offer(encounter.battle).slice(0, 3) });
          const state = r.battle;
          const king = state.units.find((u) => u.id === state.leader);
          const rook = state.units.find((u) => u.enemy);
          const pawn = state.units.find((u) => u.enemy && u !== rook);
          king.at = 32;
          rook.at = 2;
          rook.kind = 'rook';
          pawn.at = 0;
          pawn.kind = 'pawn';
          state.bread = [14];
          state.terrain = {};
          state.units = [king, rook, pawn];
          localStorage.setItem(k, JSON.stringify({ version: 2, meta: blank(), slots: { campaign: r } }));
          return hero === 5 ? 0 : hero === 3 ? 14 : 20;
        },
        [key, hero],
      );
      await p.reload();
      await p.getByRole('button', { name: 'Continue run', exact: true }).tap();
      const grid = p.locator('[data-arena-grid]');
      await grid.waitFor();
      const site = grid.locator('[data-square="' + at + '"]');
      const cast = p.getByRole('button', { name: new RegExp(title) }).first();
      await cast.tap();
      await snap(title + '-aim');
      const before = await read();
      await site.tap();
      assert.equal((await read()).power, before.power);
      await p.getByText(/again to cast/).waitFor();
      await snap(title + '-ready');
      if (hero === 6) assert.match(await site.getAttribute('aria-label'), /Blocks Rival rook/);
      await cast.tap();
      assert.equal((await read()).power, before.power);
      await cast.tap();
      await site.tap();
      await site.tap();
      await p.waitForFunction(
        ([k, n]) => JSON.parse(localStorage.getItem(k)).slots.campaign.battle.power === n,
        [key, before.power - 1],
      );
      const after = await read();
      if (hero === 3) assert.equal(after.units.filter((u) => u.temp && u.kind === 'pawn').length, 2);
      if (hero === 5) assert.equal(after.units[0].shield, 1);
      if (hero === 6) assert.equal(after.terrain[at], 'wall');
      await snap(title + '-cast');
      console.log(title, 'preview, cancel, commit OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
