// Run against a local Vite guest profile. Keep both the campaign record
// and this little detour intact through Android Back and reloading.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const key = 'pigeon-chess:roost:1';
const radio = 'pigeon-chess:radio:1:';
const tapeKey = 'pigeon-chess:rooftop-radio:1';
const flat = !!process.env.FLAT;
(async () => {
  const browser = await chromium.launch({ args: [flat ? '--disable-webgl' : '--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({
      viewport: { width: 320, height: 568 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: flat ? 'reduce' : 'no-preference',
    });
    p.setDefaultTimeout(60000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name) => {
      if (!process.env.SHOTS) return;
      fs.mkdirSync(process.env.SHOTS, { recursive: true });
      await p.waitForTimeout(350);
      await p.screenshot({
        path: process.env.SHOTS + '/' + (flat ? 'flat-' : 'webgl-') + name + '.jpg',
        quality: 90,
      });
    };
    const button = (name) => p.getByRole('button', { name, exact: typeof name === 'string' }).first();
    const tap = async (name) => {
      await button(name).tap();
    };
    const peek = (k) => p.evaluate((k) => localStorage.getItem(k), k);
    const receiver = p.getByRole('dialog', { name: 'Rook Radio', exact: true });
    const game = p.locator('dialog[data-shortwave][open]');
    const signal = p.locator('[data-signal]');
    await p.goto(base + 'story/');
    await p.locator('[data-phase="hub"]').waitFor();
    await tap('Journal');
    await button('Close journal').waitFor();
    assert.equal(await signal.count(), 0);
    await p.evaluate(
      async ({ key, radio }) => {
        const { fresh, launch, settle, spec, blank } = await import('/src/components/Roost/campaign.ts');
        const { offer, lockHand } = await import('/src/components/Roost/hand.ts');
        let run = fresh('campaign', 0, 0, 14);
        for (let seed = 1; spec(run).goal !== 'heist' && seed < 128; seed++)
          run = fresh('campaign', 0, 0, seed);
        const host = launch(run, { ...spec(run), goal: 'heist', seed: 13 });
        const draft = lockHand({ ...host, draft: offer(host.battle).slice(0, 3) });
        const b = draft.battle;
        Object.assign(b, { phase: 'won', turn: 2, kills: 0, collected: 3 });
        b.units.find((p) => !p.enemy).at = b.targets[0];
        const [campaign, meta] = settle(draft, blank());
        localStorage.setItem(key, JSON.stringify({ version: 2, slots: { campaign }, meta }));
        for (const id of ['cover', 'sunday']) localStorage.setItem(radio + id, '1');
      },
      { key, radio },
    );
    await p.reload();
    await tap('Continue run');
    await signal.waitFor();
    await p.waitForFunction((key) => localStorage.getItem(key) === '1', radio + 'smuggler');
    const before = await peek(key);
    await shot('win');
    await signal.tap();
    await receiver.getByText('Bread without butter', { exact: true }).waitFor();
    await shot('actor');
    const slider = receiver.getByRole('slider');
    await slider.focus();
    await p.keyboard.press('End');
    await receiver.getByText('Crossed wires').waitFor();
    assert.equal(await slider.inputValue(), '1080');
    await shot('crossed');
    await tap('Tune 101.7');
    await tap('b5 available');
    await tap('d4 available');
    await tap('Hint');
    await receiver.getByText(/Back up one jump/).waitFor();
    await shot('guidance');
    await tap('Undo');
    await tap('a3 available');
    await p.setViewportSize({ width: 667, height: 375 });
    for (const cell of ['c2', 'd4', 'e2']) await tap(cell + ' available');
    await button('Answer the tower').waitFor();
    assert.equal(await peek(radio + 'relay'), '1');
    await shot('landscape');
    await p.goBack();
    await receiver.waitFor({ state: 'detached' });
    assert.equal(await peek(key), before);
    await p.reload();
    await tap('Continue run');
    await p.locator('[data-phase="loot"]').waitFor();
    assert.equal(await signal.count(), 0);
    await p.reload();
    await p.setViewportSize({ width: 393, height: 810 });
    await tap('Journal');
    await signal.tap();
    await tap('Tune 101.7');
    await tap('Answer the tower');
    await game.waitFor();
    await game.locator('[data-part]').first().tap();
    await tap(/^Start wave/);
    await game.locator('[data-arena-grid]').waitFor();
    const tape = await peek(tapeKey);
    assert.ok(tape);
    await shot('first-wave');
    await p.goBack();
    await tap('Keep playing');
    assert.equal(await peek(tapeKey), tape);
    await tap('Back to receiver');
    await tap('Return to receiver');
    await game.waitFor({ state: 'detached' });
    await button('Answer the tower').waitFor();
    await shot('return');
    await tap('Close radio');
    await receiver.waitFor({ state: 'detached' });
    await button('Close journal').waitFor();
    assert.equal(await peek(tapeKey), tape);
    assert.equal(await peek(key), before);
    assert.deepEqual(errors, []);
    console.log('Passed results, tuning, aerial, reload, rooftop, Back, Keep playing, return and isolation.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
