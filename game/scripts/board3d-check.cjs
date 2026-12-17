// 3D board screenshots: a bot match at each camera angle and screen size,
// for PR review. Contrast is checked by board3d-contrast-check.cjs.
//
// Usage: start the game (pnpm dev), then from the repo root:
//   node game/scripts/board3d-check.cjs              # shots in ./board3d-shots
//   OUT=some/dir node game/scripts/board3d-check.cjs
// Set BASE_URL to test another address (default http://localhost:5173/).
// Fails on a page error or if the 3D board never shows.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const OUT = process.env.OUT || 'board3d-shots';
const SIZES = [
  // Phones at their usual pixel density.
  { name: '360x740', width: 360, height: 740, touch: true, scale: 2 },
  { name: '390x844', width: 390, height: 844, touch: true, scale: 3 },
  { name: 'desktop', width: 1280, height: 860, touch: false, scale: 1 },
];


(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  let failures = 0;
  for (const size of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: size.touch, deviceScaleFactor: size.scale });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('pg2-tutorial', 'done');
        const k = 'pg2-settings';
        localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), board3d: true, coachNudges: false }));
      } catch {}
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => { failures++; console.log(`FAIL\t${size.name}\tpage error: ${e.message}`); });
    await p.goto(new URL('opponents', BASE).href);
    await p.getByText('Standard chess', { exact: false }).first().click();
    await p.getByRole('button', { name: /^Chick/ }).click();
    await p.locator('[data-board-renderer="three"]').waitFor();
    await p.waitForTimeout(2500);
    // The last preset is clamped to keep back ranks tappable on narrow displays.
    const tilts = (await p.getByRole('button').allInnerTexts()).map(t => t.trim()).filter(t => /^\d+°$/.test(t));
    if (tilts.length !== 2 || !tilts.includes('35°')) throw new Error('Missing tilt presets');
    for (const angle of ['Flat', ...tilts]) {
      await p.getByRole('button', { name: angle, exact: true }).click();
      await p.waitForTimeout(900);
      const file = path.join(OUT, `${size.name}-${angle.replace('°', '')}.png`);
      await p.screenshot({ path: file });
      console.log(`ok  \t${size.name}\t${angle}\t${file}`);
    }
    await ctx.close();
  }
  await browser.close();
  if (failures) {
    console.log(`${failures} problem(s).`);
    process.exit(1);
  }
})();
