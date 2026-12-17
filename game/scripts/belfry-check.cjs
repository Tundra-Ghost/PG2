// Browser playthrough with a fresh guest. Supply only three earned objects.
// Every impression, reel, dialogue transition and award uses game controls.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const host = process.env.BASE_URL ?? 'http://127.0.0.1:5173/';
const flat = !!process.env.FLAT;
const out = process.env.SHOTS;
const key = 'pigeon-chess:belfry:1',
  prefix = 'pigeon-chess:found:1:';
(async () => {
  const browser = await chromium.launch({ args: [flat ? '--disable-webgl' : '--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 393, height: 810 },
    serviceWorkers: 'block',
    reducedMotion: flat ? 'reduce' : 'no-preference',
  });
  p.setDefaultTimeout(38000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const b = (name) => p.getByRole('button', { name, exact: typeof name === 'string' });
  const tap = async (name) => b(name).tap();
  const read = async (name = key) => p.evaluate((name) => localStorage.getItem(name), name);
  const state = async () => JSON.parse(await read());
  const game = p.locator('[data-belfry]');
  const to = (at) => p.locator('[data-note="' + (at.charCodeAt(0) - 97 + (6 - Number(at[1])) * 6) + '"]');
  const names = async (...cells) => {
    for (const at of cells) await to(at).tap();
  };
  const size = async (width, height) => {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(140);
  };
  const snap = async (name) => {
    if (!out) return;
    fs.mkdirSync(out, { recursive: true });
    await p.waitForTimeout(420);
    await p.screenshot({ path: out + '/' + (flat ? 'flat-' : 'live-') + name + '.jpg', quality: 88 });
  };
  async function phase(page) {
    await p.locator('[data-belfry="' + page + '"]').waitFor();
    assert.equal((await state()).page, page);
  }
  async function shot(track) {
    await p.locator('[data-track="' + track + '"]').waitFor();
    await p.locator('[data-box="' + (flat ? 'wood' : 'three') + '"]').waitFor();
    console.log('Voice', track);
  }
  async function visit() {
    await tap('More');
    await tap('Lost & Found');
    await tap(/The thirteenth bell/);
    await tap('Climb the stairs');
  }
  try {
    await p.goto(host, { timeout: 90000 });
    await b('More').waitFor();
    const campaign = await read('pigeon-chess:roost:1');
    await p.evaluate((k) => {
      for (const id of ['nightline', 'window', 'cabinet']) localStorage.setItem(k + id, '1');
    }, prefix);
    await p.reload();
    await tap('More');
    await tap('Lost & Found');
    await b('Five paper birds').waitFor();
    await snap('relics');
    for (const id of ['Five paper birds', 'Viktor’s window', 'Clockwork feather']) {
      await tap(id);
      await tap('Turn over');
      await tap('Trace mark');
    }
    await tap('Hour 1');
    await tap('Hint');
    await p.getByText('12 + 5 lands on 5.').waitFor();
    await snap('dial');
    await tap('Hour 5');
    await tap('Hour 1');
    await p.goBack();
    await b('More').waitFor();
    await p.reload();
    await tap('More');
    await tap('Lost & Found');
    await tap(/The drawer clock/);
    await tap('Hour 7');
    await tap('Climb the stairs');
    await tap('Skip scene');
    await shot(0);
    await tap('How to play');
    await tap('Back to the music');
    await names('a4', 'b4');
    await tap('Hint');
    await tap('Undo 1');
    await names('d4', 'd6', 'f6');
    await tap('Listen');
    await tap('Stop');
    await tap('Finish');
    await tap('Skip scene');
    await shot(1);
    await names('f4', 'a4', 'e4', 'e1');
    await tap('Next voice');
    await shot(2);
    await size(844, 390);
    await snap('opening');
    await names('d4');
    assert.equal((await state()).path.length, 0, 'Gate should still be shut');
    await names('b6');
    await snap('latch');
    const interrupted = await read();
    await p.goBack();
    await b('Close Lost & Found').waitFor();
    await tap('Close Lost & Found');
    await size(320, 568);
    await p.reload();
    await visit();
    await shot(2);
    assert.equal(await read(), interrupted);
    await snap('resume');
    await names('d4', 'b2', 'c1');
    await tap('Finish');
    await tap('Skip scene');
    await shot(3);
    await names('a5', 'a2', 'a1', 'd1');
    await tap('Next voice');
    await shot(4);
    await size(1440, 900);
    await names('e3', 'd4', 'c3', 'e5');
    await tap('Next voice');
    await shot(5);
    await snap('trio');
    await size(393, 810);
    await names('d6', 'b5');
    await snap('knight');
    if (!flat) {
      const before = await read();
      await p
        .locator('[data-box] canvas')
        .evaluate((c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await p.locator('[data-box=wood]').waitFor();
      assert.equal(await read(), before);
      await snap('lost-context');
    }
    await names('a3', 'b1');
    await tap('Listen');
    await b('Stop').waitFor({ state: 'hidden' });
    await tap('Finish');
    await phase('answer');
    assert.equal(await read(prefix + 'bell'), null);
    await snap('listen');
    await tap('Ring the bell');
    await phase('film');
    assert.equal(await read(prefix + 'bell'), '1');
    await tap('Skip scene');
    await phase('end');
    await snap('earned');
    await tap('Visit at Nightfall');
    await game.waitFor({ state: 'detached' });
    await p.locator('[data-sky="1"]').first().waitFor();
    await p.reload();
    await visit();
    await phase('end');
    assert.equal(await read('pigeon-chess:roost:1'), campaign);
    await tap('Play the story again');
    await phase('film');
    assert.equal((await state()).reels.length, 0);
    assert.equal(await read(prefix + 'bell'), '1');
    assert.deepEqual(errors, []);
    console.log('Passed the clock, 6 voices, wrong move, lock, replay, Back, resume, finale and replay.', {
      flat,
    });
  } catch (e) {
    console.log('State', await state(), errors);
    await snap('failure');
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
