// Test with a local Vite dev server. These are standalone browser guest
// fixtures for the two ends of a run.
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

    p.setDefaultTimeout(15000);
    const { early, final, broke } = await p.evaluate(async () => {
      const { blank, fresh, launch, settle } = await import('/src/components/Roost/campaign.ts');
      const { lockHand, offer } = await import('/src/components/Roost/hand.ts');
      const { backup } = await import('/src/components/Roost/travel.ts');
      function boss(chapter, crumbs) {
        const r = fresh('campaign', 0, 0, 551);
        r.winter.route = chapter ? [0, 6, 2, 7, 4, 5] : r.winter.route;
        r.winter.lights = r.winter.route.slice(0, chapter);
        const seed = launch({
          ...r,
          phase: 'duel',
          chapter,
          step: 12,
          wins: 10 * chapter + 9,
          path: Array(12).fill(0),
        });
        const win = lockHand({ ...seed, draft: offer(seed.battle).slice(0, 3) });
        win.battle.phase = 'won';
        const [campaign, meta] = settle(win, { ...blank(), letters: r.winter.lights });
        campaign.crumbs = crumbs;
        const state = { version: 2, slots: { campaign }, meta };
        backup(state);
        return state;
      }
      return { early: boss(0, 110), final: boss(5, 154), broke: boss(5, 9) };
    });
    const send = async (cost) => {
      await tap(/Light the table/);
      await tap('Send ' + cost + ' crumbs');
      await p.getByText(/Letter saved/).waitFor();
    };
    await resume(early);
    await phase('loot');
    await shot('first');
    await tap(/Light the table/);
    await p.getByText(/Next boss courier/).waitFor();
    await shot('review');
    await tap('Cancel');
    assert.equal((await slot()).crumbs, 110);
    await send(40);
    await resume();
    await phase('loot');
    assert.equal((await slot()).crumbs, 70);
    assert.deepEqual((await slot()).winter.lights, [0]);
    assert.equal(await p.getByRole('button', { name: /Light the table/ }).count(), 0);
    await shot('first-lit');
    await p.locator('button[data-risk][aria-haspopup="dialog"]').first().tap();
    await tap('Claim reward');
    await tap('Skip scene');
    await phase('decision');
    assert.deepEqual((await slot()).winter.lights, [0]);
    await resume(broke);
    await phase('loot');
    assert.ok(await p.getByRole('button', { name: /Light the table/ }).isDisabled());
    assert.equal(await p.locator('button[data-risk]').count(), 0);
    await shot('broke');
    await tap('Take the keys');
    await tap('Skip scene');
    await p.getByText('Who holds the keys?').waitFor();
    assert.equal((await slot()).crumbs, 9);
    await resume(final);
    await phase('loot');
    await tap('Take the keys');
    const review = p.getByRole('dialog');
    await review.getByText(/closes A table for two/).waitFor();
    await tap('Cancel');
    assert.equal((await slot()).crumbs, 154);
    await send(140);
    await shot('last-lit');
    assert.equal((await slot()).crumbs, 14);
    await tap('Take the keys');
    await tap('Skip scene');
    await p.getByText('Who holds the keys?').waitFor();
    await shot('council');
    const letters = p.locator('details[data-council] summary');
    await letters.tap();
    await p.getByText('Corvin, former sentry').waitFor();
    await letters.tap();
    await tap(/Ending 01/);
    await tap(/Seal/);
    await tap('Skip scene');
    await phase('victory');
    await p.getByText('A light in every district').waitFor();
    await shot('gazette');
    await p.setViewportSize({ width: 1360, height: 900 });
    await shot('wide');
    assert.deepEqual((await slot()).winter.lights, [0, 6, 2, 7, 4, 5]);
    assert.deepEqual(errors, []);
    console.log(
      'First project and normal loot, cancellation, reload, funds, council, six streets, verdict and Gazette passed.',
    );
  } catch (e) {
    await shot('Lights-blocked');
    console.error(errors, (await p.locator('body').innerText()).slice(-440));
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
