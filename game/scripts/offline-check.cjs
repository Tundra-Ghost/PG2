#!/usr/bin/env node
/**
 * Offline check: the built game keeps working without a connection after the first load,
 * and a new deploy still shows when back online.
 *
 * Needs a build first: pnpm --filter @pigeon-chess/web build && node game/scripts/offline-check.cjs
 * It serves game/dist under /play/ like the live site (unknown screens get the page with a 404,
 * as on GitHub Pages), loads it once, waits for the service worker to keep every file, then:
 *   1. offline: reloads, plays a bot match (a move and the bot's reply) and opens a Story match;
 *   2. offline: opens a screen's own address (play/story) straight away;
 *   3. back online: a new build (new page, new version.json) shows on reload.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DIST = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.OFFLINE_CHECK_PORT || 4710);
const BASE = `http://localhost:${PORT}/play/`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

if (!fs.existsSync(path.join(DIST, 'sw.js'))) {
  console.error('No build in game/dist. Run: pnpm --filter @pigeon-chess/web build');
  process.exit(1);
}

/** Set to make the server act as a newer deploy. */
let newBuild = false;
let metered = false;
let failAsset = false;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, BASE);
  if (!url.pathname.startsWith('/play/')) return res.writeHead(404).end();
  const rel = decodeURIComponent(url.pathname.slice('/play/'.length)) || 'index.html';
  const file = path.join(DIST, rel);
  const isFile = file.startsWith(DIST) && fs.existsSync(file) && fs.statSync(file).isFile();
  const page = !isFile || rel === 'index.html';
  let body = fs.readFileSync(page ? path.join(DIST, 'index.html') : file);
  if (metered && rel === 'sw.js') body = Buffer.from(body.toString().replace('const link = self.navigator.connection;', "const link = {type:'cellular'};"));
  if (failAsset && rel === 'icons/icon-512-maskable.png') return res.writeHead(503).end();
  if (page && newBuild) body = Buffer.from(body.toString().replace('</head>', '<meta name="offline-check" content="new-build"></head>'));
  if (rel === 'version.json' && newBuild) body = Buffer.from(JSON.stringify({ ...JSON.parse(body.toString()), commit: 'newbuild' }));
  const status = isFile || rel === 'index.html' ? 200 : 404; // GitHub Pages answers a screen's address from 404.html
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(page ? 'x.html' : file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(body);
});

const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};

async function offlineStatus(page) {
  return page.evaluate(
    () =>
      new Promise(resolve => {
        const sw = navigator.serviceWorker.controller;
        if (!sw) return resolve(null);
        const onMessage = event => {
          if (event.data?.type !== 'offline-status') return;
          navigator.serviceWorker.removeEventListener('message', onMessage);
          resolve(event.data);
        };
        navigator.serviceWorker.addEventListener('message', onMessage);
        sw.postMessage({ type: 'offline-status' });
        setTimeout(() => resolve(null), 3000);
      }),
  );
}

async function skipOnboarding(page) {
  await page.getByRole('button', { name: /Skip, let me play/ }).click({ timeout: 8000 }).catch(() => {});
}

const square = (page, name) => page.locator(`[data-square="${name}"]`).first();

async function botMatch(page) {
  await page.getByRole('button', { name: 'Play', exact: true }).first().click();
  await page.getByText(/standard chess/i).first().click();
  await page.getByText('Egg', { exact: true }).first().click();
  await square(page, 'e2').waitFor({ timeout: 20000 });
  await page.waitForFunction(() =>
    document.querySelector('[data-square="e2"]')?.style.getPropertyValue('--sq-w') ||
    document.querySelector('[data-board-renderer="phaser"] canvas'));
  // In 3D the canvas handles input. The square elements supply projected
  // screen positions for the current camera and are pointer-transparent.
  for (const name of ['e2', 'e4']) {
    const box = await square(page, name).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  await page.getByText(/Egg plays:/).filter({ visible: true }).first().waitFor({ timeout: 20000 });
}

async function storyMatch(page) {
  await page.getByRole('button', { name: 'Rule the Roost', exact: true }).first().click();
  await page.getByRole('button', {name:'Classic towers'}).click();
  await page.getByRole('button', { name: /START TOWER 1/i }).click({ timeout: 20000 });
  await page.getByRole('button', { name: /^Skip$/i }).click({ timeout: 10000 }).catch(() => {});
  await page.getByRole('button', { name: /pts/ }).first().click({ timeout: 10000 });
  await page.getByRole('button', { name: /Keep going/i }).click({ timeout: 10000 });
  await page.getByRole('button', { name: /You can go here/ }).first().click({ timeout: 10000 });
  await page.getByRole('button', { name: /^Play /i }).first().click({ timeout: 10000 });
  await square(page, 'e2').waitFor({ timeout: 20000 });
}

(async () => {
  await new Promise(resolve => server.listen(PORT, resolve));
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(BASE);
    await skipOnboarding(page);
    // The worker registers once the page is idle, then keeps every file.
    let status = null;
    for (let i = 0; i < 120; i++) {
      status = await offlineStatus(page);
      if (status && status.missing === 0) break;
      await page.waitForTimeout(1000);
    }
    check(status && status.total > 100 && status.missing === 0, `service worker keeps all ${status?.total ?? '?'} files (missing ${status?.missing ?? '?'})`);

    await context.setOffline(true);
    await page.reload();
    await skipOnboarding(page);
    check(await page.getByRole('button', { name: 'Play', exact: true }).first().waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false), 'offline: menu opens');
    await botMatch(page).then(() => check(true, 'offline: bot match plays (move and reply)'), async e => { await page.screenshot({ path: process.env.OFFLINE_SHOT || 'offline-bot.png' }); check(false, `offline: bot match plays (${e.message.split('\n')[0]})`); });

    await page.goto(BASE);
    await storyMatch(page).then(() => check(true, 'offline: Story match opens'), e => check(false, `offline: Story match opens (${e.message.split('\n')[0]})`));

    await page.goto(`${BASE}story`);
    check(await page.getByRole('button', { name: /menu|^Park$/i }).first().waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false), 'offline: play/story opens from its own address');

    await context.setOffline(false);
    newBuild = true;
    await page.goto(BASE);
    check((await page.locator('meta[name="offline-check"]').count()) === 1, 'online again: a new deploy shows on reload');
    const live = await page.evaluate(() => fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.json()));
    check(live.commit === 'newbuild', 'online again: the update check reads the live version.json');
    check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
    await context.close();
    newBuild = false;
    metered = true;
    await require('./offline-download.cjs')({ browser, base: BASE, check, failAsset: on => { failAsset = on; } });
  } finally {
    await browser.close();
    server.close();
  }
  if (failures.length) {
    console.error(`Offline check: ${failures.length} failed.`);
    process.exit(1);
  }
  console.log('Offline check: all pass.');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
