// Run against the local development server. Set DRILL_PROOF to a screenshot directory.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173/';
const key = 'pigeon-chess:roost:1';
(async () => {
  const browser = await chromium.launch({
    args: process.env.FLAT ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'],
  });
  const errors = [];
  try {
    const p = await browser.newPage({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      reducedMotion: process.env.FLAT ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => errors.push(e.message));
    const btn = (name) => p.getByRole('button', { name, exact: true }).first();
    const sheet = p.getByRole('dialog', { name: 'Flock' });
    const capture = async (name) => {
      if (process.env.DRILL_PROOF)
        await p.screenshot({ path: process.env.DRILL_PROOF + '/' + name + '.jpg', quality: 94 });
    };
    const archive = () => p.evaluate((k) => localStorage.getItem(k), key);
    await p.goto(base + 'story/');
    await p.locator('[data-phase="hub"]').waitFor();
    await p.evaluate(async (k) => {
      const { fresh, blank } = await import('/src/components/Roost/campaign.ts');
      const r = fresh('campaign', 0, 0, 2);
      r.phase = 'map';
      r.squad.push({ id: 'p5', kind: 'rook', xp: 0 });
      r.nextId = 6;
      r.squad.forEach((u) => (u.xp = 14));
      r.relics = ['armor', 'hollow'];
      localStorage.setItem(k, JSON.stringify({ version: 2, meta: blank(), slots: { campaign: r } }));
    }, key);
    await p.reload();
    await btn('Continue run').tap();
    await btn('Your flock').tap();
    await sheet.waitFor();
    const start = await archive();
    const trial = sheet.getByRole('region', { name: 'Practice move' });
    const play = () => trial.getByRole('button', { name: /^Play c2/ }).tap();
    const pick = async (id) => sheet.locator('[data-trait="' + id + '"]').tap();
    const confirm = sheet.locator('[data-commit-trait]');
    const size = async (width, height, name) => {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(700);
      const overflow = await sheet.evaluate((root) =>
        Array.from(root.querySelectorAll('header,footer,section'))
          .filter((el) => el.scrollWidth > el.clientWidth + 2)
          .map((el) => el.tagName + ':' + el.className),
      );
      await capture(name);
      assert.deepEqual(overflow, []);
    };
    await pick('mimic');
    assert.equal(await confirm.count(), 0);
    await pick('bomb');
    await size(390, 844, 'learn');
    assert.equal(
      await trial.locator('[aria-pressed="true"]').evaluate((el) => getComputedStyle(el).backgroundImage),
      'none',
      'the selected piece stays visible',
    );
    await play();
    await btn('Reset example').waitFor();
    await trial.getByText(/blast hit nearby/).waitFor();
    await p.waitForTimeout(400);
    await capture('blast');
    await btn('Reset example').tap();
    await size(320, 568, 'small');
    await size(810, 390, 'landscape');
    await size(1366, 780, 'wide');
    await btn('Inventory').tap();
    await capture('inventory');
    await btn('Training').tap();
    await btn('Done').tap();
    assert.equal(await archive(), start);
    await btn('Your flock').tap();
    await pick('pickpocket');
    await confirm.tap();
    await pick('tip');
    await play();
    await btn('Reset example').waitFor();
    await p.waitForTimeout(800);
    await capture('tip');
    await confirm.tap();
    await btn('Done').tap();
    const current = JSON.parse(await archive()).slots.campaign;
    const original = JSON.parse(start).slots.campaign;
    original.squad[1].evo = 'pickpocket';
    original.squad[1].mutation = 'tip';
    assert.deepEqual(current.squad, original.squad);
    for (const k of ['crumbs', 'relics', 'hand', 'life', 'wins']) assert.deepEqual(current[k], original[k]);
    if (process.env.ALL_DRILLS) {
      const choices = await p.evaluate(async () => {
        const { evolutions, mutations } = await import('/src/components/Roost/lore.ts');
        return Object.entries(evolutions).flatMap(([kind, keys]) =>
          keys.map((evo) => ({ kind, evo, mutations: mutations[evo] })),
        );
      });
      const exercise = async (id) => {
        await pick(id);
        await play();
        await btn('Reset example').waitFor();
        const text = await trial.getByRole('status').innerText();
        assert.ok(text.length > 20, 'Missing explanation for ' + id);
        console.log(id, text);
      };
      // Four fresh rosters let us select all branches of every tree through
      // the real UI without editing a purchased upgrade.
      for (let branch = 0; branch < 4; branch++) {
        const set = choices.filter((v, i) => i % 4 === branch);
        const data = JSON.parse(start);
        data.meta.feathers = 32;
        data.slots.campaign.squad = [
          data.slots.campaign.squad[0],
          ...set.map(({ kind }, i) => ({ id: 'p' + (i + 1), kind, xp: 14 })),
        ];
        await p.evaluate(([k, data]) => localStorage.setItem(k, JSON.stringify(data)), [key, data]);
        await p.reload();
        await btn('Continue run').tap();
        await btn('Your flock').tap();
        for (const [i, item] of set.entries()) {
          await sheet
            .locator('[data-member]')
            .nth(i + 1)
            .tap();
          await exercise(item.evo);
          await confirm.tap();
          for (const id of item.mutations) await exercise(id);
        }
        await btn('Done').tap();
        const squad = JSON.parse(await archive()).slots.campaign.squad;
        for (const [i, item] of set.entries()) {
          assert.equal(squad[i + 1].evo, item.evo);
          assert.equal(squad[i + 1].mutation, undefined, 'viewing an example spent a mutation');
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      'Locked previews, two-stage blast, resize, inventory, exit without changes, confirmed evolution and mutation passed.',
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
