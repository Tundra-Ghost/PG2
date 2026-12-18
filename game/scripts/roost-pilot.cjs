// From game/: node scripts/roost-pilot.cjs
// PILOT_PACE=1 plays all scenes and pauses to consider choices (~3 h on seed 2).
// PILOT_SAVES=1 writes a raw guest archive per line to saves.jsonl.
// PILOT_RESUME accepts a single saved guest archive at a reward or map before table 59.
// PILOT_SCREEN=393x851 runs with touch and a phone viewport. PILOT_HERO=4 selects Bishop Beak.
// PILOT_WEBGL=1 uses software WebGL. PILOT_SEED overrides the campaign seed.
// Only QA code imports local TS modules. Chromium gets the ordinary dev app.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { chromium, devices } = require('playwright');
const local = require('./roost-pilot/local.cjs');
const { trace } = require('./roost-pilot/trace.cjs');
const pilot = require('./roost-pilot/play.cjs');

async function run() {
  const hero = Number(process.env.PILOT_HERO ?? (process.env.PILOT_MAGPIE === '1' ? 5 : 0));
  assert.ok(Number.isInteger(hero) && hero >= 0 && hero < 8, 'Invalid PILOT_HERO');
  const screen = process.env.PILOT_SCREEN;
  if (screen) assert.ok(/^\d{3,4}x\d{3,4}$/.test(screen), 'Expected PILOT_SCREEN=WIDTHxHEIGHT');
  const [width, height] = (screen ?? '1360x840').split('x').map(Number);
  assert.ok(Math.min(width, height) >= 320 && Math.max(width, height) <= 2560, 'Invalid viewport');
  const seed = Number(process.env.PILOT_SEED ?? 2);
  const pace = Number(process.env.PILOT_PACE ?? 0);
  const webgl = process.env.PILOT_WEBGL === '1';
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 2147483647, 'Invalid PILOT_SEED');
  assert.ok(Number.isFinite(pace) && pace >= 0 && pace <= 5, 'Invalid PILOT_PACE');
  const output = fs.mkdtempSync(path.join(tmpdir(), 'roost-pilot-'));
  console.log('Pilot output:', output, { seed, pace, webgl, hero, width, height });
  const env = await local(output);
  const { origin, game: g } = env;
  const t = trace(output, seed, pace, webgl);
  t.stats.preview = process.env.PILOT_PREVIEW === '1';
  t.stats.invest = process.env.PILOT_INVEST === '1';
  t.stats.viewport = { width, height, mobile: !!screen };
  t.stats.captain = g.heroes[hero][0];
  let browser, page;
  try {
    browser = await chromium.launch({ args: [webgl ? '--enable-unsafe-swiftshader' : '--disable-webgl'] });
    const fresh = g.fresh('campaign', hero, 0, seed);
    // One unmodified Street introduction and its checkpoint.
    // There is no persistent profile and no storage injection on later visits.
    let raw = JSON.stringify({
      version: 2,
      meta: g.blank(),
      slots: { campaign: fresh },
      checkpoint: fresh,
    });
    if (process.env.PILOT_RESUME) {
      raw = fs.readFileSync(process.env.PILOT_RESUME, 'utf8').trim();
      const { slots, meta } = g.restoreArchive(raw);
      const r = slots.campaign;
      assert.ok(r && ['map', 'loot'].includes(r.phase) && !r.draft && r.wins < 59);
      assert.equal(r.seed, seed);
      assert.equal(r.hero, hero);
      assert.equal(meta.wins, r.wins);
      assert.equal(meta.clears, 0);
      t.log('restart', { hash: t.hash(raw), wins: r.wins, phase: r.phase });
    }
    const context = await browser.newContext({
      viewport: { width, height },
      ...(screen
        ? { isMobile: true, userAgent: devices['Pixel 7'].userAgent, screen: { width, height } }
        : {}),
      hasTouch: true,
      reducedMotion: pace ? 'no-preference' : 'reduce',
      serviceWorkers: 'block',
      storageState: {
        cookies: [],
        origins: [{ origin, localStorage: [{ name: g.archiveKey, value: raw }] }],
      },
    });
    await context.route('**/*', (route) => {
      const u = new URL(route.request().url());
      return u.origin === origin || u.protocol === 'data:'
        ? route.continue()
        : route.abort('blockedbyclient');
    });
    await context.routeWebSocket(/.*/, (socket) => socket.close());
    page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => t.error(e.stack || e.message));
    page.on('crash', () => t.error('Chromium page crashed'));
    page.on('response', (res) => {
      if (res.status() >= 400 && res.url().startsWith(origin))
        t.log('http', { status: res.status(), url: res.url() });
    });
    page.on('console', (msg) => {
      if (['warning', 'error'].includes(msg.type()) && !msg.text().includes('ERR_BLOCKED_BY_CLIENT'))
        t.log('console', { kind: msg.type(), message: msg.text().slice(0, 500) });
    });
    await t.watch(page, g, JSON.parse(raw));
    await pilot({ page, g, t, origin, output, pace, raw });
    t.check();
    assert.deepEqual(t.stats.errors, []);
    console.log(JSON.stringify(t.summary('victory'), null, 2));
  } catch (e) {
    t.error(e.stack || e.message);
    t.summary('failed');
    if (page && !page.isClosed()) {
      await page.screenshot({ path: path.join(output, 'failure.jpg'), timeout: 5000 }).catch(() => {});
      const text = await page
        .locator('body')
        .innerText({ timeout: 4000 })
        .catch(() => '');
      fs.writeFileSync(path.join(output, 'failure.txt'), text);
    }
    throw e;
  } finally {
    await browser?.close();
    await env.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
