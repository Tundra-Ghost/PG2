// Drive all three stops through user controls. Only the ticket stubs are
// prepared, using a disposable browser profile. No board state is injected.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173/';
const flat = !!process.env.FLAT;
const dir = process.env.SHOTS;
const proofs = [
  {
    draft: ['gravecall', 'glide', 'mourning'],
    trace: [[33], [33, 26], [26, 20], [20, 15], [35, 28], [30, 25]],
  },
  { draft: ['bunker', 'rocket', 'alarm'], trace: [[60], [60, 44], [44, 28], [28, 12], [12, 5]] },
  {
    draft: ['shunt', 'haunt', 'thunder'],
    trace: [
      [60],
      [57, 9],
      [57, 9],
      [57, 33],
      [60, 53],
      [56, 49],
      [53],
      [33, 35],
      [35, 3],
      [53, 62],
      [62, 61],
      [3, 1],
      [1, 41],
      [61, 54],
      [54],
      [54, 63],
      [63, 54],
      [49, 42],
    ],
  },
];
(async () => {
  const b = await chromium.launch({ args: [flat ? '--disable-webgl' : '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({
    viewport: { width: 393, height: 810 },
    hasTouch: true,
    reducedMotion: flat ? 'reduce' : 'no-preference',
  });
  const errors = [];
  p.on('pageerror', (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  p.setDefaultTimeout(45000);
  const button = (name) => p.getByRole('button', { name, exact: true });
  const tap = async (name) => {
    await button(name).tap();
    console.log(name);
  };
  const shot = async (name) => {
    if (!dir) return;
    fs.mkdirSync(dir, { recursive: true });
    await p.waitForTimeout(flat ? 280 : 1150);
    await p.screenshot({ path: dir + '/' + (flat ? 'still' : 'live') + '-' + name + '.jpg', quality: 92 });
  };
  const again = async () => {
    await tap('More');
    await tap('Lost & Found');
    await tap('Board the last local');
    await p.getByRole('dialog', { name: 'The last local' }).waitFor();
  };
  const prefix = base.includes('/beta/') || process.env.BETA === '1' ? 'winter-preview/' : '';
  try {
    await p.addInitScript((prefix) => {
      localStorage.setItem(prefix + 'pg2-tutorial', 'skipped');
      for (const name of ['ticket', 'silver', 'ember', 'gilt', 'signal', 'mail', 'nightline', 'fare'])
        localStorage.setItem(prefix + 'pigeon-chess:found:1:' + name, '1');
      if (!localStorage.getItem(prefix + 'pigeon-chess:roost:1'))
        localStorage.setItem(
          prefix + 'pigeon-chess:roost:1',
          JSON.stringify({ version: 2, slots: {}, meta: { roster: [0], feathers: 827 } }),
        );
    }, prefix);
    const save = () => p.evaluate(() => localStorage.getItem('pigeon-chess:roost:1'));
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    const before = await save();
    assert.ok(before && JSON.parse(before).meta.feathers === 827, 'Seeded campaign is visible');
    await again();
    await shot('intro');
    await p.goBack();
    await tap('Board the last local');
    const square = (i) => p.locator('[data-square="' + i + '"][aria-disabled="false"]');
    const pack = async (i) => {
      for (const name of proofs[i].draft)
        await p
          .locator('[data-rule="' + name + '"]')
          .first()
          .tap();
      await tap('Lock hand');
      await p.locator('[data-square]').first().waitFor();
    };
    for (let i = 0; i < 3; i++) {
      if (i === 1) {
        await button('Next').waitFor();
        await p.reload();
        await again();
      }
      await tap('Next');
      await tap('Next');
      await shot('act' + i);
      await tap('Draft for this stop');
      await shot('deal' + i);
      if (i === 0) {
        await tap('Leave train');
        await tap('Keep playing');
        await pack(i);
        await p.goBack();
        await button('Keep playing').waitFor();
        await p.goBack();
        await button('Keep playing').waitFor({ state: 'hidden' });
        await p.goBack();
        await tap('Keep playing');
        await tap('Concede');
        await p.locator('button').filter({ hasText: 'Concede' }).last().tap();
        await button('Retry this stop').waitFor();
        await shot('missed');
        await tap('Retry this stop');
      }
      await pack(i);
      await shot('start' + i);
      let n = 0;
      for (const move of proofs[i].trace) {
        if (move.length === 1) await p.locator('[aria-describedby="captain-power"]').tap();
        for (const j of move) await square(j).tap();
        console.log(i, n++, move);
      }
      await button('Next').waitFor();
      assert.equal(await save(), before);
    }
    await tap('Skip scene');
    await shot('choice');
    await tap('Take Moss home');
    await shot('east');
    await tap('Leave the train');
    await p.getByText('Amber lamp earned').waitFor();
    await tap('Revisit the ending');
    await tap('Skip scene');
    await tap('Stay at the station');
    await shot('west');
    await tap('Leave the train');
    await p.getByText('Both windows lit').waitFor();
    for (const colour of ['amber', 'blue', 'amber', 'blue']) await tap('Ring the ' + colour + ' lamp');
    await p.getByText(/first train, Sunday/).waitFor();
    await shot('postscript');
    await tap('Revisit the ending');
    await tap('Skip scene');
    await tap('Take Moss home');
    await tap('Ride again');
    await tap('Next');
    await tap('Next');
    await tap('Draft for this stop');
    await p.goBack();
    await tap('Leave this stop');
    await tap('Restart stop 1');
    await p.getByText('Platform zero').first().waitFor();
    await p.goBack();
    await button('Restart stop 1').waitFor();
    await tap('Relics');
    await p.getByText('The amber lamp').waitFor();
    await p.getByText('The blue lamp').waitFor();
    await shot('relics');
    await tap('Close Lost & Found');
    if (flat) {
      await p.locator('[data-park-lights]').waitFor();
      assert.equal(await p.locator('[data-park-lights] svg').count(), 2);
      await shot('reward');
    } else {
      await p.locator('canvas[data-park-ready]').waitFor();
      await shot('reward');
      await tap('Park camera');
      await shot('reward-camera');
    }
    assert.equal(await save(), before);
    assert.deepEqual(errors, []);
    console.log('All stops, both endings and campaign isolation passed.');
  } catch (e) {
    await shot('failure');
    console.error((await p.locator('body').innerText()).slice(-1800));
    throw e;
  } finally {
    await b.close();
  }
})();
