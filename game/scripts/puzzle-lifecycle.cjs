// Run against a dev server with BASE_URL=http://localhost:5173/ node scripts/puzzle-lifecycle.cjs
// The old scene listener ran after Phaser destroyed its loop when a phone breakpoint changed.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const phone = { width: 392, height: 800 };
    const desktop = { width: 1220, height: 800 };
    const page = await browser.newPage({ viewport: phone, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack || error.message));
    await page.addInitScript(() => {
      for (const prefix of ['', 'winter-preview/']) {
        localStorage.setItem(prefix + 'pg2-tutorial', 'done');
        localStorage.setItem(
          prefix + 'pg2-settings',
          JSON.stringify({
            board3d: false,
            coachNudges: false,
            sfxEnabled: false,
            bgmEnabled: false,
          }),
        );
      }
    });
    await page.goto(new URL('puzzles', process.env.BASE_URL || 'http://localhost:5173/').href);
    const action = name => page.getByRole('button', { name, exact: true }).first();
    const resize = async size => {
      await page.setViewportSize(size);
      // Wait until the browser delivers MediaQueryList changes and the next Phaser step.
      await page.evaluate(
        () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
    };
    for (const size of [desktop, phone]) {
      await action('Play').tap();
      await page.locator('[data-board-grid]:not([data-board-waiting]) canvas').first().waitFor();
      assert.equal(await page.locator('[data-board3d]').count(), 0);
      await resize(size);
      // The current board still accepts moves after crossing the breakpoint.
      await page.locator('[data-square="a1"]').tap();
      await page.locator('[data-square="a8"]').tap();
      await action('Play again').waitFor();
      await action('Puzzles').tap();
      await action('Play').waitFor();
      // A retired scene must not try to wake any more, in either direction.
      await resize(size === desktop ? phone : desktop);
      await resize(size);
    }
    assert.deepEqual(errors, []);
    console.log('Puzzle board survived live resizes and teardown in both directions.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
