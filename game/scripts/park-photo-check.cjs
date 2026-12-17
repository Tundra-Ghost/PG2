// Inspect the real WebGL park and downloaded photos across orientation changes.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const dir = process.env.SHOTS;
if (dir) fs.mkdirSync(dir, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const page = await browser.newPage({
      viewport: { width: 393, height: 810 },
      hasTouch: true,
      acceptDownloads: true,
    });
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => errors.push(e.message));
    const button = (name) => page.getByRole('button', { name, exact: true });
    const dialog = page.getByRole('dialog', { name: 'Park camera' });
    const canvas = page.locator('canvas[data-park-ready]');
    const visit = async () => {
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      await canvas.waitFor();
      await button('Park camera').waitFor();
    };
    const shot = async (slug) => {
      await page.waitForTimeout(600);
      if (dir) await page.screenshot({ path: path.join(dir, slug + '.jpg'), quality: 92 });
      const issues = await page.evaluate(() => {
        const out = [];
        const buttons = [
          ...document.querySelectorAll('[aria-label="Park menu"] button, [aria-label="Park menu"] a'),
        ];
        for (const b of buttons) {
          const r = b.getBoundingClientRect();
          if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') continue;
          if (!b.contains(document.elementFromPoint(r.x + 0.5 * r.width, r.y + 0.5 * r.height)))
            out.push('obstructed ' + b.outerHTML.slice(0, 75));
          if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
            out.push('bounds ' + b.outerHTML.slice(0, 75));
        }
        return out;
      });
      assert.deepEqual(issues, [], slug + ': ' + issues);
      console.log(slug);
    };
    await page.addInitScript(() => localStorage.setItem('pg2-tutorial', 'skipped'));
    await visit();
    await shot('01-home');
    await button('Park camera').press('Enter');
    await dialog.waitFor();
    await shot('02-table');
    await button('Courier').tap();
    await shot('03-courier');
    await page.keyboard.press('ArrowRight');
    const rect = await canvas.boundingBox();
    await page.mouse.move(rect.x + rect.width * 0.4, rect.y + rect.height * 0.6);
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width * 0.72, rect.y + rect.height * 0.43, { steps: 6 });
    await page.mouse.up();
    await button('Zoom in').tap();
    await shot('04-orbit');
    await button('Call pigeon').tap();
    await button('Take photo').tap();
    const img = dialog.locator('img');
    await img.waitFor();
    assert.ok(await img.evaluate((e) => e.naturalWidth > 1000 && e.naturalHeight > 1000));
    await shot('05-proof');
    const download = page.waitForEvent('download');
    await dialog.getByRole('link', { name: 'Save photo' }).tap();
    const jpg = await download;
    assert.equal(jpg.suggestedFilename(), 'Pigeon-Chess-Sunrise.jpg');
    assert.equal(await jpg.failure(), null);
    const data = fs.readFileSync(await jpg.path());
    assert.ok(data.length > 10000);
    assert.equal(data.readUInt16BE(), 0xffd8);
    if (dir) await jpg.saveAs(path.join(dir, jpg.suggestedFilename()));
    await page.goBack();
    await button('Take photo').waitFor();
    await button('Take photo').press('Enter');
    await img.waitFor();
    await page.keyboard.press('Escape');
    await button('Take photo').waitFor();
    await button('Change lighting').tap();
    await canvas.waitFor();
    await button('Crown').tap();
    await shot('06-crown');
    assert.equal(await page.locator('[data-park-renderer]').count(), 1);
    for (const [label, width, height] of [
      ['mini', 320, 568],
      ['small', 568, 320],
      ['landscape', 844, 390],
      ['laptop', 1200, 760],
    ]) {
      await page.setViewportSize({ width, height });
      await shot('07-' + label);
    }
    await button('Reset framing').click();
    await shot('08-wide');
    await page.goBack();
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () => document.activeElement?.getAttribute('aria-label') === 'Park camera',
      null,
      { timeout: 3000 },
    );
    await shot('09-menu');
    await page.locator('[data-park-more-button]').tap();
    await page.getByRole('dialog', { name: 'More' }).waitFor();
    await page.goBack();
    await page.getByRole('dialog', { name: 'More' }).waitFor({ state: 'hidden' });
    await visit();
    assert.equal(await page.locator('[data-sky]').first().getAttribute('data-sky'), '1');
    await button('Park camera').click();
    await button('Close camera').click();
    await dialog.waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    console.log('One live park, keyboard and touch framing, JPEG download, Back, lighting and focus passed.');
  } catch (e) {
    console.error(errors);
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
