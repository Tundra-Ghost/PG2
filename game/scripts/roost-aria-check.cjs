// Run against the local playtest build in a fresh browser. Enter through
// the journal so this catches broken unlocks, hit boxes and focus changes.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173/';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local server required');
(async () => {
  const gl = !!process.env.ARIA_WEBGL;
  const browser = await chromium.launch({ args: [gl ? '--enable-unsafe-swiftshader' : '--disable-webgl'] });
  try {
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 320, height: 568 },
      reducedMotion: gl ? 'no-preference' : 'reduce',
    });
    p.setDefaultTimeout(35000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const tap = (name, scope = p) =>
      scope
        .getByRole('button', { name, exact: typeof name === 'string' })
        .first()
        .tap();
    const read = (name) => p.evaluate((key) => localStorage.getItem(key), name);
    const campaign = 'pigeon-chess:roost:1',
      reward = 'pigeon-chess:found:1:aria';
    const journal = async () => {
      await p.locator('[data-phase="hub"]').waitFor();
      await tap('Journal');
      await tap('Practice');
    };
    await p.goto(base + 'story/');
    await journal();
    const original = await read(campaign);
    const door = p.getByRole('button', { name: /The Glass Aria/ });
    assert.equal(await door.count(), 0);
    await tap(/Nine hearts/);
    const lesson = p.getByRole('dialog', { name: /^Practice ·/ });
    const cell = async (n) => {
      await lesson.locator('[data-arena-renderer]').waitFor();
      await lesson.locator('[data-square="' + n + '"]').tap();
    };
    await cell(7);
    await lesson.getByText(/rook dealt 7/).waitFor();
    await cell(7);
    await tap('Next lesson', lesson);
    await cell(7);
    await lesson.getByText(/queen has 3 HP/).waitFor();
    await cell(5);
    await tap('Next lesson', lesson);
    await cell(17);
    await lesson.getByText('Lesson complete').waitFor();
    await tap('Lessons', lesson);
    await door.waitFor();
    assert.ok(
      await door.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
      'invitation in view',
    );
    await door.tap();
    const gallery = p.getByRole('dialog', { name: 'The Glass Aria', exact: true });
    const checkFit = async () => {
      assert.ok(
        await gallery.evaluate(
          (el) => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
        ),
        'phone controls fit',
      );
    };
    await gallery.waitFor();
    await p.evaluate(() => document.fonts.ready);
    await checkFit();
    await tap(/^Begin /, gallery);
    for (let i = 0; i < 6; i++) {
      const board = gallery.locator('[data-arena-renderer]');
      await board.waitFor();
      const next = i === 5 ? 'Return to the window' : 'Next puzzle';
      for (let j = 0; j < 3; j++) {
        await tap('Hint', gallery);
        await tap('Show move', gallery);
        await checkFit();
        if (!i) {
          await tap('Cancel', gallery);
          await tap('Hint', gallery);
          await tap('Show move', gallery);
        }
        await tap(/^Play [a-f][1-6]/, gallery);
        await gallery.getByRole('button', { name: new RegExp('^(Hint|' + next + ')$') }).waitFor();
        if (await gallery.getByRole('button', { name: next }).count()) break;
      }
      await tap(next, gallery);
    }
    await tap('Play the aria', gallery);
    await p.keyboard.press('Escape');
    await gallery.getByRole('button', { name: 'Play the aria' }).waitFor();
    assert.equal(await read(reward), null);
    await tap('Play the aria', gallery);
    await gallery.getByRole('button', { name: 'Play again' }).waitFor();
    assert.equal(await read(reward), '1');
    await tap('Close the gallery', gallery);
    assert.equal(await read(campaign), original);
    await p.reload();
    await journal();
    await door.tap();
    await gallery.getByRole('button', { name: 'Play the aria' }).waitFor();
    assert.deepEqual(errors, []);
    console.log('Practice, six studies, interrupted performance, keepsake and restore passed');
  } finally {
    await browser.close();
  }
})();
