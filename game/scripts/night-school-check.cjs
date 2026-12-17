// From a fresh guest, find every word, play the studies and unlock both songs.
// Runs on a local dev server or a packaged beta. No solved positions are seeded.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL || 'http://localhost:5173/';
const tabs = ['School', 'Basics', 'Tactics', 'Cards', 'More'];
const words = ['FANFARE', 'ARIA', 'CANON', 'ETUDE', 'DRUM'];
const moves = ['d6f7', 'h3a3', 'g7c7', 'h7e4', 'd6d7', 'e8e7'];
const notes = moves.slice(0, 5).map((move) => move.slice(2));

async function check(browser, silent) {
  const page = await browser.newPage({
    viewport: silent ? { width: 844, height: 390 } : { width: 393, height: 851 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: silent ? 'reduce' : 'no-preference',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(45000);
  await page.addInitScript((silent) => {
    window.recitals = 0;
    window.voices = 0;
    window.addEventListener('pigeon:encore', () => window.recitals++);
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function (...args) {
      window.voices++;
      return create.apply(this, args);
    };
    for (const prefix of ['', 'winter-preview/']) {
      localStorage.setItem(
        prefix + 'pg2-settings',
        JSON.stringify({ board3d: false, sfxEnabled: !silent, bgmEnabled: false }),
      );
    }
    // In this variant quota errors should not prevent a one-sitting solve.
    if (silent) {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, value) {
        if (name.includes('pg2-puzzles-done')) throw new DOMException('Full', 'QuotaExceededError');
        return write.call(this, name, value);
      };
    }
  }, silent);

  const go = (name) => page.goto(new URL(name, base).href, { waitUntil: 'domcontentloaded' });
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  const press = (item) => (silent ? item.press('Enter') : item.tap());
  const choose = (name) => press(button(name));
  const expectText = async (text) => page.getByText(text, { exact: true }).first().waitFor();
  const square = async (name) => {
    if (silent)
      await page
        .getByRole('button', { name: new RegExp('^' + name + ',') })
        .first()
        .press('Enter');
    else
      await page
        .locator('[data-square="' + name + '"]')
        .first()
        .tap();
  };
  const straight = async () =>
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await go('coach');
  for (const [i, name] of tabs.entries()) {
    await press(page.getByRole('tab', { name, exact: true }));
    await choose(/Ask Coach/);
    await expectText(words[i]);
    await straight();
    await choose(/Ask Coach/);
  }
  await go('puzzles');
  const enter = async (word) => {
    await page.getByLabel('Puzzle code').fill(word);
    await choose('Add');
  };
  const solve = async (i) => {
    const move = moves[i];
    await press(page.getByText('Coach’s hint', { exact: true }));
    await press(page.getByText('Show the move', { exact: true }));
    await page.getByText('from ' + move.slice(0, 2) + ' to ' + move.slice(2)).waitFor();
    await press(page.getByText('Coach’s hint', { exact: true }));
    await square(move.slice(0, 2));
    await square(move.slice(2));
    await expectText('Solved');
    await straight();
    await choose(i === 5 ? 'Play encore' : 'Open music box');
  };
  for (const [i, word] of words.entries()) {
    await enter(i === 3 ? 'Étude' : ' ' + word.toLowerCase() + ' ');
    await solve(i);
    await expectText(i + 1 + '/5');
    if (!silent && i === 1) {
      await go('puzzles');
      await choose(/Night School/);
      await expectText('2/5');
    }
  }
  const key = (note) =>
    press(
      page.getByRole('group', { name: 'Music box keys' }).getByRole('button', { name: note, exact: true }),
    );
  await key('c7');
  await expectText('A stray note. Begin again at I.');
  for (const note of notes) await key(note);
  await choose('Play finale');
  await solve(5);
  await page.waitForFunction(() => window.recitals === 1);
  assert.equal(await page.locator('svg[data-turning]').count(), silent ? 0 : 1);
  await choose('Stop');
  if (silent) await page.setViewportSize({ width: 320, height: 630 });
  for (const note of [...notes].reverse()) await key(note);
  await page.waitForFunction(() => window.recitals === 2);
  await expectText('The Answering Roof · Duet');
  await straight();
  assert.equal(await page.evaluate(() => window.voices > 0), !silent);
  await choose(/Night School/);
  const before = await page.evaluate(() => window.voices);
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.voices), before, 'A hidden instrument should be silent');
  if (!silent) {
    await go('puzzles');
    await choose(/Night School/);
    await button('Replay finale').waitFor();
  }
  await choose('Play');
  await page.getByRole('heading', { name: 'Back rank blues' }).waitFor();
  await page.close();
  assert.deepEqual(errors, []);
  console.log(
    silent ? 'Keyboard, quiet, still, quota failure' : 'Touch, sound, motion, persistence',
    'passed',
  );
}
(async () => {
  const browser = await chromium.launch({
    args: ['--disable-webgl'],
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    await check(browser, true);
    await check(browser, false);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
