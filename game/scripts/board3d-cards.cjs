// 3D board (beta) card sweep: for each card, a bot match with that card drafted,
// a few opening moves made by tapping the 3D board, then screenshots at 35° and
// the steepest tilt available on the device. Reports page errors, pieces shown and fogged squares per card.
//
// Usage: start the game (pnpm dev), then from the repo root:
//   node game/scripts/board3d-cards.cjs                       # the default cards
//   node game/scripts/board3d-cards.cjs "Shell Game" "MINE!"  # these cards only
//   OUT=some/dir node game/scripts/board3d-cards.cjs          # shots there (default ./board3d-cards)
// Set BASE_URL to test another address (default http://localhost:5173/).
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const OUT = process.env.OUT || 'board3d-cards';
const DEFAULT_CARDS = [
  'The Floor Is Lava', 'Vent Tiles', 'The Birds', 'Thinking With Portals', 'Minesweeper', 'MINE!',
  'Monument To Gerald', 'Tide Goes In, Tide Goes Out', 'Dirt Hut', "It's Dark And I'm Scared",
  "What's In The Cloud, Bro", 'Shell Game',
];
const CARDS = process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_CARDS;
// Tried in order; one that is not legal right then just does nothing.
const MOVES = [['e2', 'e4'], ['d2', 'd4'], ['g1', 'f3'], ['b1', 'c3'], ['f1', 'c4'], ['c1', 'f4']];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  let failures = 0;
  for (const card of CARDS) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DPR || 2), hasTouch: true });
    ctx.setDefaultTimeout(45000);
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('pg2-tutorial', 'done');
        const k = 'pg2-settings';
        localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), board3d: true, coachNudges: false }));
      } catch {}
    });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const slug = card.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
    try {
      await p.goto(new URL('opponents', BASE).href);
      await p.getByText('Modifier draft', { exact: false }).first().click();
      await p.getByRole('button', { name: /^Chick/ }).click();
      await p.getByRole('button', { name: /start match/i }).waitFor();
      // Each card is its own button, followed by its favorite star and its "+ Draft" button.
      const buttons = p.locator('button:visible');
      const texts = await buttons.allInnerTexts();
      const at = texts.findIndex(t => t.split('\n')[0].trim() === card);
      if (at < 0) throw new Error('card not found in the draft list');
      await buttons.nth(at + 2).click();
      await p.getByRole('button', { name: /start match/i }).tap();
      await p.locator('[data-board-renderer="three"]').waitFor();
      await p.waitForTimeout(2500);
      // Use public square hit targets. The debug-only projection API is
      // deliberately absent on production builds.
      const hand = p.locator('[data-modifier-hand]');
      const cardButton = hand.getByRole('button').filter({ hasText: card }).first();
      await cardButton.tap();
      await p.getByRole('button', { name: 'Collapse modifier' }).waitFor();
      await p.getByRole('tab', { name: /^Modifiers/ }).tap();
      for (const move of MOVES.slice(0, Number(process.env.TRIES || MOVES.length))) {
        for (const square of move) {
          const box = await p.locator(`[data-square="${square}"]`).first().boundingBox();
          if (!box) throw new Error('missing square ' + square);
          await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
          await p.waitForTimeout(320);
        }
        await p.waitForTimeout(2200);
      }
      const angles = p.getByRole('group', { name: '3D board view' }).getByRole('button', { name: /^\d+°$/ });
      for (const angle of [...new Set(['35°', (await angles.last().innerText()).trim()])]) {
        await p.getByRole('button', { name: angle, exact: true }).tap();
        await p.waitForTimeout(900);
        await p.screenshot({ path: path.join(OUT, `${slug}-${angle.replace('°', '')}.png`) });
      }
      const pieces = await p.locator('[data-piece]').count();
      const dark = await p.evaluate(() => [...document.querySelectorAll('[data-square]')].filter(e => /Dark: you cannot see/.test(e.getAttribute('aria-label') || '')).length);
      if (errors.length) failures++;
      console.log(`${errors.length ? 'FAIL' : 'ok  '}\t${card}\t${pieces} pieces shown, ${dark} fogged squares${errors.length ? `\tpage error: ${errors[0]}` : ''}`);
    } catch (e) {
      failures++;
      await p.screenshot({path: path.join(OUT, slug + '-failure.png')}).catch(() => {});
      console.log(`FAIL\t${card}\t${e.message.split('\n')[0]}`);
    }
    await ctx.close();
  }
  await browser.close();
  if (failures) {
    console.log(`${failures} problem(s).`);
    process.exit(1);
  }
})();
