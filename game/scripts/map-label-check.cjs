// Story map label check at phone width. Start the game first (`pnpm dev`), then:
//   node game/scripts/map-label-check.cjs            (BASE_URL to test another address)
// Opens each Tower's map at 360x740 (dev jumps, with the shop on) and checks every word of
// every node label: a word never breaks in the middle (it sits on one line), and never sticks
// out of its node. Exits 1 and lists each problem. CI runs it (the menu-layout job in ci.yml).
//
// Each jump makes a new random run, so the captions (opponents, their cards) differ every load.
// The check loads each map MAP_LOADS times (default 3) to see more of them, and measures only
// once the web fonts are in and the layout has stopped moving.
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const LOADS = Math.max(1, Number(process.env.MAP_LOADS) || 3);
const JUMPS = ['1:3:shop', '2:3:shop', '3:3:shop', '4:3:shop', '5:3:shop', '2:8:shop', '3:9:shop', '4:9:shop', '5:10:shop'];

/** Each word in a node label that wraps inside itself or sticks out of the node. */
function brokenWords() {
  const out = [];
  const nodes = [...document.querySelectorAll('ol[aria-label="Tower floors, top first"] button')];
  for (const node of nodes) {
    const box = node.getBoundingClientRect();
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      if (!el || el.closest('[aria-hidden="true"]') || getComputedStyle(el).display === 'none') continue;
      const text = t.textContent ?? '';
      // A hyphen is a fair place to break, so each part of a hyphenated word is checked on its own.
      for (const m of text.matchAll(/[^\s-]+/g)) {
        const range = document.createRange();
        range.setStart(t, m.index);
        range.setEnd(t, m.index + m[0].length);
        const rects = [...range.getClientRects()].filter(r => r.width > 0);
        const tops = new Set(rects.map(r => Math.round(r.top)));
        if (tops.size > 1) out.push(`"${m[0]}" breaks mid-word`);
        for (const r of rects) if (r.left < box.left - 1 || r.right > box.right + 1) out.push(`"${m[0]}" sticks out of its node`);
      }
    }
  }
  return out;
}

const MAP = 'ol[aria-label="Tower floors, top first"]';

/** Fails after `ms` instead of waiting forever (a page stuck mid-navigation never answers). */
function within(ms, promise, what) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} did not finish in ${ms / 1000} s`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * Opens a map. A page that never finishes navigating (a dev server hiccup: the page stays blank, and
 * may not answer at all) is tried once more, and the reason is printed. A page that loads but never shows
 * the map, or anything at all on it, is a failure, never a retry.
 */
async function openMap(page, jump) {
  for (let attempt = 1; ; attempt++) {
    let reason;
    try {
      await page.goto(`${BASE}?story=${jump}`, { timeout: 15000 });
      await page.waitForSelector(`${MAP} button`, { timeout: 15000 });
      return;
    } catch (error) {
      reason = String(error.message).split('\n')[0];
    }
    const shown = await within(3000, page.evaluate(() => document.body.innerText.slice(0, 200)), 'Reading the page').catch(() => null);
    // A crash shows the error screen (and is a page error too); only an empty page is the hiccup.
    if (shown !== null && shown.trim() !== '') throw new Error(`${jump}: the map never showed (${reason}). Page text: ${JSON.stringify(shown)}`);
    if (attempt >= 2) throw new Error(`${jump}: the page never finished loading, twice (${reason}).`);
    console.log(`${jump}: the page never finished loading (${reason}); trying once more.`);
  }
}

/**
 * Waits until text is drawn in its real fonts and nothing moves. The font stylesheet loads without
 * blocking (index.html), so text first shows in a fallback font of another width. Each load waits
 * up to 10 s for the fonts; only if the stylesheet never arrived at all (an offline machine) do
 * later loads wait just 2 s.
 */
let fontsOffline = false;
async function settle(page, jump) {
  const ready = await page
    .waitForFunction(() => {
      // The stylesheet starts as media="print" and is switched on once it has loaded.
      const link = document.querySelector('link[href*="fonts.googleapis"]');
      return (!link || link.media !== 'print') && document.fonts.check('16px "DM Sans"');
    }, null, { timeout: fontsOffline ? 2000 : 10000 })
    .then(() => true, () => false);
  if (!ready && !fontsOffline) {
    fontsOffline = await within(3000, page.evaluate(() => document.querySelector('link[href*="fonts.googleapis"]')?.media === 'print'), 'Reading the font link');
    console.log(`${jump}: web fonts did not load in time; measuring with what is shown.`);
  }
  // Two animation frames in a row with the same layout for every node and every caption.
  await within(3000, page.evaluate(() => { window.__mapSnap = null; }), 'Starting the layout check');
  await page.waitForFunction(
    sel => {
      const snap = [...document.querySelectorAll(`${sel} button, ${sel} button span`)]
        // Layout boxes, not drawn ones: a pulsing badge moves every frame, but its layout does not.
        .map(n => `${n.offsetLeft},${n.offsetTop},${n.offsetWidth},${n.offsetHeight}`)
        .join(' ');
      const same = window.__mapSnap === snap;
      window.__mapSnap = snap;
      return same;
    },
    MAP,
    { timeout: 10000, polling: 'raf' },
  );
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const problems = [];
  // A page error is a failure, so no retry or random run can hide a crash.
  let current = '';
  page.on('pageerror', error => problems.push(`${current}: page error: ${error.message}`));
  for (const jump of JUMPS) {
    for (let load = 0; load < LOADS; load++) {
      current = jump;
      await openMap(page, jump);
      await settle(page, jump);
      for (const p of [...new Set(await within(10000, page.evaluate(brokenWords), 'Measuring'))]) problems.push(`${jump}: ${p}`);
    }
  }
  await browser.close();
  if (problems.length) {
    console.log(problems.join('\n'));
    process.exit(1);
  }
  console.log(`Story map labels: no word breaks or overflows at 360 px (${JUMPS.length} maps, ${LOADS} loads each).`);
})();
