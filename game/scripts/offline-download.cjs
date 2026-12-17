// The production worker is served on a metered connection by offline-check.cjs.
// On a real phone the browser supplies the connection type.
module.exports = async ({ browser, base, check, failAsset }) => {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'allow',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.setDefaultTimeout(45_000);
  const row = (state) => page.locator('[data-offline="' + state + '"]');
  const press = (name) => page.getByRole('button', { name, exact: true }).first().tap();
  const capture = async (name) => {
    if (process.env.OFFLINE_PROOF) await page.screenshot({ path: process.env.OFFLINE_PROOF + '-' + name + '.png' });
  };
  try {
    await page.addInitScript(() => localStorage.setItem('pg2-tutorial', 'skipped'));
    await page.goto(base);
    await press('Settings');
    await row('partial').waitFor();
    check(/MB left/.test(await row('partial').innerText()), 'mobile: shows remaining download, no automatic bulk fetch');
    await capture('partial');
    failAsset(true);
    await press('Download');
    await row('failed').waitFor();
    check(true, 'mobile: a missing asset cannot report ready');
    await capture('failed');
    failAsset(false);
    await press('Check again');
    await row('partial').waitFor();
    await press('Download');
    await row('ready').waitFor();
    check(true, 'mobile: retry finishes the set');
    await capture('ready');
    await context.setOffline(true);
    await page.goto(base + 'story/');
    await page.locator('[data-phase=hub]').waitFor();
    check(true, 'mobile: direct entry to Rule the Roost offline');
    check(!errors.length, 'mobile: no page errors ' + errors.join(' | '));
  } catch(error) {
    await capture('error');
    console.error((await page.locator('body').innerText()).slice(0,500));
    throw error;
  } finally {
    await context.close();
  }
};
