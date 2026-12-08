// 3D board (beta) check: screenshots at each camera angle and screen size, and a
// screenshot-based contrast check of what the 3D view draws (the file and rank
// labels beside the board) and of the tilt buttons and hint under it.
//
// Usage: start the game (pnpm dev), then from the repo root:
//   node game/scripts/board3d-check.cjs              # shots in ./board3d-shots
//   OUT=some/dir node game/scripts/board3d-check.cjs
// Set BASE_URL to test another address (default http://localhost:5173/).
//
// Each label is measured from the screenshot's own pixels: the contrast between
// its brightest and darkest pixels (98th and 2nd percentile luminance), which is
// the label's ink against what is behind it. Below 4.5:1 fails.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const OUT = process.env.OUT || 'board3d-shots';
const MIN = 4.5;
const SIZES = [
  // Phones at their usual pixel density, so small text is measured as people see it.
  { name: '360x740', width: 360, height: 740, touch: true, scale: 2 },
  { name: '390x844', width: 390, height: 844, touch: true, scale: 3 },
  { name: 'desktop', width: 1280, height: 860, touch: false, scale: 1 },
];
const ANGLES = ['Flat', '35°', '55°'];

// In the page: luminance contrast inside each box of a PNG screenshot.
const MEASURE = async ({ png, boxes, scale }) => {
  const img = new Image();
  img.src = `data:image/png;base64,${png}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  return boxes.map(b => {
    const x = Math.max(0, Math.floor(b.x * scale));
    const y = Math.max(0, Math.floor(b.y * scale));
    const w = Math.max(1, Math.ceil(b.w * scale));
    const h = Math.max(1, Math.ceil(b.h * scale));
    const d = ctx.getImageData(x, y, w, h).data;
    const lum = [];
    for (let i = 0; i < d.length; i += 4) lum.push(0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]));
    lum.sort((a, b) => a - b);
    const lo = lum[Math.floor(lum.length * 0.02)];
    const hi = lum[Math.floor(lum.length * 0.98)];
    return (hi + 0.05) / (lo + 0.05);
  });
};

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
    for (const angle of ANGLES) {
      await p.getByRole('button', { name: angle, exact: true }).click();
      await p.waitForTimeout(900);
      const file = path.join(OUT, `${size.name}-${angle.replace('°', '')}.png`);
      const png = await p.screenshot({ path: file });
      // The labels the 3D view draws, plus the tilt buttons and the hint under the board.
      const boxes = await p.evaluate(() => [
        ...window.__board3d.labels(),
        ...[...document.querySelectorAll('[aria-label="3D board view"] > *')].map(el => {
          const r = el.getBoundingClientRect();
          return { x: r.x + 2, y: r.y + 2, w: r.width - 4, h: r.height - 4 };
        }),
      ]);
      const ratios = await p.evaluate(MEASURE, { png: png.toString('base64'), boxes, scale: size.scale });
      const worst = Math.min(...ratios);
      if (process.env.DEBUG) console.log(ratios.map((r, i) => `${i}:${r.toFixed(1)}`).join(" "));
      const ok = worst >= MIN;
      if (!ok) failures++;
      console.log(`${ok ? 'ok  ' : 'FAIL'}\t${size.name}\t${angle}\t${ratios.length} labels and controls, lowest ${worst.toFixed(2)}:1\t${file}`);
    }
    await ctx.close();
  }
  await browser.close();
  if (failures) {
    console.log(`${failures} problem(s).`);
    process.exit(1);
  }
})();
