// Story map label check at phone width. Start the game first (`pnpm dev`), then:
//   node game/scripts/map-label-check.cjs            (BASE_URL to test another address)
// Opens each Tower's map at 360x740 (dev jumps, with the shop on) and checks every word of
// every node label: a word never breaks in the middle (it sits on one line), and never sticks
// out of its node. Exits 1 and lists each problem. CI runs it (the menu-layout job in ci.yml).
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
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

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const problems = [];
  for (const jump of JUMPS) {
    await page.goto(`${BASE}?story=${jump}`);
    await page.waitForSelector('ol[aria-label="Tower floors, top first"] button', { timeout: 15000 });
    await page.waitForTimeout(500);
    for (const p of [...new Set(await page.evaluate(brokenWords))]) problems.push(`${jump}: ${p}`);
  }
  await browser.close();
  if (problems.length) {
    console.log(problems.join('\n'));
    process.exit(1);
  }
  console.log(`Story map labels: no word breaks or overflows at 360 px (${JUMPS.length} maps).`);
})();
