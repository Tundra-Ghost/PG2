// Settings gear check for phones. Start the game first (`pnpm dev`), then:
//   node game/scripts/gear-overlap-check.cjs            (BASE_URL to test another address)
// On each screen below, at 360x740 and 390x844, it scrolls the page and every inner scroll box
// from top to bottom and looks under the floating Settings gear (the corner gear, not one a
// screen puts in its own header). Any text, button, link, field or image under it is a fail:
// the gear must never cover content while scrolling.
// Exits 1 and lists each problem when something fails. CI runs it (the menu-layout job in ci.yml).
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const SIZES = [[360, 740], [390, 844]];
/** Screen paths, and Coach tabs as `coach:Tab`. */
const SCREENS = [
  'opponents', 'profile', 'stats', 'collection', 'scrapbook', 'skins', 'online', 'friends', 'puzzles',
  'games', 'replays', 'achievements', 'two-v-one', 'story', 'roadmap',
  'coach:School', 'coach:Basics', 'coach:Tactics', 'coach:Cards', 'coach:More',
];

/** What sits under the corner gear at each scroll step, by label. Runs in the page. */
async function covered() {
  const gear = document.querySelector('[data-settings-gear="corner"]');
  if (!gear) return [];
  const found = new Set();
  const scrollers = [
    document.scrollingElement,
    ...[...document.querySelectorAll('*')].filter(e => {
      const s = getComputedStyle(e);
      return /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 20;
    }),
  ];
  for (const el of scrollers) {
    const max = el.scrollHeight - el.clientHeight;
    for (let y = 0; y <= max + 1; y += 40) {
      el.scrollTop = y;
      await new Promise(r => setTimeout(r, 20));
      const g = gear.getBoundingClientRect();
      if (g.bottom <= 0 || g.top >= innerHeight) continue;
      for (const [fx, fy] of [[0.15, 0.15], [0.5, 0.5], [0.85, 0.85], [0.15, 0.85], [0.85, 0.15], [0.5, 0.1], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5]]) {
        const under = document.elementsFromPoint(g.left + g.width * fx, g.top + g.height * fy).find(e => e !== gear && !gear.contains(e));
        if (!under) continue;
        const ownText = [...under.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if (/^(BUTTON|A|INPUT|SELECT|TEXTAREA|IMG|SVG)$/i.test(under.tagName) || ownText) {
          found.add((under.getAttribute('aria-label') || under.textContent || under.tagName).trim().replace(/\s+/g, ' ').slice(0, 40));
        }
      }
    }
    el.scrollTop = 0;
  }
  return [...found];
}

(async () => {
  const browser = await chromium.launch();
  const found = [];
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => {
      try { localStorage.setItem('pg2-tutorial', 'skipped'); } catch { /* storage blocked */ }
    });
    // The first screen loads a cold dev server.
    let page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForTimeout(1500);
    for (const screen of SCREENS) {
      const [path, tab] = screen.split(':');
      // A new tab for each screen, the last one closed first: in the dev server one tab kept every
      // screen's code in memory long after it moved on, and a slow CI machine stalled (map-label-check).
      await page.close();
      page = await ctx.newPage();
      await page.goto(BASE + path);
      await page.waitForTimeout(1200);
      if (tab) {
        const button = page.getByRole('tab', { name: tab }).or(page.getByRole('button', { name: tab, exact: true })).first();
        try {
          await button.click({ timeout: 5000 });
          await page.waitForTimeout(600);
        } catch {
          found.push(`${w}x${h} ${screen}: no "${tab}" tab to open`);
          continue;
        }
      }
      for (const label of await page.evaluate(covered)) found.push(`${w}x${h} ${screen}: the Settings gear covers "${label}"`);
    }
    await ctx.close();
  }
  await browser.close();
  if (found.length) {
    for (const line of found) console.log(line);
    process.exit(1);
  }
  console.log(`Settings gear: covers nothing on ${SCREENS.length} screens at ${SIZES.length} phone sizes.`);
})();
