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
    // A move can be fatal even if its destination is not red. The broom
    // hits a pawn on e3, which would explode next to the king on f2.
    await p.evaluate(async (key) => {
      const { fresh, blank, spec, launch } = await import('/src/components/Roost/campaign.ts');
      const { lockHand, offer } = await import('/src/components/Roost/hand.ts');
      const run = fresh('campaign', 0, 0, 13);
      const fight = launch(run, { ...spec(run), goal: 'clear', size: 6, seed: 42 });
      const r = lockHand({ ...fight, draft: offer(fight.battle).slice(0, 3) });
      const b = r.battle;
      const king = b.units.find((u) => u.id === b.leader);
      const pawn = b.units.find((u) => !u.enemy && u.kind === 'pawn');
      const rival = b.units.find((u) => u.enemy);
      Object.assign(king, { at: 35, hp: 1, shield: 0 });
      Object.assign(pawn, { at: 22, shield: 0, hp: 1 });
      Object.assign(rival, { at: 0, kind: 'rook' });
      Object.assign(b, {
        units: [king, pawn, rival],
        hazard: 'sweep',
        danger: [22],
        warning: 'Broom sweep',
        charged: true,
        bonus: 0,
        rules: [],
        terrain: {},
        holes: [],
        bread: [],
      });
      localStorage.setItem(key, JSON.stringify({ version: 2, meta: blank(), slots: { campaign: r } }));
    }, key);
    await p.reload();
    const button = (name) => p.getByRole('button', { name, exact: true });
    await button('Continue run').tap();
    const origin = p.locator('[data-arena-grid] [data-square="35"]');
    const target = p.locator('[data-arena-grid] [data-square="29"]');
    await origin.tap();
    assert.equal(await target.getAttribute('data-risk'), 'defeat');
    const before = await read();
    await button('Preview').tap();
    await target.tap();
    await p.locator('[data-square="22"] [data-blast-start]').waitFor();
    await snap('blast-preview');
    await target.tap();
    await p.getByRole('dialog', { name: 'Certain defeat' }).waitFor();
    await snap('blast-warning');
    await button('Choose another action').tap();
    assert.deepEqual(await read(), before);
    await target.tap();
    await button('Play anyway').tap();
    await p.waitForFunction(
      (k) => JSON.parse(localStorage.getItem(k)).slots.campaign.battle.phase === 'lost',
      key,
    );
    const fallen = (await read()).deaths.slice(-2);
    assert.deepEqual(fallen.map((d) => d.at), [22, 29]);
    assert.match(fallen[0].source, /sweep/);
    assert.match(fallen[1].source, /Explosive pawns at e3/);
    console.log('Marked pawn blast, cancel and defeat OK');
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
