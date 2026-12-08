// Story map label check at phone width. Start the game first (`pnpm dev`), then:
//   node game/scripts/map-label-check.cjs            (BASE_URL to test another address)
// Opens each Tower's map at 360x740 (dev jumps, with the shop on) and checks every word of
// every node label: a word never breaks in the middle (it sits on one line), and never sticks
// out of its node. Exits 1 and lists each problem. CI runs it (the menu-layout job in ci.yml).
//
// Card names are never smaller than 9.6 px. Every jump ends in `:long`, so each opponent shows the
// longest-named cards; the rest of each run is still random, so each map loads MAP_LOADS times
// (default 2). It measures only once the web fonts are in and the layout has stopped moving.
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const LOADS = Math.max(1, Number(process.env.MAP_LOADS) || 2);
// `:long` gives every opponent the longest-named cards and always shows them (story/devLongCards.ts),
// so the hardest card captions are measured on every load, whatever the random run drew.
const JUMPS = ['1:3:shop', '2:3:shop', '3:3:shop', '4:3:shop', '5:3:shop', '2:8:shop', '3:9:shop', '4:9:shop', '5:10:shop'].map(jump => `${jump}:long`);
/** Card names are never drawn smaller than this (owner decision: 8 px is too small on a phone). */
const MIN_CARD_PX = 9.6;

/**
 * Each word in a node label that wraps inside itself or sticks out of the node, each card-name line
 * under a floor that does the same within the map, and any card name drawn smaller than `minPx`.
 * A card caption is the text a node's aria-label reads after "Cards: ".
 */
function brokenWords(minPx) {
  const out = [];
  const map = document.querySelector('ol[aria-label="Tower floors, top first"]');
  const areas = [
    ...[...map.querySelectorAll('button')].map(node => ({ el: node, box: node.getBoundingClientRect(), where: 'its node' })),
    ...[...map.querySelectorAll('[data-floor-cards] li')].map(line => ({ el: line, box: map.getBoundingClientRect(), where: 'the map', cards: true })),
  ];
  for (const area of areas) {
    const label = area.el.getAttribute('aria-label') ?? '';
    const walker = document.createTreeWalker(area.el, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      // Lines under a floor are aria-hidden (the node labels read them), but they are drawn, so they count.
      if (!el || (!area.cards && el.closest('[aria-hidden="true"]')) || getComputedStyle(el).display === 'none') continue;
      const text = t.textContent ?? '';
      const isCards = area.cards || (text.trim().length > 0 && label.includes(`Cards: ${text.trim()}`));
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (isCards && text.trim() && px < minPx - 0.05) out.push(`card names "${text.trim().slice(0, 30)}" are ${px.toFixed(1)} px, under ${minPx} px`);
      // A hyphen is a fair place to break, so each part of a hyphenated word is checked on its own.
      for (const m of text.matchAll(/[^\s-]+/g)) {
        const range = document.createRange();
        range.setStart(t, m.index);
        range.setEnd(t, m.index + m[0].length);
        const rects = [...range.getClientRects()].filter(r => r.width > 0);
        const tops = new Set(rects.map(r => Math.round(r.top)));
        if (tops.size > 1) out.push(`"${m[0]}" breaks mid-word`);
        for (const r of rects) if (r.left < area.box.left - 1 || r.right > area.box.right + 1) out.push(`"${m[0]}" sticks out of ${area.where}`);
      }
    }
  }
  return out;
}

const MAP = 'ol[aria-label="Tower floors, top first"]';

/** What went wrong while the current map loaded (failed requests, error responses, console errors). */
const trouble = [];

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
  trouble.length = 0;
  for (let attempt = 1; ; attempt++) {
    let reason;
    try {
      // Not the full load event: it also waits for every image and the web font stylesheet, which a
      // cold dev server in CI can take past the limit on the long shop maps, though the map has drawn.
      // The page's own script has run at DOMContentLoaded; settle() then waits for fonts and layout.
      await page.goto(`${BASE}?story=${jump}`, { timeout: 30000, waitUntil: 'domcontentloaded' });
      await page.waitForSelector(`${MAP} button`, { timeout: 30000 });
      return;
    } catch (error) {
      reason = String(error.message).split('\n')[0];
    }
    const shown = await within(3000, page.evaluate(() => document.body.innerText.slice(0, 200)), 'Reading the page').catch(() => null);
    // A crash shows the error screen (and is a page error too); only an empty page is the hiccup.
    // What went wrong while loading: failed requests, error responses and console errors.
    const seen = trouble.splice(0).slice(-12).join('\n  ');
    const why = seen ? `\n  ${seen}` : '';
    if (shown !== null && shown.trim() !== '') throw new Error(`${jump}: the map never showed (${reason}). Page text: ${JSON.stringify(shown)}${why}`);
    if (attempt >= 2) throw new Error(`${jump}: the page never finished loading, twice (${reason}).${why}`);
    console.log(`${jump}: the page never finished loading (${reason}); trying once more.${why}`);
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
      const snap = [...document.querySelectorAll(`${sel} button, ${sel} button span, ${sel} [data-floor-cards] li`)]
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
  // One context, so the Story save carries over; one fresh tab per load (see below).
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const problems = [];
  let current = '';
  /**
   * A new tab for each load, with the last one closed first. In the dev server each Story page
   * also preloads the board (Phaser) and the engine, and one tab kept that memory long after it
   * moved on: about 50 MB more per load, near 1 GB by the 13th, where a slow CI machine stalled.
   */
  const freshPage = async old => {
    if (old) await old.close();
    const page = await context.newPage();
    // For a page that does not load: what failed on the way (printed with the failure).
    // A new page load cancels the last page's open requests (net::ERR_ABORTED): not this map's trouble.
    page.on('requestfailed', request => {
      const why = request.failure()?.errorText ?? '';
      if (!why.includes('ERR_ABORTED')) trouble.push(`request failed: ${request.url().replace(BASE, '/')} (${why})`);
    });
    page.on('response', response => { if (response.status() >= 400) trouble.push(`HTTP ${response.status()}: ${response.url().replace(BASE, '/')}`); });
    page.on('console', message => { if (message.type() === 'error') trouble.push(`console error: ${message.text().slice(0, 200)}`); });
    // A page error is a failure, so no retry or random run can hide a crash.
    page.on('pageerror', error => problems.push(`${current}: page error: ${error.message}`));
    return page;
  };
  let page = null;
  for (const jump of JUMPS) {
    for (let load = 0; load < LOADS; load++) {
      page = await freshPage(page);
      current = jump;
      await openMap(page, jump);
      await settle(page, jump);
      for (const p of [...new Set(await within(10000, page.evaluate(brokenWords, MIN_CARD_PX), 'Measuring'))]) problems.push(`${jump}: ${p}`);
    }
  }
  await browser.close();
  if (problems.length) {
    console.log(problems.join('\n'));
    process.exit(1);
  }
  console.log(`Story map labels: no word breaks or overflows at 360 px (${JUMPS.length} maps, ${LOADS} loads each).`);
})();
