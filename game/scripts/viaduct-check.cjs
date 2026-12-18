// Exercise the optional print room in a throwaway profile. Test both sides
// of a clue, Back on top of More, an interrupted render, and the PNG press.
// No real replays, personal details or campaign profiles are necessary.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173/';
const flat = !!process.env.FLAT;

(async () => {
  const browser = await chromium.launch({ args: [flat ? '--disable-webgl' : '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 393, height: 851 },
      reducedMotion: 'reduce',
    });
    const issues = [];
    page.on('pageerror', (e) => issues.push(e.message));
    page.setDefaultTimeout(60000);
    await page.addInitScript(() => {
      for (const prefix of ['', 'winter-preview/']) {
        localStorage.setItem(prefix + 'pg2-tutorial', 'done');
        localStorage.setItem(
          prefix + 'pg2-settings',
          JSON.stringify({ bgmEnabled: false, sfxEnabled: false }),
        );
        // Deliberately short of the finale by two. One mark on each
        // side of the reel should be enough to light the lamps.
        for (const key of ['mask', 'rivet', 'vent', 'birds'])
          localStorage.setItem(prefix + 'pigeon-chess:mural:1:' + key, '1');
      }
    });
    const sheet = page.locator('dialog[open]');
    const button = (name, where = sheet) =>
      where.getByRole('button', { name, exact: typeof name === 'string' }).first();
    const tap = async (name, where) => button(name, where).tap();
    const wall = async () => {
      await tap('More', page);
      await tap('The viaduct', page);
      await button('First night').waitFor();
    };
    const home = page.locator('[data-park-more-button]');
    await page.goto(base);
    await tap('More', page);
    await tap('Replays', page);
    await tap(/One extra frame/, page);
    await tap('Splice A');
    await sheet.getByText('Start with every piece on its home square.').waitFor();
    for (const f of 'BCA') {
      await tap('Inspect Frame ' + f);
      await tap('Splice ' + f);
    }
    await button('Paint the wall').waitFor();
    await tap('Turn over');
    await tap('Back one');
    await tap('Flip');
    await tap('Play');
    await tap(/^g8$/i);
    await button('Paint the wall').waitFor();
    await page.goBack();
    await sheet.waitFor({ state: 'hidden' });
    await button(/One extra frame/, page).waitFor();
    await page.goto(base);
    await wall();
    await tap('Set the lights');
    await tap(/^b2 place/);
    await sheet.getByText(/crossed beams/).waitFor();
    await tap('Undo lamp');
    for (const cell of ['d2', 'a3', 'c4']) await tap(new RegExp('^' + cell + ' place'));
    await tap('Paint the wall');
    await tap('Next');
    await tap('A little duck');
    if (!flat) {
      const stage = sheet.locator('[data-ink-stage="live"]');
      await stage.waitFor();
      const ext = await stage.evaluateHandle((el) =>
        el.getContext('webgl2').getExtension('WEBGL_lose_context'),
      );
      await ext.evaluate((x) => x.loseContext());
      await sheet.locator('[data-ink-stage="paper"]').waitFor({ state: 'attached' });
      assert.equal(await sheet.locator('img:visible').count(), 1);
      await ext.evaluate((x) => x.restoreContext());
      await stage.waitFor();
      assert.equal(await sheet.locator('img:visible').count(), 0);
      await ext.dispose();
    }
    await tap('Skip scene');
    await tap('Print room');
    const proof = sheet.locator('a[download]');
    for (const [label, w, h] of [
      ['Phone', 1170, 2532],
      ['Postcard', 1690, 1120],
    ]) {
      await tap(label);
      await proof.waitFor();
      await page.waitForFunction((width) => document.querySelector('dialog img')?.naturalWidth === width, w);
      assert.equal(await sheet.locator('img').evaluate((el) => el.naturalHeight), h);
      const [download] = await Promise.all([page.waitForEvent('download'), proof.tap()]);
      assert.equal(await download.failure(), null);
      assert.match(download.suggestedFilename(), /\.png$/);
    }
    await tap('Back to the wall');
    await tap('First night');
    await button('Skip scene').waitFor();
    for (const [width, height] of [
      [320, 568],
      [640, 320],
      [1360, 800],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(370);
      assert(await sheet.evaluate((el) => el.scrollWidth <= innerWidth + 1));
      assert(await button('Next').isVisible());
    }
    await page.keyboard.press('Escape');
    await sheet.waitFor({ state: 'hidden' });
    assert.equal(await home.getAttribute('aria-expanded'), 'true');
    await page.goBack();
    await page.waitForFunction(
      () => document.querySelector('[data-park-more-button]')?.getAttribute('aria-expanded') === 'false',
    );
    await page.reload();
    await wall();
    await button('Relight the wall').waitFor();
    await tap('Leave the workshop');
    await sheet.waitFor({ state: 'hidden' });
    assert.equal(await home.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(issues, []);
    console.log(
      'Prints, lights, both formats, nested navigation and reload passed in ' +
        (flat ? 'paper' : 'WebGL') +
        ' mode.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
