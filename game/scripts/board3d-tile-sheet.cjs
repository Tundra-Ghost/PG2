// Tile sheet for the 3D board (?board3d=1): how every card's square look reads when the board tilts.
// Start the game first (`pnpm dev`), then:
//   node game/scripts/board3d-tile-sheet.cjs <out-dir>     (BASE_URL to test another address)
// At 360x740 it draws each look on an empty board on b7 (back), e5 (middle) and g2 (front), and
// writes tile-sheet.png: one row per look with the flat board's square, then the back-rank square
// at 35° and at 55° (the smallest it ever gets), all enlarged to the same size.
// A review aid, not a pass/fail check: the contrast check (board3d-contrast-check.cjs) does that.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const OUT = process.argv[2] || '.';

/** One look per card state the flat board draws on a square. */
const LOOKS = [
  ['lava', { tileEffects: ['lava'] }], ['lava next', { lavaNext: true }], ['infected', { tileEffects: ['infected'], infectedReach: 2 }],
  ['frozen tile', { tileEffects: ['frozen'] }], ['warning', { tileEffects: ['warning'] }], ['active', { tileEffects: ['active'] }],
  ['frozen zone', { isFrozenZone: true }], ['swamp', { isSwamp: true }], ['shaft', { isShaft: true }], ['closed', { isClosed: true }],
  ['vent open', { ventOpen: true }], ['storm warning', { storm: 'warning' }], ['storm', { storm: 'active' }],
  ['quiet zone', { quietZone: 'white' }], ['no-fly zone', { noFlyZone: 'black' }], ['fog', { isHidden: true }],
  ['blind spot', { blindSpot: true }], ['surveillance', { surveillance: true }], ['smoke', { smoke: 'white' }],
  ['footprint', { footprint: true }], ['lit', { lit: true }], ['forecast', { forecast: { title: 'Storm', rounds: 2 } }],
  ['taxed', { taxed: true }], ['respawn next', { respawnNext: true }], ['flock warning', { flock: 'warning' }],
  ['flock', { flock: 'active' }], ['portal blue', { portal: 'blue' }], ['portal orange', { portal: 'orange' }],
  ['tide warning', { tide: 'warning' }], ['tide', { tide: 'active' }], ['crop warning', { cropCircle: 'warning' }],
  ['crop circle', { cropCircle: 'active' }], ['mine clue', { mineClue: 3 }], ['ice', { ice: true }],
  ['fairy ring', { fairyRing: { active: true, rounds: 2 } }], ['seedling', { seedling: 2 }], ['seed planned', { seedling: 'planned' }],
  ['compost', { compost: true }], ['crayon wall', { houseBarrier: 'crayon' }], ['spoiler', { spoiler: 'white' }],
  ['legal target', { isLegalTarget: true }], ['last move', { isLastMove: true }], ['selected', { isSelected: true }],
  ['crown order', { crownOrder: 'white' }], ['pigeon hop', { pigeonHop: 'white' }],
];
const SPOTS = ['b7', 'e5', 'g2'];
const CROP = 96;

async function startGame(page) {
  await page.goto(`${BASE}?board3d=1`);
  await page.waitForSelector('[aria-label="Park menu"]');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: /^Egg/ }).click();
  const noThanks = page.getByRole('button', { name: 'No thanks' });
  if (await noThanks.first().waitFor({ timeout: 3000 }).then(() => true, () => false)) await noThanks.first().click();
  await page.getByRole('button', { name: /start match/i }).first().click();
  await page.waitForFunction(() => window.__board3d && window.__board3d.flat, null, { timeout: 30000 });
  await page.waitForTimeout(1200);
}

/** Draws one look on the spots and returns crops (PNG data URLs): flat, then the 3D back square. */
function drawLook({ flags, spots, crop }) {
  const hook = window.__board3d;
  const base = hook.flat.views;
  const views = base.map(v => ({ ...v, piece: undefined, isLegalTarget: false, isLastMove: false, isSelected: false, isInCheck: false }));
  for (const sq of spots) {
    const i = views.findIndex(v => v.square === sq);
    if (i >= 0) views[i] = { ...views[i], ...flags };
  }
  hook.flat.setBoard(views, 8);
  hook.refresh();
  return views.findIndex(v => v.square === spots[0]);
}

function cropFlat({ cell, crop }) {
  const src = window.__board3d.flatCanvas;
  const cellPx = src.width / 8;
  const c = document.createElement('canvas');
  c.width = crop;
  c.height = crop;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(src, (cell % 8) * cellPx, Math.floor(cell / 8) * cellPx, cellPx, cellPx, 0, 0, crop, crop);
  return c.toDataURL('image/png');
}

function crop3d({ cell, crop }) {
  const { renderer, scene, camera } = window.__board3d;
  renderer.render(scene, camera);
  const p = window.__board3d.project(cell);
  const canvas = renderer.domElement;
  const r = canvas.getBoundingClientRect();
  const sx = canvas.width / r.width;
  const xs = p.corners.map(q => (q.x - r.left) * sx);
  const ys = p.corners.map(q => (q.y - r.top) * sx);
  const pad = 3;
  const x0 = Math.min(...xs) - pad;
  const y0 = Math.min(...ys) - pad;
  const w = Math.max(...xs) - x0 + pad;
  const h = Math.max(...ys) - y0 + pad;
  const c = document.createElement('canvas');
  c.width = crop;
  c.height = crop;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#1b2433';
  g.fillRect(0, 0, crop, crop);
  const scale = Math.min(crop / w, crop / h);
  g.drawImage(canvas, x0, y0, w, h, (crop - w * scale) / 2, (crop - h * scale) / 2, w * scale, h * scale);
  return { url: c.toDataURL('image/png'), px: `${Math.round(w / sx)}x${Math.round(h / sx)}` };
}

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  await page.addInitScript(() => {
    try { localStorage.setItem('pg2-tutorial', 'skipped'); } catch { /* storage blocked */ }
  });
  await startGame(page);
  const rows = [];
  for (const [name, flags] of LOOKS) {
    const row = { name, cells: [] };
    for (const tilt of ['35°', '55°']) {
      await page.getByRole('button', { name: tilt, exact: true }).click();
      await page.waitForTimeout(500);
      const cell = await page.evaluate(drawLook, { flags, spots: SPOTS, crop: CROP });
      await page.waitForTimeout(250);
      if (tilt === '35°') row.cells.push({ url: await page.evaluate(cropFlat, { cell, crop: CROP }), px: 'flat' });
      row.cells.push(await page.evaluate(crop3d, { cell, crop: CROP }));
      if (tilt === '55°') row.cells[row.cells.length - 1].px += ' at 55°';
      else row.cells[row.cells.length - 1].px += ' at 35°';
    }
    rows.push(row);
  }
  // Lay the rows out in a page and screenshot it: two columns of looks.
  const html = `<body style="margin:0;background:#fff;font:12px sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;padding:8px;width:${(CROP * 3 + 140) * 2 + 40}px">${rows
    .map(r => `<div style="display:flex;align-items:center;gap:4px"><div style="width:130px">${r.name}</div>${r.cells
      .map(c => `<figure style="margin:0;text-align:center"><img src="${c.url}" width="${CROP}" height="${CROP}" style="image-rendering:pixelated;display:block"><figcaption style="font-size:10px;color:#555">${c.px}</figcaption></figure>`)
      .join('')}</div>`)
    .join('')}</body>`;
  const sheet = await browser.newPage({ viewport: { width: (CROP * 3 + 140) * 2 + 56, height: 600 } });
  await sheet.setContent(html);
  fs.mkdirSync(OUT, { recursive: true });
  await sheet.screenshot({ path: path.join(OUT, 'tile-sheet.png'), fullPage: true });
  await browser.close();
  console.log(`Wrote ${path.join(OUT, 'tile-sheet.png')}: ${rows.length} looks.`);
})();
