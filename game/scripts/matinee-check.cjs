// Visitor path from a clean profile. No issue of campaign letters or puzzle
// state via JS. Repeat with FLAT=1 and/or MOTION=1 against a production build.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs'),
  path = require('node:path');
const base = process.env.BASE_URL || 'http://127.0.0.1:5173/';
const out = process.env.SHOTS;
const flat = process.env.FLAT === '1';
if (out) fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: [flat ? '--disable-webgl' : '--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 393, height: 851 },
    reducedMotion: process.env.MOTION === '1' ? 'no-preference' : 'reduce',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(45000);
  const shot = async (name) => {
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 94 });
  };
  const cinema = p.getByRole('dialog', { name: 'The lantern cinema' });
  const door = p.getByRole('button', { name: 'Inspect the projector' });
  const button = (name) => cinema.getByRole('button', { name, exact: true });
  const tap = (name) => button(name).tap();
  const prefix = base.includes('/beta/play/') ? 'winter-preview/' : '';
  const read = () => p.evaluate((prefix) => localStorage.getItem(prefix + 'pigeon-chess:roost:1'), prefix);
  const fit = async (name, width, height) => {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(240);
    const spill = await cinema.evaluate((el) => [
      el.scrollWidth - el.clientWidth,
      el.scrollHeight - el.clientHeight,
    ]);
    assert(Math.max(...spill) < 2, name + ' overflowed at ' + width + ' by ' + spill.join(','));
    await shot(name);
  };
  await p.addInitScript((prefix) => localStorage.setItem(prefix + 'pg2-tutorial', 'done'), prefix);
  try {
    await p.goto(base);
    if (!flat) await p.locator('[data-park-ready]').waitFor();
    const before = await read();
    await door.tap();
    await button('Wind the projector').waitFor();
    if (!flat) {
      const machine = cinema.locator('button[data-ready] canvas');
      await machine.waitFor();
      await machine.evaluate((c) => {
        window.restoreProjector = c.getContext('webgl2').getExtension('WEBGL_lose_context');
        window.restoreProjector.loseContext();
      });
      await machine.waitFor({ state: 'hidden' });
      await shot('paper');
      await tap('Wind the projector');
      await p.evaluate(() => window.restoreProjector.restoreContext());
      await machine.waitFor();
      await machine.locator('xpath=../..').press('ArrowRight');
    } else await tap('Wind the projector');
    await button('Fit the slide').waitFor();
    await fit('wide', 844, 390);
    await fit('pocket', 320, 568);
    await tap('Fit the slide');
    await tap('Goal');
    assert(await button('Scene clockwise').isDisabled());
    await tap('Return');
    await tap('Scene clockwise');
    await tap('Undo');
    await tap('Hint');
    await fit('help', 640, 320);
    for (let i = 0; i < 3; i++) await cinema.locator('button[data-hint]').tap();
    await tap('Play film');
    await fit('screen', 393, 851);
    await tap('Continue');
    await tap('Continue');
    await tap('Read the red thread');
    await shot('post');
    await tap('Back to the reels');
    await button('Watch again').waitFor();
    await p.goBack();
    await cinema.waitFor({ state: 'hidden' });
    assert(await door.evaluate((el) => el === document.activeElement));
    assert.equal(await read(), before);
    await p.reload();
    if (!flat) await p.locator('[data-park-ready]').waitFor();
    await door.tap();
    await tap('Wind the projector');
    await tap('Watch again');
    await button('Continue').waitFor();
    await p.keyboard.press('Escape');
    await cinema.waitFor({ state: 'hidden' });
    assert.equal(await read(), before);
    await p.goto(new URL('story/', base).href);
    await p.getByRole('button', { name: 'Journal', exact: true }).first().tap();
    const journal = p.getByRole('dialog', { name: 'Campaign journal' });
    await journal.locator('summary').filter({ hasText: 'Winter lights' }).tap();
    const entering = await read();
    await journal.getByRole('button', { name: 'Inspect the projector' }).tap();
    await button('Wind the projector').waitFor();
    await tap('Leave the cinema');
    await cinema.waitFor({ state: 'hidden' });
    assert(await journal.isVisible());
    assert.equal(await read(), entering);
    assert.deepEqual(errors, []);
    console.log('Projector, restored reel, Back, keyboard and journal passed.');
  } catch (e) {
    console.log(errors);
    await shot('blocked');
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
