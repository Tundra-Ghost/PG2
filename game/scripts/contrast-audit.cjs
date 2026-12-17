// Contrast audit: walks every visible text element on every screen and
// reports text whose WCAG contrast against its painted background is below
// 4.5:1 (3:1 for large text).
//
// Usage: start the game (pnpm dev), then from the repo root:
//   node game/scripts/contrast-audit.cjs        # phone and desktop
//   node game/scripts/contrast-audit.cjs p      # phone only (392x800)
//   node game/scripts/contrast-audit.cjs d      # desktop only (1300x850)
// Set BASE_URL to test another address (default http://localhost:5173/).
//
// Limits: text drawn over images or the Phaser board canvas cannot be
// measured; check those by eye in screenshots. Lines marked [img] sit on an
// element with a background image.
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:5173/';

const AUDIT = () => {
  const parse = (str) => {
    // color-mix() computes to color(srgb r g b / a) with 0..1 channels.
    const s = str && str.match(/color\(srgb ([^)]+)\)/);
    if (s) {
      const q = s[1].split(/[ /]+/).filter(Boolean).map(Number);
      return { r: q[0] * 255, g: q[1] * 255, b: q[2] * 255, a: q.length > 3 ? q[3] : 1 };
    }
    const m = str && str.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (top, bottom) => {
    const a = top.a + bottom.a * (1 - top.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const mix = (k) => (top[k] * top.a + bottom[k] * bottom.a * (1 - top.a)) / a;
    return { r: mix('r'), g: mix('g'), b: mix('b'), a };
  };
  const gradientColor = (img) => {
    const colors = [...img.matchAll(/(?:rgba?|color)\([^)]+\)/g)].map(m => parse(m[0])).filter(c => c && c.a > 0);
    if (!colors.length) return null;
    const n = colors.length;
    const sum = colors.reduce((s, c) => ({ r: s.r + c.r, g: s.g + c.g, b: s.b + c.b, a: s.a + c.a }), { r: 0, g: 0, b: 0, a: 0 });
    return { r: sum.r / n, g: sum.g / n, b: sum.b / n, a: sum.a / n };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  const backgroundOf = (el) => {
    const layers = [];
    let hasImage = false;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      // A gradient clipped to glyphs paints their foreground, leaving the backdrop visible.
      if (cs.backgroundClip === 'text') continue;
      if (cs.backgroundImage && cs.backgroundImage !== 'none') {
        if (cs.backgroundImage.includes('url(')) hasImage = true;
        const g = gradientColor(cs.backgroundImage);
        if (g) layers.push(g);
      }
      const bg = parse(cs.backgroundColor);
      if (bg && bg.a > 0) layers.push(bg);
      const top = layers.reduceRight((acc, c) => over(acc, c), { r: 0, g: 0, b: 0, a: 0 });
      if (layers.length && layers.reduce((acc, c) => over(acc, c)).a >= 0.98) break;
    }
    let result = { r: 255, g: 255, b: 255, a: 1 };
    const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
    if (bodyBg && bodyBg.a > 0) result = over(bodyBg, result);
    for (let i = layers.length - 1; i >= 0; i--) result = over(layers[i], result);
    return { color: result, hasImage };
  };

  const out = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent.trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.clip === 'rect(0px, 0px, 0px, 0px)') continue;
    let opacity = 1;
    for (let e = el; e; e = e.parentElement) opacity *= Number(getComputedStyle(e).opacity);
    if (opacity < 0.05) continue;
    const fg = (cs.backgroundClip === 'text' && gradientColor(cs.backgroundImage)) || parse(cs.color);
    if (!fg) continue;
    const { color: bg, hasImage } = backgroundOf(el);
    const shown = over({ ...fg, a: fg.a * opacity }, bg);
    const r = ratio(shown, bg);
    const size = parseFloat(cs.fontSize);
    const bold = Number(cs.fontWeight) >= 700;
    const large = size >= 24 || (bold && size >= 18.66);
    const need = large ? 3 : 4.5;
    const disabled = el.closest('button:disabled, [aria-disabled="true"]');
    if (r < need && !disabled) {
      out.push({
        text: text.slice(0, 50),
        ratio: Math.round(r * 100) / 100,
        need,
        cls: (el.className && el.className.baseVal === undefined ? el.className : '').toString().split(' ').map(c => c.replace(/^_|_[a-z0-9]{5}_\d+$/g, '')).join(' ').slice(0, 60),
        image: hasImage,
      });
    }
  }
  return out;
};

/** Waits (up to 3 s) until no finite animation or transition is running, so a fade-in is never read mid-way. */
async function settle(page) {
  await page
    .waitForFunction(
      () => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity),
      undefined,
      { timeout: 3000 },
    )
    .catch(() => {});
}

async function audit(page, label) {
  await page.waitForTimeout(700);
  await settle(page);
  let rows;
  try {
    rows = await page.evaluate(AUDIT);
  } catch {
    // The screen moved on mid-read ("Execution context was destroyed"): settle and read again.
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    await page.waitForTimeout(700);
    rows = await page.evaluate(AUDIT);
  }
  for (const r of rows) console.log(`${label}\t${r.ratio}<${r.need}\t${r.image ? '[img] ' : ''}${r.cls}\t${JSON.stringify(r.text)}`);
}

let skipped = 0;
(async () => {
  const b = await chromium.launch();
  const sizes = process.argv[2] === 'd' ? [[1300, 850, 'd']] : process.argv[2] === 'p' ? [[392, 800, 'p']] : [[392, 800, 'p'], [1300, 850, 'd']];
  for (const [w, h, n] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: n === 'p', hasTouch: n === 'p' });
    // The old tour is seen, and Coach nudges are off, so no coach popup covers a screen under test.
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('pg2-tutorial', 'done');
        const k = 'pg2-settings';
        localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), coachNudges: false }));
      } catch {}
    });
    const p = await ctx.newPage();
    // A missing button fails its step in seconds instead of hanging the run.
    p.setDefaultTimeout(5000);
    // A cold dev server can take a while to compile the first page.
    p.setDefaultNavigationTimeout(30000);
    p.on('pageerror', e => console.log('ERR', e.message));
    // One screen that can't be reached (#364) is reported and skipped; the rest still run.
    const step = async (label, fn) => {
      try {
        await fn();
      } catch (e) {
        skipped++;
        console.log(`SKIP\t${n} ${label}\t${String(e && e.message || e).split('\n')[0]}`);
      }
    };
    const go = async (path) => { await p.goto(BASE + path); await p.waitForTimeout(900); };
    const click = async (loc) => { if (n === 'p') await loc.tap(); else await loc.click(); await p.waitForTimeout(400); };

    const setPark = on => p.evaluate(v => { const k = 'pg2-settings'; const s = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({ ...s, parkMenu: v })); }, on);

    await step('menu', async () => { await go(''); await audit(p, `${n} menu`); });
    // Park menu preview (art direction 15): signs on the scene.
    await step('park', async () => { await setPark(true); await go(''); await audit(p, `${n} park`); });
    await step('settings', async () => {
      await setPark(false);
      await go('settings');
      for (const tab of ['Account', 'Audio', 'Display', 'Gameplay', 'Accessibility', 'Feedback']) {
        const t = p.getByRole('tab', { name: tab, exact: true });
        if (await t.count()) { await click(t); await audit(p, `${n} settings/${tab}`); }
      }
    });
    await step('profile', async () => {
      await go('profile'); await audit(p, `${n} profile`);
      for (const tab of ['Stats', 'Titles', 'Achievements', 'History', 'Edit profile']) {
        const t = p.getByRole('tab', { name: tab, exact: true });
        if (await t.count()) { await click(t); await audit(p, `${n} profile/${tab}`); }
      }
    });
    for (const path of ['stats', 'achievements', 'online', 'two-v-one', 'friends', 'collection', 'scrapbook', 'skins', 'roadmap']) {
      await step(path, async () => { await go(path); await audit(p, `${n} ${path}`); });
    }
    // Scrapbook: every page, flipped with the Next page button.
    await step('scrapbook-pages', async () => {
      await go('scrapbook');
      for (let page = 2; page <= 12; page++) {
        const next = p.getByRole('button', { name: 'Next page', exact: true });
        if (!(await next.isEnabled())) break;
        await click(next);
        await audit(p, `${n} scrapbook/${page}`);
      }
    });
    // Replays: a Story run's matches grouped in one row, closed and open.
    await step('replays', async () => {
      await p.evaluate(() => {
        const base = { v: 1, kind: 'bot', startedAt: '2026-11-29T10:00:00.000Z', seat: 'white', prngSeed: 1, modifiers: { white: [], black: [] }, status: 'checkmate', timeControl: 'untimed', actions: [{ t: 'move', move: { from: 'e2', to: 'e4', playerColor: 'white' } }] };
        const run = [1, 2, 3].map(floor => ({ ...base, id: `audit-run-${floor}`, finishedAt: `2026-11-29T1${floor}:00:00.000Z`, players: { white: 'Viktor', black: `Pigeon ${floor}` }, winner: floor === 3 ? 'black' : 'white', story: { runId: 'audit-run', tower: 2, floor, ...(floor === 3 ? { end: 'lost' } : {}) } }));
        localStorage.setItem('pigeon-chess-replays', JSON.stringify([...run, { ...base, id: 'audit-quick', finishedAt: '2026-11-29T09:00:00.000Z', players: { white: 'Viktor', black: 'Chick' }, winner: 'white' }]));
      });
      await go('replays'); await audit(p, `${n} replays`);
      await click(p.locator('summary').first()); await audit(p, `${n} replays/run`);
    });
    await step('puzzles', async () => {
      await go('puzzles'); await audit(p, `${n} puzzles`);
      await click(p.getByRole('button', { name: 'Play' }).first()); await audit(p, `${n} puzzle-play`);
    });
    await step('puzzle-edit', async () => {
      await go('puzzles'); await click(p.getByRole('button', { name: /New puzzle/i }).first()); await audit(p, `${n} puzzle-edit`);
    });
    // The tutorial coach: the lesson list, a board lesson, the draft lesson and the first-launch question.
    await step('coach', async () => {
      // A later lesson opened by an earlier step (a visit to Online) makes the Coach open on More.
      const school = () => click(p.getByRole('tab', { name: /School/ }));
      await go('coach'); await school(); await audit(p, `${n} coach`);
      await click(p.getByRole('button', { name: /^M4\b/ }));
      await click(p.getByRole('button', { name: 'Next', exact: true })); await audit(p, `${n} coach/lesson`);
      await go('coach'); await school(); await click(p.getByRole('button', { name: /^M2\b/ })); await audit(p, `${n} coach/draft`);
    });
    // The later lessons (More tab): a scripted copy of a screen. Opened here by a saved first visit.
    // Chess tactics: the Tactics list and its first board lesson.
    await step('coach-tactics', async () => {
      await go('coach'); await click(p.getByRole('tab', { name: 'Tactics' })); await audit(p, `${n} coach/tactics`);
      await click(p.getByRole('button', { name: /^T1\b/ })); await audit(p, `${n} coach/tactics-lesson`);
    });
    await step('coach-later', async () => {
      await p.evaluate(() => {
        const k = 'pg2-progression';
        const saved = JSON.parse(localStorage.getItem(k) || '{"owner":null,"save":{}}');
        saved.save = { ...saved.save, coach: { ...(saved.save.coach || {}), met: ['mastery3', 'online', 'team'] } };
        localStorage.setItem(k, JSON.stringify(saved));
      });
      await go('coach'); await click(p.getByRole('tab', { name: 'More' })); await audit(p, `${n} coach/more`);
      await click(p.getByRole('button', { name: /^L1\b/ }));
      await click(p.getByRole('button', { name: 'Next', exact: true })); await audit(p, `${n} coach/later`);
      for (const id of ['L2', 'L3']) {
        await go('coach'); await click(p.getByRole('tab', { name: 'More' }));
        const row = p.getByRole('button', { name: new RegExp('^' + id + '\\b') });
        if (await row.count()) { await click(row); await audit(p, `${n} coach/${id}`); }
      }
    });
    // A new player (no old tour in this browser), so it needs a context of its own.
    await step('coach-question', async () => {
      const fresh = await b.newContext({ viewport: { width: w, height: h }, isMobile: n === 'p', hasTouch: n === 'p' });
      const q = await fresh.newPage();
      try {
        await q.goto(BASE);
        await q.getByRole('button', { name:'Learn', exact:true }).click();
        await q.getByRole('dialog', { name: 'The coach asks' }).waitFor({ timeout: 15000 });
        await q.waitForTimeout(500); await audit(q, `${n} coach/question`);
      } finally {
        await fresh.close();
      }
    });
    // Story (#298): a fresh run, the starting pick, the starting Napkins, the map and the loadout before Toby.
    // Each screen waits for its own button, so a slow load or a changed screen skips only the rest of the story.
    await step('story', async () => {
      await p.evaluate(() => { try { localStorage.removeItem('pigeon-chess:story:v1'); } catch {} });
      await go('story'); await audit(p, `${n} story`);
      await p.getByRole('button',{name:'Classic towers'}).click();
      await click(p.getByRole('button', { name: 'Start Tower 1' }));
      await audit(p, `${n} story/scene`);
      const skip = p.getByRole('button', { name: 'Skip' });
      await skip.waitFor();
      await click(skip);
      await audit(p, `${n} story/start-pick`);
      await click(p.locator('li button').first());
      // A run opens with its starting Napkins ("Your Napkins") before the map, while the run shop is on.
      const keepGoing = p.getByRole('button', { name: 'Keep going' });
      const mapMatch = p.locator('button:not([disabled])', { hasText: 'Match' }).first();
      await keepGoing.or(mapMatch).first().waitFor();
      if (await keepGoing.isVisible()) {
        await audit(p, `${n} story/starting-napkins`);
        await click(keepGoing);
      }
      await audit(p, `${n} story/map`);
      await click(p.locator('button:not([disabled])', { hasText: 'Match' }).first());
      await audit(p, `${n} story/loadout`);
    });
    // Story shop (story-run-shop.md section 6): the dev jumps stand a run in the Roost or at the Bread Cart.
    await step('story-shop-roost', async () => {
      await go('?story=1:roost'); await audit(p, `${n} story/roost`);
      await go('?story=1:cart'); await audit(p, `${n} story/cart`);
      // The stock is random: find a Piece Boon on the Cart, else on a fresh Roost, for the picker.
      let picker = false;
      for (const jump of ['?story=1:roost', '?story=1:roost', '?story=1:cart', null]) {
        const pick = p.getByRole('button', { name: /pick a piece/i }).first();
        if (await pick.count()) {
          await click(pick);
          await click(p.locator('[aria-label="Pieces this Boon fits"] button').first());
          await audit(p, `${n} story/boon-picker`);
          picker = true;
          break;
        }
        if (jump) await go(jump);
      }
      if (!picker) console.log(`SKIP\t${n} story/boon-picker\tno Piece Boon in stock; check the picker by hand`);
    });
    // Story run shop (dev flag, while it is off for players): the starting pack, the map's Satchel and its two tabs.
    await step('story-shop', async () => {
      await p.goto(BASE + '?story=1:shop');
      await click(p.locator('li button').first());
      await audit(p, `${n} story/pack`);
      await click(p.getByRole('button', { name: 'Keep going' }));
      await click(p.getByRole('button', { name: /^Satchel/ }));
      await audit(p, `${n} story/satchel`);
      await click(p.getByRole('tab', { name: /Boons/ }));
      await audit(p, `${n} story/satchel-boons`);
      await p.keyboard.press('Escape');
      // The match's Napkin tray, when the pack holds a Match Napkin.
      await click(p.locator('button:not([disabled])', { hasText: 'Match' }).first());
      await click(p.getByRole('button', { name: /^Play / }));
      await p.waitForTimeout(2500);
      // The pack is random: when no Napkin can be played now, the button is aria-disabled and does not open.
      const tray = p.getByRole('button', { name: /^Napkins \d/ });
      if (await tray.count() && (await tray.first().getAttribute('aria-disabled')) !== 'true') {
        await tray.scrollIntoViewIfNeeded();
        await click(tray);
        await audit(p, `${n} story/napkin-tray`);
      }
    });
    await step('draft', async () => {
      await go('opponents'); await audit(p, `${n} opponents`);
      await click(p.getByText('Chick', { exact: true })); await audit(p, `${n} draft`);
      await click(p.locator('button[class*="card"]').first()); await audit(p, `${n} draft-detail`);
      const pick = p.getByRole('button', { name: 'Draft this modifier' });
      if (await pick.count()) { await click(pick); await audit(p, `${n} draft-list`); }
      await p.keyboard.press('Escape');
    });
    await step('match', async () => {
      await go('opponents'); await click(p.getByText('Chick', { exact: true }));
      await click(p.getByRole('button', { name: 'Random', exact: true }));
      await click(p.getByRole('button', { name: 'Start match' }));
      await p.waitForTimeout(1500);
      await audit(p, `${n} match`);
      if (n === 'p') {
        await click(p.getByRole('tab', { name: /Moves/ })); await audit(p, `${n} match/feed`);
        await click(p.getByRole('tab', { name: /Modifiers/ })); await audit(p, `${n} match/mods`);
        await click(p.getByRole('tab', { name: /Modifiers/ }));
      }
      // A square's info box.
      // A square with notes: its label is what is there, then the notes after a full stop (Board/keyboard.ts).
      const sq = p.locator('[data-square][aria-label*=". "]').first();
      if (n === 'd' && (await sq.count())) {
        const box = await sq.boundingBox();
        if (!box) throw new Error('No visible square to inspect');
        await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await p.waitForTimeout(450);
        await audit(p, `${n} tooltip`);
      }
    });
    // The match above is saved, so it shows in Ongoing games.
    await step('ongoing', async () => {
      await go('games'); await audit(p, `${n} ongoing`);
      const abandon = p.getByRole('button', { name: /^Abandon game/ }).first();
      if (await abandon.count()) { await click(abandon); await audit(p, `${n} ongoing/confirm`); }
    });
    await ctx.close();
  }
  await b.close();
  if (skipped) console.log(`${skipped} step(s) skipped; check those screens by hand.`);
})().catch(e => {
  console.error('contrast audit failed:', e);
  process.exit(1);
});
