#!/usr/bin/env node
/**
 * Startup timing for docs/performance.md. Serves game/dist gzipped and loads it cold in
 * Chromium on slow 4G (150 ms latency, 1.6 Mbps down, 750 Kbps up) with the CPU slowed 4x,
 * at 390x844. Prints first paint and the time until the menu's Play button shows, per run
 * and the median. Not run in CI (timings vary by machine).
 * Usage: pnpm --filter @pigeon-chess/web build && node game/scripts/startup-timing.cjs [runs=5]
 */
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const DIST = path.resolve(__dirname, '..', 'dist');
const RUNS = Number(process.argv[2] || 5);
const PORT = 4720;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  let file = path.join(DIST, rel);
  if (!file.startsWith(DIST) || !fs.existsSync(file) || !fs.statSync(file).isFile()) file = path.join(DIST, 'index.html');
  const type = TYPES[path.extname(file)] || 'application/octet-stream';
  let body = fs.readFileSync(file);
  const headers = { 'Content-Type': type };
  if (/html|javascript|css|json|svg/.test(type)) {
    body = zlib.gzipSync(body);
    headers['Content-Encoding'] = 'gzip';
  }
  res.writeHead(200, headers);
  res.end(body);
});

async function once() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const start = Date.now();
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Play', exact: true }).first().waitFor({ state: 'visible', timeout: 120000 });
  const menu = Date.now() - start;
  const paint = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1);
  await browser.close();
  return { menu, paint: Math.round(paint) };
}

(async () => {
  await new Promise(resolve => server.listen(PORT, resolve));
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const run = await once();
    runs.push(run);
    console.log(`run ${i + 1}: first paint ${run.paint} ms, menu ${run.menu} ms`);
  }
  const median = key => runs.map(run => run[key]).sort((a, b) => a - b)[Math.floor(runs.length / 2)];
  console.log(`median of ${RUNS}: first paint ${median('paint')} ms, menu ${median('menu')} ms`);
  server.close();
})().catch(error => {
  console.error(error);
  process.exit(1);
});
