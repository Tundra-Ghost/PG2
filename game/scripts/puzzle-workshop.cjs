// Runs entirely in a disposable guest profile. BASE_URL points at a local
// dev server or preview. SHOTS is optional. PUZZLE_WEBGL=1 runs the 3D pass.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const webgl = process.env.PUZZLE_WEBGL === '1';
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const base = process.env.BASE_URL || 'http://127.0.0.1:5173/';
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: webgl ? ['--enable-unsafe-swiftshader'] : ['--disable-webgl'],
  });
  const p = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(50000);
  const errors = [];
  p.on('pageerror', error => errors.push(error.stack || error.message));
  await p.addInitScript(board3d => {
    for (const prefix of ['', 'winter-preview/']) {
      localStorage.setItem(prefix + 'pg2-tutorial', 'done');
      localStorage.setItem(
        prefix + 'pg2-settings',
        JSON.stringify({ board3d, bgmEnabled: false, sfxEnabled: false, coachNudges: false }),
      );
    }
  }, webgl);
  const action = (name, index = 0) => p.getByRole('button', { name, exact: true }).nth(index);
  const hit = (name, index) => action(name, index).tap();
  const key = code => p.keyboard.press(code);
  const shot = async name => {
    if (shots) await p.screenshot({ path: path.join(shots, name + '.jpg'), quality: 94 });
  };
  const resize = async (width, height) => {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await p.waitForTimeout(webgl ? 900 : 140);
  };
  const board = p.locator('[data-board-grid]:not([data-board-waiting])');
  const work = p.getByRole('region', { name: 'Puzzle board' }).getByRole('group');
  const inspect = async (grid, name) => {
    const rect = await grid.boundingBox();
    const { width, height } = p.viewportSize();
    assert(rect, name);
    assert(
      rect.x >= -1 && rect.x + rect.width <= width + 1 && rect.y >= -1 && rect.y + rect.height <= height + 1,
      name + ' board ' + JSON.stringify(rect) + ' outside ' + width + ' × ' + height,
    );
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      name + ' page too wide',
    );
    await shot(name);
  };
  const matrix = async (grid, name) => {
    for (const size of webgl
      ? [
          [390, 844],
          [844, 390],
        ]
      : [
          [320, 568],
          [390, 844],
          [568, 320],
          [600, 360],
          [667, 375],
          [844, 390],
          [820, 1180],
          [1024, 768],
          [1366, 768],
        ]) {
      await resize(...size);
      await inspect(grid, name + '-' + size[0]);
    }
    await resize(390, 844);
  };
  const ready = () =>
    board
      .locator('[data-board-renderer="' + (webgl ? 'three' : 'phaser') + '"] canvas')
      .first()
      .waitFor();
  const square = sq => board.locator('[data-square="' + sq + '"]');
  const move = async (from, to) => {
    for (const sq of [from, to]) {
      const r = await square(sq).boundingBox();
      assert(r);
      await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
      if (sq === from)
        await board.locator('[data-square="' + to + '"][data-legal]').waitFor({ state: 'attached' });
    }
  };
  const focus = async el => assert(await el.evaluate(node => document.activeElement === node));
  try {
    await p.goto(new URL('puzzles/', base).href);
    await action('Play').waitFor();
    // Start from below the fold, then return to the same card.
    await hit('Play', 3);
    await ready();
    await p.waitForTimeout(webgl ? 1200 : 350);
    console.log('Cropped board');
    await matrix(board, webgl ? 'three' : 'small');
    await move('g2', 'g7');
    await action('Play again').waitFor();
    // A compatibility click after the WebGL pointerup used to hit a
    // newly rendered result action. Only a fresh tap should restart.
    await p.waitForTimeout(500);
    await shot(webgl ? 'three-solved' : 'small-solved');
    await hit('Play again');
    await action('Hint').waitFor();
    await hit('Puzzles');
    await action('Play', 3).waitFor();
    await focus(action('Play', 3));
    if (!webgl) {
      await hit('Play');
      await ready();
      await hit('Hint');
      await hit('Show first move');
      await p.getByText('Move the rook from a1 to a8.').waitFor();
      await hit('Hide hint');
      await move('a1', 'a2');
      await hit('Try again');
      // Move focus into the board immediately after React commits, before
      // the next paint. A stale reset callback used to take it right back.
      const kept = await action('Restart').evaluate(
        button => new Promise(resolve => {
          requestAnimationFrame(() => {
            button.click();
            queueMicrotask(() => {
              const goal = document.activeElement;
              const first = document.querySelector('[data-board-grid] [data-square="a1"]');
              first?.focus();
              requestAnimationFrame(() => resolve(
                goal?.matches('section[aria-live="polite"]') && first === document.activeElement,
              ));
            });
          });
        }),
      );
      assert(kept, 'Retry must not steal an immediate keyboard selection');
      await square('a1').focus();
      await key('Enter');
      await key('PageUp');
      await focus(square('a8'));
      await key('Enter');
      await action('Play again').waitFor();
      await shot('lesson');
      console.log('Keyboard solve, advance to fork');
      await hit('Next puzzle');
      await ready();
      await move('d5', 'e7');
      await hit('Take back');
      await p.waitForTimeout(1100);
      await board.locator('[data-square=d5][data-piece="white-knight"]').waitFor();
      await move('d5', 'e7');
      await p.getByText(/Black moved the king/).waitFor();
      await hit('Take back');
      await move('d5', 'e7');
      await p.getByText(/Black moved the king/).waitFor();
      await move('e7', 'c8');
      await hit('Next puzzle');
      await ready();
      console.log('Survival board');
      await matrix(board, 'lava');
      await move('a2', 'a1');
      await p.getByText(/rook on a1 burns/i).waitFor();
      await shot('lava-burn');
      await hit('Take back');
      await board.locator('[data-square=a2][data-piece="white-rook"]').waitFor();
      await hit('Puzzles');
      await hit('New puzzle');
      await work.waitFor();
      console.log('Creator');
      await matrix(work, 'editor');
      await hit('Shape');
      await hit('6×6');
      await hit('Pieces');
      await hit('Start position');
      await work.getByRole('button', { name: 'a1 white rook' }).waitFor();
      assert.equal(await work.getByRole('button', { name: /closed/ }).count(), 0);
      await hit('Undo');
      assert.equal(await work.getByRole('button', { name: /closed/ }).count(), 28);
      await hit('Redo');
      await hit('Undo');
      await hit('Undo');
      await action('White rook').focus();
      await key('Enter');
      await focus(work.getByRole('button', { name: 'a8' }));
      await key('PageDown');
      await key('Enter');
      await focus(work.getByRole('button', { name: 'a1 white rook' }));
      await key('Control+z');
      await focus(work.getByRole('button', { name: 'a1' }));
      await key('Control+Shift+z');
      await focus(work.getByRole('button', { name: 'a1 white rook' }));
      await key('Escape');
      await focus(action('White rook'));
      await hit('Goal');
      await p.getByRole('combobox', { name: 'Goal' }).tap();
      await p.getByRole('option', { name: 'Capture a piece' }).tap();
      await work.getByRole('button', { name: 'b3' }).tap();
      await p.getByText(/Capture target set to b3/).waitFor();
      await hit('Details');
      await p.getByLabel('Title', { exact: true }).fill('A study on b3');
      await hit('Test');
      await ready();
      await resize(320, 568);
      await inspect(board, 'test-mobile');
      await hit('Back to editor');
      await work.waitFor();
      await focus(action('Test'));
      await resize(390, 844);
      await hit('Save');
      await p.getByText('Saved', { exact: true }).waitFor();
      await hit('Back');
      await p.getByText('A study on b3', { exact: true }).waitFor();
      console.log('Saved design returned to library');
    }
    assert.deepEqual(errors, []);
    console.log('Workshop passed. Renderer ' + (webgl ? 'Three' : 'Phaser'));
  } catch (error) {
    console.error((await p.locator('body').innerText()).slice(-820), errors);
    await shot('failure');
    throw error;
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
