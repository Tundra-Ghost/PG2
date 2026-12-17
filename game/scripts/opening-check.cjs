// Isolated local browser fixtures exercise transitions otherwise hours apart.
// No test shortcut, debug route or injected board is shipped in the app.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const shots = process.env.SHOTS;
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const key = 'pigeon-chess:roost:1';
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const press = (name) =>
    p
      .getByRole('button', { name, exact: typeof name === 'string' })
      .first()
      .tap();
  const phase = (name) => p.locator('[data-phase="' + name + '"]').waitFor();
  const get = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  async function snap(label) {
    if (!shots) return;
    fs.mkdirSync(shots, { recursive: true });
    await p.waitForTimeout(350);
    await p.screenshot({ path: path.join(shots, label + '.jpg'), quality: 94 });
  }
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.goto(base + 'story');
    await phase('hub');
    const slot = async () => (await get()).slots.campaign;
    const cell = (i) => p.locator('[data-square="' + i + '"]');
    async function resume(run) {
      if (run)
        await p.evaluate(
          ({ k, run }) => {
            const state = JSON.parse(localStorage.getItem(k));
            state.slots.campaign = run;
            localStorage.setItem(k, JSON.stringify(state));
          },
          { k: key, run },
        );
      await p.reload();
      await press('Continue run');
    }
    await press('Start run');
    await press('Skip scene');
    await press('Skip scene');
    await phase('map');
    await snap('Route');
    await press('Start battle');
    await phase('draft');
    const deck = p.locator('[data-rule]');
    await deck.nth(0).tap();
    await snap('Draft');
    const baseRun = await slot();
    const [a, b] = baseRun.battle.units.filter((u) => !u.enemy && !u.temp && u.id !== baseRun.battle.leader);
    await press('Scout');
    await cell(a.at).tap();
    await snap('Scouting');
    await cell(b.at).tap();
    assert.deepEqual((await slot()).battle.openingSwap, [a.id, b.id]);
    await snap('Swapped');
    await press('Undo');
    assert.equal((await slot()).battle.openingSwap, undefined);
    await cell(b.at).tap();
    await cell(a.at).tap();
    await resume();
    await phase('draft');
    assert.deepEqual((await slot()).draft, baseRun.draft);
    await deck.nth(1).tap();
    await deck.nth(2).tap();
    await p.setViewportSize({ width: 1320, height: 800 });
    await press('Swap set');
    await snap('Plan');
    await press('Keep swap & return');
    await p.getByRole('button', { name: 'Lock hand' }).tap();
    await phase('fight');
    const fight = await slot();
    assert.equal(fight.battle.units.find((u) => u.id === a.id).at, b.at);
    assert.equal(fight.battle.units.find((u) => u.id === b.id).at, a.at);
    assert.equal(fight.battle.openingSwap, undefined);
    await snap('Opening');
    const last = {
      ...fight,
      battle: {
        ...fight.battle,
        turn: fight.battle.limit,
        spec: { ...fight.battle.spec, goal: 'clear' },
        objective: 'Defeat all rivals',
        danger: [],
        storm: undefined,
        hazard: undefined,
        warning: '',
        meter: 0,
      },
    };
    await p.setViewportSize({ width: 360, height: 740 });
    await resume(last);
    await press('Aegis · Shield the flock.');
    await press('Pass');
    await p.getByText('A stolen minute', { exact: true }).waitFor();
    await snap('Minute');
    await resume();
    await press(/Rewind turn/);
    const rewind = await slot();
    assert.equal(rewind.life, last.life);
    assert.deepEqual(rewind.hand, last.hand);
    assert.equal(rewind.battle.rng, last.battle.rng);
    assert.deepEqual(rewind.battle.units, last.battle.units);
    assert.deepEqual(rewind.minutesSpent, [last.battle.spec.district]);
    await press('Pass');
    await phase('lost');
    assert.equal((await slot()).life, last.life - 1);
    await snap('Defeat');
    await resume({ ...last, wager: true });
    await press('Pass');
    await press(/Accept loss/);
    await phase('lost');
    assert.equal((await slot()).crumbs, Math.ceil(last.crumbs / 2));
    await resume({ ...fight, battle: { ...fight.battle, phase: 'won' } });
    await phase('loot');
    await snap('Bounty');
    assert.deepEqual(errors, []);
    console.log(
      'Scouting, hand lock, resuming saves, fatal reply, rewind, wager, settlement and loot passed.',
    );
  } catch (e) {
    await snap('Blocked');
    console.log(
      await p
        .locator('body')
        .innerText()
        .then((x) => x.slice(-460)),
    );
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
