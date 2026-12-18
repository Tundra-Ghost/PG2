// Signed-out, touch-only checks for the Park Duels HUD. Works with a built
// /beta/play/ or pnpm dev. Pass SHOTS=... to keep the screen-size matrix.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const base = process.env.BASE_URL || 'http://127.0.0.1:5173/';
const out = process.env.SHOTS;
if (out) mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const errors = [];
  p.setDefaultTimeout(45000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    localStorage.setItem('pg2-tutorial', 'skipped');
    localStorage.setItem('pg2-settings', JSON.stringify({ board3d: true, coachNudges: false }));
  });
  const shot = async (name) => {
    if (out) await p.screenshot({ path: path.join(out, name + '.jpg'), quality: 94 });
  };
  const tap = async (name) => {
    const box = await p.locator('[data-square="' + name + '"]').boundingBox();
    assert(box);
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const table = p.getByRole('tab', { name: 'Table & captures' });
  const toggle = p.getByRole('switch', { name: '3D board' });
  const renderer = (type) =>
    p
      .locator('[data-board-renderer="' + type + '"] canvas')
      .first()
      .waitFor();
  try {
    await p.goto(new URL('opponents/', base).href);
    await p.getByText('Blitz', { exact: true }).first().tap();
    await p.getByText('Standard chess', { exact: false }).first().tap();
    await p.getByRole('button', { name: /^Chick/ }).tap();
    await renderer('three');
    await p.waitForTimeout(1800);
    await tap('e2');
    await p.locator('[data-square="e4"][data-legal]').waitFor();
    await tap('e4');
    await p.locator('[data-square="e4"][data-piece="white-pawn"]').waitFor();
    await p.getByRole('timer', { name: /White clock: .*running/ }).waitFor();
    await shot('first-reply');
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [640, 320],
      [812, 375],
      [844, 390],
      [820, 1180],
      [980, 600],
      [1440, 900],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(1100);
      // A steep camera must not disappear from the switcher after the
      // player flattens the board. Check projected targets after each fit.
      if (width === 844) {
        const bar = p.getByRole('group', { name: '3D board view' });
        for (const label of ['55°', 'Flat', '55°', '35°']) {
          const button = bar.getByRole('button', { name: label, exact: true });
          await button.tap({ timeout: 12000 });
          await p.waitForFunction((text) => {
            const pressed = document.querySelector('[aria-label="3D board view"] [aria-pressed="true"]');
            return pressed?.textContent === text &&
              [...document.querySelectorAll('[data-square]')].filter((el) =>
                el.getBoundingClientRect().height >= 24).length === 64;
          }, label, { timeout: 12000 });
          await p.waitForTimeout(350);
        }
      }
      const result = await p.evaluate(() => {
        const hud = document.querySelector('[data-drawer]');
        const tab = document.querySelector('[data-match-drawer]');
        const limit = tab.offsetHeight ? tab.getBoundingClientRect().top : innerHeight;
        const clocks = [...hud.querySelectorAll('[role=timer]')];
        const controls = [...hud.querySelectorAll('button')].filter(
          (el) => el.innerText?.trim() === 'New game',
        );
        const issues = [];
        for (const el of [...clocks, ...controls]) {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (
            !hit ||
            (!el.contains(hit) && !hit.contains(el)) ||
            r.left < 0 ||
            r.right > innerWidth ||
            r.top < 0 ||
            r.bottom > limit + 1
          ) {
            issues.push([el.innerText, Math.round(r.top), Math.round(r.bottom), limit, hit?.tagName]);
          }
        }
        for (const timer of clocks) {
          const banner = timer.closest('[aria-label$=" banner"]');
          const name = banner.querySelector('[data-player-name]').getBoundingClientRect();
          const card = banner.getBoundingClientRect();
          const r = timer.getBoundingClientRect();
          if (r.bottom > card.bottom + 1 || r.right > card.right + 1 ||
              r.left < card.left - 1 || r.top < card.top - 1) issues.push('timer overflows banner');
          const x = Math.min(name.right, r.right) - Math.max(name.left, r.left);
          const y = Math.min(name.bottom, r.bottom) - Math.max(name.top, r.top);
          if (x > .5 && y > .5) issues.push('timer overlaps player name');
        }
        const board = hud.querySelector('[data-board3d]').getBoundingClientRect();
        const squares = [...hud.querySelectorAll('[data-square]')]
          .map((square) => square.getBoundingClientRect()).filter((r) => r.width);
        if (squares.length !== 64 || squares.some((r) => r.height < 24 || r.width < 24))
          issues.push(['square size', squares.length, Math.min(...squares.map((r) => r.height))]);
        if (board.top < 0 || board.bottom > limit || board.left < 0 || board.right > innerWidth)
          issues.push('board');
        return { clocks: clocks.length, controls: controls.length, issues };
      });
      console.log(width, height, JSON.stringify(result));
      await shot('table-' + width);
      assert.deepEqual(result, { clocks: 2, controls: 1, issues: [] });
    }
    await table.tap();
    await p.getByRole('heading', { name: 'Captured pieces' }).waitFor();
    await shot('controls');
    assert.equal(await toggle.getAttribute('aria-checked'), 'true');
    await toggle.tap();
    await renderer('phaser');
    await table.tap();
    await shot('phaser');
    await table.tap();
    await toggle.tap();
    await renderer('three');
    await table.tap();
    assert.equal(await p.locator('[data-square="e4"]').getAttribute('data-piece'), 'white-pawn');
    await p.getByRole('button', { name: 'Read the full move log' }).tap();
    assert.equal(await p.getByRole('tab', { name: /Moves and chat/ }).getAttribute('aria-expanded'), 'true');
    await shot('history');
    // Rotate without first closing history. Both rails should reclaim their
    // height and leave enough room for the match controls.
    await p.setViewportSize({ width: 640, height: 320 });
    await p.waitForFunction(() => {
      const hud = document.querySelector('[data-drawer]');
      return hud && getComputedStyle(hud).paddingBottom === '0px';
    });
    const newGame = p.getByRole('button', { name: 'New game', exact: true }).first();
    await newGame.tap({ trial: true, timeout: 5000 });
    await shot('history-rotated');
    const chat = p.getByRole('button', { name: 'Write a message' });
    const field = p.getByRole('textbox', { name: 'Match chat' });
    await chat.tap();
    await field.fill('The clock is running');
    await field.press('Escape');
    await chat.tap();
    assert.equal(await field.inputValue(), 'The clock is running');
    await field.press('Enter');
    const ledger = p.getByRole('region', { name: 'Match history' });
    await ledger.getByText('The clock is running', { exact: true }).waitFor();
    assert.equal(await p.locator('[data-dialogue-stage]').filter({ hasText: 'The clock is running' }).count(), 0);
    // The 3D canvas owns pointer input. Tap the projected cell center and
    // check the actual board response after typing and rotating.
    await tap('g1');
    await p.locator('[data-square="f3"][data-legal]').waitFor({ timeout: 5000 });
    assert.deepEqual(errors, []);
    console.log('Two clocks and controls reachable, 3D and flat switch keeps the same match.');
  } catch (e) {
    console.error(errors);
    await shot('table-blocked');
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
