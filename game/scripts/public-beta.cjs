/* End-to-end check over the actual site, using a brand new guest profile. */
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const url = process.argv[2],
  revision = process.argv[3];
if (!url?.endsWith('/beta/play/')) throw Error('Expected the isolated beta address.');
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({ ...devices['Pixel 7'], reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy|localhost:3001/i.test(m.text())) errors.push(m.text());
  });
  p.on('response', (r) => {
    if (r.status() >= 400) console.warn('HTTP', r.status(), r.url());
  });
  p.on('requestfailed', (r) => console.warn('Load failed', r.url(), r.failure()?.errorText));
  const press = (name) => p.getByRole('button', { name, exact: true }).first().tap();
  const phase = (name) => p.locator('[data-phase="' + name + '"]').waitFor();
  const snap = (name) => p.screenshot({ path: 'phone-' + name + '.jpg', quality: 90 });
  try {
    if (revision) {
      let ready = false;
      for (let i = 0; i < 36 && !ready; i++) {
        const resp = await p.request.get(url + 'version.json?t=' + Date.now());
        const info = await resp.json().catch(() => null);
        ready = resp.ok() && info?.commit?.length >= 7 && revision.startsWith(info.commit);
        if (!ready) await p.waitForTimeout(5000);
      }
      assert.ok(ready, 'Expected release did not reach Pages');
    }
    await p.addInitScript(() => {
      if (!location.pathname.includes('/beta/play/')) return;
      const store = window.localStorage;
      if (!store.getItem('pigeon-chess:roost:1')) store.setItem('pigeon-chess:roost:1', 'stable-sentinel');
      window.stableSlot = () => store.getItem('pigeon-chess:roost:1');
    });
    const response = await p.goto(url);
    assert.ok(response.ok());
    await p.waitForSelector('html[data-edition=beta]');
    assert.equal(new URL(p.url()).pathname, '/beta/play/');
    await p.waitForSelector('[data-park-renderer]');
    await snap('park');
    await press('Rule the Roost');
    await phase('hub');
    await press('Start run');
    await phase('intro');
    await p.getByRole('button', { name: 'Skip scene', exact: true }).first().waitFor();
    await snap('scene');
    await press('Skip scene');
    await press('Skip scene');
    await phase('map');
    await press('Start battle');
    const cards = p.locator('[data-rule]');
    await cards.first().waitFor();
    assert.equal(await cards.count(), 5);
    await cards.first().tap();
    await snap('draft');
    await p.reload();
    await phase('hub');
    await press('Continue run');
    await phase('draft');
    assert.equal(await cards.first().getAttribute('aria-pressed'), 'true');
    await cards.nth(1).tap();
    await cards.nth(2).tap();
    await press('Lock hand');
    await phase('fight');
    await p.waitForSelector('[data-square]');
    await snap('table');
    const state = await p.evaluate(() => {
      return {
        count: JSON.parse(localStorage.getItem('pigeon-chess:roost:1')).slots.campaign.battle.rules.length,
        stable: window.stableSlot(),
      };
    });
    assert.deepEqual(state, { count: 3, stable: 'stable-sentinel' });
    assert.deepEqual(errors, []);
    console.log('Signed-out phone passed', url, revision);
  } catch (error) {
    await snap('failure');
    console.error(errors);
    throw error;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
