// Contrast check for the 3D board (?board3d=1). Start the game first (`pnpm dev`), then:
//   node game/scripts/board3d-contrast-check.cjs            (BASE_URL to test another address)
//   SHOTS=dir node game/scripts/board3d-contrast-check.cjs  (also saves each view)
// At 360x740 it starts a bot game and looks at the board at each tilt the board offers (35° and its
// steep preset, 40° on a phone), as dealt and turned a
// quarter. For each thing standing on the board or lying on the table it renders the scene twice,
// with and without that kind of thing, so it knows which pixels are the thing and what is behind each.
// - Pieces (and anything else standing up): the most contrasting tenth of a piece (its outline and
//   inner strokes) must reach 3:1 against what is directly behind it.
// - Tall things (walls, hedges, vent rims, the statue's plinth): a sample set is placed on empty
//   squares and each is held to 3:1, like a piece.
// - Badges (mine clues, sneeze counts, infected reach): on light and dark squares, held to 3:1 like a piece.
// - A row of walls and hedges in front of the far pawns must leave each piece at least half shown.
// - Labels on the table (a-h, 1-8): the core of each letter (its strongest fifth of pixels; the rest
//   is soft edge at this size) must reach 4.5:1 against what is under it.
// Exits 1 and lists each problem. Needs the dev hook window.__board3d (renderer, scene, camera).
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const SHAPE_MIN = 3;
const TEXT_MIN = 4.5;

/** Runs in the page: measures every piece and label in the current view. */
async function measure({ shapeMin, textMin }) {
  const hook = window.__board3d;
  if (!hook || !hook.renderer) return { error: 'no window.__board3d with renderer, scene and camera' };
  const { renderer, scene, camera } = hook;
  const canvas = renderer.domElement;
  const W = canvas.width;
  const H = canvas.height;
  const grab = () => {
    renderer.render(scene, camera);
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    // An empty (see-through) canvas pixel shows the page behind it: fill with that colour first.
    let bgColor = 'rgb(255, 255, 255)';
    for (let el = canvas.parentElement; el; el = el.parentElement) {
      const c = getComputedStyle(el).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) { bgColor = c; break; }
    }
    g.fillStyle = bgColor;
    g.fillRect(0, 0, W, H);
    g.drawImage(canvas, 0, 0);
    return g.getImageData(0, 0, W, H).data;
  };
  const lum = (d, i) => {
    const ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * ch(d[i]) + 0.7152 * ch(d[i + 1]) + 0.0722 * ch(d[i + 2]);
  };
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

  // Classic pieces have a mesh with a cell number. Skins can still be sprites.
  const sculpted = o => o.isMesh && Number.isInteger(o.userData.cell);
  const labels = (hook.labelObjects ? hook.labelObjects() : []).filter(o => o.visible);
  const labelSet = new Set(labels);
  const sprites = [];
  scene.traverse(o => {
    if (o.visible && (o.isSprite || sculpted(o)) && !labelSet.has(o)) sprites.push(o);
  });

  /** Screen box of an object, in canvas pixels. */
  const box = o => {
    o.updateMatrixWorld();
    // A tall thing's group is about a square wide; a sprite its scale; a label its plane.
    const s = sculpted(o) ? 0 : o.isGroup ? 1.1 : o.isSprite ? Math.max(o.scale.x, o.scale.y) : o.geometry.parameters.width;
    const p = o.getWorldPosition(o.position.clone());
    // A sprite drawn off to one side (a piece's badge: its center is moved): measure where it shows.
    if (o.isSprite && (o.center.x !== 0.5 || o.center.y !== 0.5)) {
      const right = p.clone().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = p.clone().setFromMatrixColumn(camera.matrixWorld, 1);
      p.addScaledVector(right, (0.5 - o.center.x) * o.scale.x).addScaledVector(up, (0.5 - o.center.y) * o.scale.y);
    }
    const pts = [];
    if (sculpted(o) && !o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bounds = sculpted(o) ? o.geometry.boundingBox : null;
    const ends = axis => bounds ? [bounds.min[axis], bounds.max[axis]] : [-s / 2, s / 2];
    for (const dx of ends('x')) for (const dy of ends('y')) for (const dz of ends('z')) {
      const v = p.clone().set(dx, dy, dz);
      if (bounds) v.applyMatrix4(o.matrixWorld);
      else v.add(p);
      v.project(camera);
      pts.push([((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]);
    }
    const xs = pts.map(q => q[0]);
    const ys = pts.map(q => q[1]);
    return {
      x0: Math.max(0, Math.floor(Math.min(...xs))), x1: Math.min(W - 1, Math.ceil(Math.max(...xs))),
      y0: Math.max(0, Math.floor(Math.min(...ys))), y1: Math.min(H - 1, Math.ceil(Math.max(...ys))),
    };
  };

  const problems = [];
  // Board size from the top plane (the one full-board picture).
  let files = 8;
  let ranks = 8;
  scene.traverse(o => {
    // The squares' plane: board sized (4 to 32 squares), not the wide table under it.
    const g = o.isMesh && o.geometry.type === 'PlaneGeometry' ? o.geometry.parameters : null;
    if (g && g.width >= 4 && g.width <= 32 && o.material && o.material.map) {
      files = g.width;
      ranks = g.height;
    }
  });
  /** A square name for a piece, or where a label lies. World x runs a to h, z runs from the far rank. */
  const where = o => {
    const p = o.getWorldPosition(o.position.clone());
    const f = Math.floor(p.x + files / 2);
    const r = Math.floor(ranks / 2 - p.z) + 1;
    if (f >= 0 && f < files && r >= 1 && r <= ranks) return 'abcdefghijklmnop'[f] + r;
    if (f < 0 || f >= files) return `the ${f < 0 ? 'left' : 'right'} edge by rank ${Math.min(ranks, Math.max(1, r))}`;
    return `the ${r < 1 ? 'near' : 'far'} edge by file ${'abcdefghijklmnop'[Math.min(files - 1, Math.max(0, f))]}`;
  };

  function check(group, kind, min) {
    if (!group.length) return { count: 0 };
    for (const o of group) o.visible = false;
    const bg = grab();
    for (const o of group) o.visible = true;
    let worst = Infinity;
    let measured = 0;
    // One at a time, so a neighbour standing in front never counts as this one.
    for (const target of group) {
      for (const o of group) o.visible = o === target;
      const fg = grab();
      for (const o of group) o.visible = true;
      const b = box(target);
      const inside = (x, y) => {
        const i = (y * W + x) * 4;
        return Math.abs(fg[i] - bg[i]) + Math.abs(fg[i + 1] - bg[i + 1]) + Math.abs(fg[i + 2] - bg[i + 2]) > 24;
      };
      const ratios = [];
      for (let y = b.y0 + 1; y < b.y1; y++) {
        for (let x = b.x0 + 1; x < b.x1; x++) {
          if (!inside(x, y)) continue;
          const i = (y * W + x) * 4;
          if (kind === 'shape') {
            // Skip the very edge: a soft blend with the board that reads as low contrast on any art.
            if (!(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1))) continue;
          }
          ratios.push(ratio(lum(fg, i), lum(bg, i)));
        }
      }
      if (ratios.length < 4) {
        // Almost no pixel differs from what is behind it: it cannot be told apart at all.
        problems.push(`${kind === 'shape' ? 'piece on' : 'label at'} ${where(target)}: cannot be told from what is behind it`);
        continue;
      }
      measured++;
      // A piece reads when its strokes (outline and inner lines) stand out, even where its fill is
      // close to the square: the most contrasting tenth of it must reach the bar. A small letter
      // is mostly soft edge pixels; its core (the top fifth) is the text colour as drawn, and a
      // blurred letter has no strong core, so it still fails.
      const sorted = [...ratios].sort((p, q) => p - q);
      const got = sorted[Math.floor(sorted.length * (kind === 'shape' ? 0.9 : 0.8))];
      worst = Math.min(worst, got);
      if (got < min) problems.push(`${kind === 'shape' ? 'piece on' : 'label at'} ${where(target)}: ${got.toFixed(2)}:1, under ${min}:1`);
    }
    renderer.render(scene, camera);
    return { count: measured, worst };
  }

  const shapes = check(sprites, 'shape', shapeMin);
  const text = check(labels, 'text', textMin);
  // Tall things (look3d's layer): a sample set on empty squares of ranks 3 to 6, each held to 3:1
  // like a piece. The game's own frame loop puts the real board back on its next frame.
  let tall = { count: 0 };
  if (hook.tall) {
    const views = Array.from({ length: files * ranks }, () => ({}));
    const put = (file, rank, v) => { views[(ranks - rank) * files + file] = v; };
    put(1, 5, { wall: 'white' }); put(3, 5, { hedge: 3 }); put(5, 5, { ventOpen: true }); put(7, 5, { statue: true });
    put(2, 4, { wall: 'black' }); put(4, 4, { hedge: 1 }); put(2, 6, { ventOpen: true }); put(5, 6, { wall: 'white' });
    hook.tall.update(views);
    const before = problems.length;
    tall = check(hook.tall.all().map(t => t.object), 'shape', shapeMin);
    for (let i = before; i < problems.length; i++) problems[i] = problems[i].replace('piece on', 'tall thing on');
  }
  // Badges: every mine clue count, and a piece's sneeze and infected-reach badges, on light and dark squares. A badge carries its own dark disc,
  // so its number's contrast is the disc's (a unit test in cardLooks.test.ts holds it to 4.5:1); here
  // the badge itself must stand out from the board at 3:1, like a piece.
  let clues = { count: 0 };
  if (hook.tall && hook.tall.badges) {
    const views = Array.from({ length: files * ranks }, () => ({}));
    const put = (file, rank, v) => { views[(ranks - rank) * files + file] = v; };
    [0, 1, 2, 3, 4].forEach((n, i) => { put(i + 1, 4, { mineClue: n }); put(i + 2, 5, { mineClue: n }); });
    // A piece's badges (Bless You's sneeze count, red at 1, and infected reach) beside pieces on light
    // and dark squares. They stand only beside a piece standing still, so the game's frame loop places them.
    put(0, 1, { sneezeIn: 1 }); put(3, 1, { sneezeIn: 1, infectedReach: 2 }); put(7, 8, { sneezeIn: 1 }); put(2, 8, { sneezeIn: 3 });
    put(7, 1, { infectedReach: 1 }); put(5, 8, { infectedReach: 4, sneezeIn: 2 }); put(6, 2, { infectedReach: 1 });
    hook.tall.update(views);
    hook.refresh();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const unplaced = hook.tall.badges().filter(b => !b.visible).length;
    if (unplaced) problems.push(`${unplaced} piece badge(s) never stood up beside their piece`);
    const before = problems.length;
    clues = check(hook.tall.badges(), 'shape', shapeMin);
    for (let i = before; i < problems.length; i++) problems[i] = problems[i].replace('piece on', 'badge on');
  }
  // Tall things and clue badges must never hide a piece behind them: a full row on rank 6, just in
  // front of the far pawns, first walls and hedges (each with a clue on top), then clues alone. Each
  // piece must keep at least half of its picture.
  let hidden = { count: 0, worst: 1 };
  const rows = [
    f => ({ ...(f % 2 ? { hedge: 2 } : { wall: 'black' }), mineClue: 3 }),
    () => ({ mineClue: 3 }),
  ];
  for (const row of hook.tall ? rows : []) {
    const views = Array.from({ length: files * ranks }, () => ({}));
    for (let f = 0; f < files; f++) views[(ranks - 6) * files + f] = row(f);
    hook.tall.update(views);
    const walls = [...hook.tall.all().map(t => t.object), ...(hook.tall.badges ? hook.tall.badges() : [])];
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
      return n;
    };
    for (const o of sprites) o.visible = false;
    for (const w of walls) w.visible = false;
    const empty = grab();
    for (const w of walls) w.visible = true;
    const withWalls = grab();
    for (const target of sprites) {
      target.visible = true;
      for (const w of walls) w.visible = false;
      const alone = diff(grab(), empty);
      for (const w of walls) w.visible = true;
      const behind = diff(grab(), withWalls);
      target.visible = false;
      if (alone < 8) continue;
      const share = behind / alone;
      hidden.count++;
      hidden.worst = Math.min(hidden.worst, share);
      if (share < 0.5) problems.push(`piece on ${where(target)}: only ${(share * 100).toFixed(0)}% shows behind a tall thing or clue, under 50%`);
    }
    for (const o of sprites) o.visible = true;
    renderer.render(scene, camera);
  }
  return { shapes, text, tall, clues, hidden, problems };
}

async function startGame(page) {
  await page.goto(`${BASE}?board3d=1`);
  await page.waitForSelector('[aria-label="Park menu"]');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: /^Egg/ }).click();
  const noThanks = page.getByRole('button', { name: 'No thanks' });
  if (await noThanks.first().waitFor({ timeout: 3000 }).then(() => true, () => false)) await noThanks.first().click();
  await page.getByRole('button', { name: /start match/i }).first().click();
  await page.waitForFunction(() => window.__board3d && window.__board3d.renderer, null, { timeout: 30000 });
  await settle(page);
}

/** Waits until the camera has stopped gliding (its view is the same twice, 150 ms apart). */
async function settle(page) {
  let last = '';
  for (let i = 0; i < 40; i++) {
    const now = await page.evaluate(() => JSON.stringify(window.__board3d.view()));
    if (now === last && !(await page.evaluate(() => window.__board3d.animating()))) return;
    last = now;
    await page.waitForTimeout(150);
  }
}

/** Turns the board a quarter: a sideways drag that starts off the board (a sideways drag turns, an upward one tilts). */
async function turnQuarter(page) {
  const r = await page.evaluate(() => {
    const c = window.__board3d.renderer.domElement.getBoundingClientRect();
    return { x: c.left + 6, y: c.top + 6, azimuth: window.__board3d.view().azimuth };
  });
  await page.mouse.move(r.x, r.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(r.x + i * 21, r.y);
  await page.mouse.up();
  await settle(page);
  const after = await page.evaluate(() => window.__board3d.view().azimuth);
  const turned = Math.abs(((after - r.azimuth) % 360 + 540) % 360 - 180);
  return Math.abs(turned - 90) < 5 ? null : `the board did not turn a quarter (turned ${turned.toFixed(0)}°)`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  await page.addInitScript(() => {
    try { localStorage.setItem('pg2-tutorial', 'skipped'); } catch { /* storage blocked */ }
  });
  const found = [];

  await startGame(page);
  // The tilt buttons the board shows at this size (the steep one is smaller on a phone).
  const tilts = (await page.getByRole('button').allInnerTexts()).map(t => t.trim()).filter(t => /^\d+°$/.test(t));
  if (tilts.length < 2) throw new Error(`expected two tilt buttons, found: ${tilts.join(', ') || 'none'}`);
  for (const tilt of tilts) {
    await page.getByRole('button', { name: tilt, exact: true }).click();
    await settle(page);
    for (const turned of [false, true]) {
      if (turned) {
        const problem = await turnQuarter(page);
        if (problem) found.push(`${tilt}: ${problem}`);
      }
      const label = `${tilt}${turned ? ' turned' : ''}`;
      const res = await page.evaluate(measure, { shapeMin: SHAPE_MIN, textMin: TEXT_MIN });
      if (res.error) {
        found.push(`${label}: ${res.error}`);
        continue;
      }
      if (!res.shapes.count) found.push(`${label}: no pieces measured`);
      if (!res.text.count) found.push(`${label}: no labels measured`);
      for (const p of res.problems) found.push(`${label}: ${p}`);
      console.log(`${label} ${res.shapes.count} pieces (worst ${res.shapes.worst?.toFixed(2)}:1), ${res.text.count} labels (worst ${res.text.worst?.toFixed(2)}:1)` +
        (res.tall.count ? `, ${res.tall.count} tall things (worst ${res.tall.worst?.toFixed(2)}:1)` : '') +
        (res.clues && res.clues.count ? `, ${res.clues.count} badges (worst ${res.clues.worst?.toFixed(2)}:1)` : '') +
        (res.hidden.count ? `, pieces behind tall things show at least ${(res.hidden.worst * 100).toFixed(0)}%` : ''));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/board3d-${tilt.replace('°', '')}${turned ? '-turned' : ''}.png` });
    }
  }
  await browser.close();

  if (found.length) {
    for (const line of found) console.log(line);
    process.exit(1);
  }
  console.log(`3D board contrast: pieces reach 3:1 and labels 4.5:1 at ${tilts.join(' and ')}, dealt and turned.`);
})();
