// Park menu layout check for phones held upright. Start the game first (`pnpm dev`), then:
//   node game/scripts/menu-layout-check.cjs            (BASE_URL to test another address)
//   SHOTS=dir node game/scripts/menu-layout-check.cjs  (also saves a screenshot per size)
// At 360x740, 375x667, 390x844, 412x915, 360x560 and a 768x1024 tablet it checks every tap target on the menu, and again
// with the More sheet open: each is at least 44x44, inside the screen, never overlaps another,
// and keeps at least 8px from the next one. The open sheet must not reach the top bar.
// Scenery: the bench's drawn art (not its empty frame) keeps clear of the fountain.
// Exits 1 and lists each problem when something fails. CI runs it (the menu-layout job in ci.yml).
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
// 360x560 is a 360x640 phone with its browser bars showing.
const SIZES = [[360, 740], [375, 667], [390, 844], [412, 915], [360, 560], [375, 553], [414, 715], [540, 720], [768, 1024]];
const GAP = 8;
const MIN = 44;

/** Visible, tappable boxes in the page (or inside `scope`), with a short name for each. */
function targets(scope) {
  const root = scope ? document.querySelector(scope) : document;
  if (!root) return [];
  const els = [...root.querySelectorAll('button, a[href], input, select, [role="button"]')];
  return els
    .filter(el => {
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.display === 'none' || s.pointerEvents === 'none') return false;
      if (el.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    })
    .map(el => {
      // The tap area is the button and everything drawn inside it (a park object's sign hangs below its art).
      let r = el.getBoundingClientRect();
      for (const child of el.querySelectorAll('*')) {
        let c = child.getBoundingClientRect();
        if (c.width === 0 || c.height === 0 || getComputedStyle(child).display === 'none') continue;
        // Only the part that is drawn: a clipping box inside the button (a sprite sheet's frame window) cuts it.
        for (let p = child.parentElement; p && p !== el; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (ps.overflow === 'visible' && ps.clipPath === 'none') continue;
          const k = p.getBoundingClientRect();
          const l = Math.max(c.left, k.left), t = Math.max(c.top, k.top);
          c = { left: l, top: t, width: Math.max(0, Math.min(c.left + c.width, k.left + k.width) - l), height: Math.max(0, Math.min(c.top + c.height, k.top + k.height) - t) };
        }
        if (c.width === 0 || c.height === 0) continue;
        const left = Math.min(r.left, c.left);
        const top = Math.min(r.top, c.top);
        r = { left, top, width: Math.max(r.left + r.width, c.left + c.width) - left, height: Math.max(r.top + r.height, c.top + c.height) - top };
      }
      const name = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
      return { name, x: r.left, y: r.top, w: r.width, h: r.height };
    });
}

/** The bench's drawn art (x 16-75, y 13-48 of its 96x64 frame) against the fountain's box. */
function benchClear() {
  const bench = document.querySelector('[class*="o_bench"]');
  const fountain = document.querySelector('[class*="fountain"]');
  if (!bench || !fountain) return null;
  const b = bench.getBoundingClientRect();
  const f = fountain.getBoundingClientRect();
  const art = { x: b.left + b.width * 16 / 96, y: b.top + b.height * 13 / 64, r: b.left + b.width * 75 / 96, bottom: b.top + b.height * 48 / 64 };
  const dx = Math.max(f.left - art.r, art.x - f.right);
  const dy = Math.max(f.top - art.bottom, art.y - f.bottom);
  return Math.max(dx, dy);
}

function problems(list, vw, vh, label) {
  const out = [];
  for (const t of list) {
    if (t.w < MIN - 0.5 || t.h < MIN - 0.5) out.push(`${label}: "${t.name}" is ${Math.round(t.w)}x${Math.round(t.h)}, under ${MIN}x${MIN}`);
    if (t.x < -0.5 || t.y < -0.5 || t.x + t.w > vw + 0.5 || t.y + t.h > vh + 0.5) out.push(`${label}: "${t.name}" is outside the screen`);
  }
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const dx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
      const dy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
      const gap = Math.max(dx, dy);
      if (gap < 0) out.push(`${label}: "${a.name}" and "${b.name}" overlap`);
      else if (gap < GAP - 0.5) out.push(`${label}: "${a.name}" and "${b.name}" are ${gap.toFixed(1)}px apart, under ${GAP}px`);
    }
  }
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const found = [];
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      try { localStorage.setItem('pg2-tutorial', 'skipped'); } catch { /* storage blocked */ }
      document.documentElement.classList.add('layout-check');
    });
    await page.goto(BASE);
    await page.waitForSelector('[aria-label="Park menu"]');
    // Test the title screen, then enter the original interactive Park.
    await page.getByRole('navigation', { name: 'Clubhouse' }).waitFor();
    const home = w + 'x' + h + ' Clubhouse';
    found.push(...problems(await page.evaluate(targets), w, h, home));
    await page.locator('[data-park-more-button]').click();
    await page.getByRole('button', { name: 'Explore park' }).waitFor();
    found.push(...problems(await page.evaluate(targets, '[data-park-sheet]'), w, h, home + ' More'));
    await page.getByRole('button', { name: 'Explore park' }).click();
    // A cold dev server shows the menu's shell first and draws the scene a few seconds later:
    // wait for the scenery, so the checks below never measure an empty menu.
    await page.waitForSelector('[class*="o_bench"]', { timeout: 20000 }).catch(() => {});
    await page.waitForSelector('[class*="fountain"]', { timeout: 20000 }).catch(() => {});
    // Reduce Motion: the scene stands still, so boxes are where they rest.
    await page.evaluate(() => document.body.classList.add('reduce-motion'));
    await page.waitForTimeout(600);
    const label = `${w}x${h}`;
    found.push(...problems(await page.evaluate(targets), w, h, `${label} menu`));
    const benchGap = await page.evaluate(benchClear);
    if (benchGap === null) found.push(`${label}: no bench or fountain found`);
    else if (benchGap < 4) found.push(`${label}: the bench is ${benchGap.toFixed(1)}px from the fountain (overlap if negative), under 4px`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/menu-${label}.png` });

    const more = page.locator('[data-park-more-button]');
    // The first size loads a cold dev server: give the button time to draw before counting it.
    await more.first().waitFor({ timeout: 10000 }).catch(() => {});
    if (await more.count()) {
      await more.click();
      await page.waitForTimeout(400);
      const sheet = await page.evaluate(() => {
        const s = document.querySelector('[data-park-sheet]');
        const top = document.querySelector('[data-park-top]');
        if (!s || !top) return null;
        return { sheetTop: s.getBoundingClientRect().top, barBottom: top.getBoundingClientRect().bottom };
      });
      if (!sheet) found.push(`${label} More: no sheet opened`);
      else if (sheet.sheetTop < sheet.barBottom) found.push(`${label} More: the sheet reaches the top bar`);
      found.push(...problems(await page.evaluate(targets, '[data-park-sheet]'), w, h, `${label} More`));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/menu-${label}-more.png` });
    } else {
      found.push(`${label}: no More button marked data-park-more-button`);
    }
    await ctx.close();
  }
  await browser.close();
  if (found.length) {
    for (const line of found) console.log(line);
    process.exit(1);
  }
  console.log(`Park menu layout: all ${SIZES.length} portrait sizes pass.`);
})();
