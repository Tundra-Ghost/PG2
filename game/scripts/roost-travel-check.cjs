// Transfer an actual half-picked hand between independent browser profiles.
// BASE_URL=http://localhost:5173/ node scripts/roost-travel-check.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const key = 'pigeon-chess:roost:1';

(async () => {
  const browser = await chromium.launch({ args: ['--disable-webgl'] });
  const errors = [];
  const press = (p, name) => p.getByRole('button', { name, exact: true }).first().tap();
  const phase = (p, id) => p.locator('[data-phase="' + id + '"]').waitFor();
  const slot = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k))?.slots?.campaign, key);
  async function open(width, height) {
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion: 'reduce' });
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(base + 'story/');
    await phase(p, 'hub');
    return p;
  }
  async function saves(p) {
    await press(p, 'Journal');
    await press(p, 'Saves');
    await p.getByRole('heading', { name: 'Campaign saves' }).waitFor();
  }
  async function download(p) {
    const event = p.waitForEvent('download');
    await press(p, 'Download backup');
    const file = await event;
    assert.match(file.suggestedFilename(), /^pigeon-chess-ch1-.*\.json$/);
    return file.path();
  }
  const input = (p) => p.locator('input[type=file][aria-label="Campaign backup file"]');
  async function load(p, file) {
    await input(p).setInputFiles(file);
    await p.getByRole('heading', { name: 'Review campaign' }).waitFor();
  }
  async function shot(p, name) {
    if (process.env.TRAVEL_SHOTS)
      await p.screenshot({ path: process.env.TRAVEL_SHOTS + '/' + name + '.jpg' });
  }
  try {
    const phone = await open(360, 740);
    await press(phone, 'Start run');
    await press(phone, 'Skip scene');
    await press(phone, 'Skip scene');
    await press(phone, 'Start battle');
    await phase(phone, 'draft');
    await phone.locator('[data-rule]').nth(2).tap();
    await press(phone, 'Run menu');
    await phase(phone, 'hub');
    const first = await slot(phone);
    assert.equal(first.draft.length, 1);
    await saves(phone);
    await shot(phone, 'save');
    const copy = await download(phone);
    const desktop = await open(1280, 800);
    await saves(desktop);
    await input(desktop).setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"broken":1}'),
    });
    await desktop.getByText(/Could not open that file/).waitFor();
    assert.equal(await slot(desktop), undefined);
    await load(desktop, copy);
    assert.equal(await slot(desktop), undefined);
    await shot(desktop, 'load');
    await press(desktop, 'Load campaign');
    await desktop.getByRole('dialog', { name: 'Campaign journal' }).waitFor({ state: 'hidden' });
    assert.deepEqual(await slot(desktop), first);
    await press(desktop, 'Continue run');
    await phase(desktop, 'draft');
    assert.equal(await desktop.locator('[data-rule][aria-pressed=true]').count(), 1);
    await desktop.locator('[data-rule]').first().tap();
    await press(desktop, 'Run menu');
    const second = await slot(desktop);
    assert.equal(second.draft.length, 2);
    await saves(desktop);
    const next = await download(desktop);
    await load(phone, next);
    await shot(phone, 'review');
    await press(phone, 'Cancel');
    assert.deepEqual(await slot(phone), first);
    await load(phone, next);
    await press(phone, 'Replace campaign');
    await phone.getByRole('dialog', { name: 'Campaign journal' }).waitFor({ state: 'hidden' });
    assert.deepEqual(await slot(phone), second);
    await phone.reload();
    await phase(phone, 'hub');
    await press(phone, 'Continue run');
    await phase(phone, 'draft');
    assert.equal(await phone.locator('[data-rule][aria-pressed=true]').count(), 2);
    await press(phone, 'Run menu');
    await saves(phone);
    await shot(phone, 'restore');
    await press(phone, 'Review previous campaign');
    await press(phone, 'Replace campaign');
    await phone.getByRole('dialog', { name: 'Campaign journal' }).waitFor({ state: 'hidden' });
    assert.deepEqual(await slot(phone), first);
    assert.deepEqual(errors, []);
    console.log('Phone → desktop → phone preserved the draft. Invalid, cancel, reload and recovery passed.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
