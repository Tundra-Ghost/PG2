const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
// Test the no-WebGL edition as a first-time viewer and a returning player.
const fs = require('node:fs');
const url = process.env.BASE_URL || 'http://127.0.0.1:5173/';
const beta = url.includes('beta/');
(async () => {
  const web = await chromium.launch({ args: ['--disable-webgl'] });
  const p = await web.newPage({
    hasTouch: true,
    viewport: { width: 360, height: 740 },
    reducedMotion: 'reduce',
  });
  const b = (name) => p.getByRole('button', { name, exact: true }).first();
  const tap = (name) => b(name).tap();
  const errors = [];
  p.setDefaultTimeout(40000);
  p.on('pageerror', (e) => errors.push(e.message));
  const phase = (kind) => p.locator('[data-phase="' + kind + '"]').waitFor();
  const check = p.getByRole('checkbox', { name: /Skip familiar/ });
  const flat = p.locator('[data-cinema="flat"]');
  const snap = async (name) => {
    const plate = p.locator('[data-plate]');
    if (name === 'capture' || name.startsWith('contract')) {
      const visible = await plate.evaluate((s) => {
        const r = s.getBoundingClientRect(),
          stage = s.parentElement.parentElement.getBoundingClientRect();
        const bg = getComputedStyle(s).backgroundImage;
        return (
          bg.includes('plates') &&
          r.width > 100 &&
          r.left >= stage.left - 1 &&
          r.right <= stage.right + 1 &&
          r.top >= stage.top - 1 &&
          r.bottom <= stage.bottom + 1
        );
      });
      assert.ok(visible, name + ' must be within the stage');
    }
    if (process.env.SHOTS) {
      fs.mkdirSync(process.env.SHOTS, { recursive: true });
      await p.screenshot({ path: process.env.SHOTS + '/repeat-' + name + '.jpg', quality: 90 });
    }
  };
  const saveKey = (beta ? 'winter-preview/' : '') + 'pigeon-chess:roost:1';
  const save = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), saveKey);
  try {
    await p.goto(url + 'story/');
    await tap('Start run');
    await flat.waitFor();
    await tap('Automatic advance');
    await tap('Pause scene');
    await check.check();
    await snap('pause');
    await p.keyboard.press('Escape');
    await tap('Skip scene');
    await flat.locator('header').getByText('The bench made its choice', { exact: true }).waitFor();
    for (let i = 2; i <= 9; i++) await tap('Next');
    await p.locator('[data-plate=capture]').waitFor();
    await p.waitForTimeout(360);
    await snap('capture');
    const at = await save();
    for (let i = 10; i <= 14; i++) await tap('Next');
    await p.locator('[data-plate=contract]').waitFor();
    await p.waitForTimeout(350);
    await snap('contract-phone');
    await p.setViewportSize({ width: 844, height: 390 });
    await snap('contract');
    await tap('Pause scene');
    await snap('wide');
    await p.keyboard.press('Escape');
    await p.setViewportSize({ width: 360, height: 740 });
    await tap('Skip scene');
    await phase('map');
    const both = await save();
    assert.deepEqual(both.meta.seen, ['hero-0', 'arrival-0']);
    const reload = async (raw) => {
      await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [saveKey, raw]);
      await p.reload();
      await phase('hub');
      await b('Continue run').waitFor();
      assert.equal(await check.count(), 1);
      assert.ok(await check.isChecked());
      await snap('resume');
      await tap('Continue run');
    };
    await reload({ ...at, meta: both.meta });
    await flat.waitFor();
    await p.locator('[data-plate=capture]').waitFor();
    await tap('Skip scene');
    await phase('map');
    delete at.slots.campaign.cinema;
    await reload({ ...at, meta: both.meta });
    await phase('map');
    assert.deepEqual((await save()).meta.seen, both.meta.seen);
    await reload({ ...at, meta: { ...both.meta, seen: ['hero-0'] } });
    await flat.locator('header').getByText('The bench made its choice', { exact: true }).waitFor();
    await tap('Pause scene');
    await check.uncheck();
    await p.keyboard.press('Escape');
    await tap('Skip scene');
    await phase('map');
    await p.reload();
    await phase('hub');
    assert.ok(!(await check.isChecked()));
    assert.deepEqual(errors, []);
    console.log('Passed stills, pause, remembered readings, mid-scene resume and unseen scenes.');
  } catch (e) {
    await snap('error');
    console.log((await p.locator('body').innerText()).slice(0, 260));
    throw e;
  } finally {
    await web.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
