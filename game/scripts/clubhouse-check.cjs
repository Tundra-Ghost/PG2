// Inspect painted menu text as well as hit targets. A centered flex child
// can escape both edges even when its parent reports no horizontal overflow.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const url = process.env.BASE_URL ?? 'http://localhost:5173/';
const sizes = [
  [320, 568],
  [340, 658],
  [360, 740],
  [375, 667],
  [393, 810],
  [412, 915],
  [430, 932],
  [540, 720],
  [620, 720],
  [768, 1024],
  [820, 1180],
  [900, 1440],
  [1024, 1366],
  [1024, 1024],
  [600, 375],
  [720, 600],
  [720, 601],
  [568, 320],
  [640, 360],
  [740, 360],
  [844, 390],
  [896, 414],
  [960, 432],
  [1024, 768],
  [1180, 820],
  [1280, 720],
  [1366, 768],
  [1920, 1080],
  [2560, 1080],
  [3840, 2160],
];
function inspect(live) {
  const faults = [];
  const home = document.querySelector('[data-sky]');
  const layers = [home, ...home.children].flatMap((el) =>
    [null, '::before', '::after']
      .filter((pseudo) => {
        const style = getComputedStyle(el, pseudo);
        return (!pseudo || style.content !== 'none') && style.backgroundImage.includes('url(');
      })
      .map(() => el),
  );
  if (live) {
    const canvas = home.querySelectorAll('[data-park-ready]');
    if (layers.length || canvas.length !== 1 || getComputedStyle(canvas[0]).opacity !== '1')
      faults.push('WebGL park must draw once with no painted duplicates');
  } else if (layers.length !== 1 || layers[0] === home)
    faults.push('Expected a single painted park in the fallback');
  const boxes = [];
  const title = document.querySelector('main h1');
  const a = title.getBoundingClientRect();
  boxes.push({
    label: 'Title',
    x: a.x + a.width * 0.26,
    y: a.y,
    right: a.right - a.width * 0.26,
    bottom: a.bottom,
  });
  for (const el of document.querySelectorAll('[data-sky] button')) {
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const label = el.getAttribute('aria-label') || el.innerText.trim();
    if (box.width < 43.9 || box.height < 43.9)
      faults.push(label + ' small ' + box.width.toFixed(1) + '×' + box.height.toFixed(1));
    if (box.left < -0.1 || box.top < -0.1 || box.right > innerWidth + 0.1 || box.bottom > innerHeight + 0.1)
      faults.push(label + ' offscreen');
    const center = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (!el.contains(center)) faults.push(label + ' blocked');
    if (label.includes('Cast a spell')) continue;
    boxes.push({ label, x: box.left, y: box.top, right: box.right, bottom: box.bottom });
    for (const n of el.childNodes) {
      if (n.nodeType !== Node.TEXT_NODE || !n.textContent.trim()) continue;
      const text = document.createRange();
      text.selectNodeContents(n);
      if (text.getClientRects().length > 1) faults.push(label + ' wrapped');
      const r = text.getBoundingClientRect();
      if (r.left < box.left || r.right > box.right || r.top < box.top || r.bottom > box.bottom)
        faults.push(label + ' clipped');
    }
  }
  boxes.forEach((u, i) =>
    boxes.slice(i + 1).forEach((v) => {
      const gap = Math.max(v.x - u.right, u.x - v.right, v.y - u.bottom, u.y - v.bottom);
      if (gap < 2) faults.push(u.label + ' meets ' + v.label + ' (' + gap.toFixed(1) + ')');
    }),
  );
  return faults;
}
(async () => {
  const live = process.env.LIVE_PARK === '1';
  const browser = await chromium.launch({ args: [live ? '--enable-unsafe-swiftshader' : '--disable-webgl'] });
  try {
    const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const faults = [];
    page.on('pageerror', (e) => faults.push(e.message));
    await page.goto(url);
    await page.getByRole('button', { name: 'Rule the Roost' }).waitFor();
    if (live) await page.getByRole('button', { name: 'Park camera', exact: true }).waitFor();
    if (process.env.FULL_BAR === '1') {
      // Size the fullest header even on a new guest profile with no save.
      await page.evaluate(() => {
        const header = document.querySelector('[data-park-top]');
        if (header.querySelector('[aria-label="Resume"]')) return;
        const button = header.querySelector('[aria-label="Settings"]').cloneNode(true);
        button.setAttribute('aria-label', 'Resume');
        button.setAttribute('data-park-resume', '');
        const text = document.createElement('b');
        text.textContent = 'Resume';
        button.append(text);
        header.firstElementChild.after(button);
      });
    }
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      const results = await page.evaluate(inspect, live);
      const size = width + 'x' + height;
      if (results.length) faults.push(size + ' ' + results.join(', '));
      if (process.env.SHOTS && (results.length || [393, 540, 720, 820, 1180].includes(width))) {
        fs.mkdirSync(process.env.SHOTS, { recursive: true });
        await page.screenshot({ path: process.env.SHOTS + '/' + size + '.jpg', quality: 91 });
      }
    }
    console.log(sizes.length + ' menu sizes checked');
    assert.equal(faults.length, 0, faults.join('\n'));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
