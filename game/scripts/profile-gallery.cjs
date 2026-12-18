// Run against a local dev server with BASE_URL. A single disposable guest
// tab exercises both routes. All service calls are stubbed, including usage.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const path = require('node:path');

const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:5173/');
if (!['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) throw Error('Use a local dev server.');
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

async function check(page) {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === base.origin && !url.pathname.startsWith('/api/')) return route.continue();
    return route.fulfill({ status: 401, json: {} });
  });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('fixture')) return;
    sessionStorage.setItem('fixture', 'yes');
    for (const ns of ['', 'winter-preview/']) {
      localStorage.setItem(
        ns + 'pg2-settings',
        JSON.stringify({
          bgmEnabled: false,
          sfxEnabled: false,
          listMenu: true,
          reduceMotion: true,
          board3d: false,
        }),
      );
      localStorage.setItem(
        ns + 'pigeon-chess:roost:1',
        JSON.stringify({
          version: 2,
          slots: { campaign: { mode: 'campaign', phase: 'fight', wins: 7 } },
          meta: { roster: [0, 1], wins: 15, best: 8, clears: 0 },
        }),
      );
    }
  });
  const tab = id => page.locator('[data-tab="' + id + '"]');
  const shot = async name => {
    if (shots) await page.screenshot({ path: path.join(shots, 'profile-' + name + '.png') });
  };
  const button = name => page.getByRole('button', { name, exact: true }).first();
  const stored = async () => page.evaluate(() => JSON.parse(localStorage.getItem('pg2-profile')));
  const archive = async () => page.evaluate(() => localStorage.getItem('pigeon-chess:roost:1'));
  const resize = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(220);
  };
  const inView = async field => {
    const box = await field.boundingBox();
    assert(
      box && box.y >= 0 && box.y + box.height <= page.viewportSize().height,
      'A focused field is hidden',
    );
  };
  await page.goto(new URL('profile', base).href);
  await tab('overview').waitFor();
  await page.evaluate(() => document.fonts.ready);
  const start = await stored();
  const run = await archive();
  await button(/Turn over/).tap();
  await button(/First edition/).waitFor();
  await shot('cameo');
  await button(/First edition/).tap();
  assert.deepEqual(await stored(), start);

  await button('Edit profile').tap();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.tab), 'edit');
  await page.keyboard.press('Home');
  assert.equal(await tab('overview').getAttribute('aria-selected'), 'true');
  await page.keyboard.press('End');
  assert.equal(await tab('edit').getAttribute('aria-selected'), 'true');

  const field = page.getByPlaceholder('Enter player name');
  await field.fill('');
  await resize(320, 280);
  await inView(field);
  assert(await button('Dress your pigeon').isDisabled());
  assert(await button('Save changes').isDisabled());
  await shot('keyboard');
  await field.fill('City Courier');
  const motto = page.locator('textarea');
  await motto.fill('On the last train home.');
  await resize(640, 300);
  await inView(motto);
  await resize(320, 660);
  await tab('titles').tap();
  await page
    .getByRole('button', { name: /Bread Bandit/ })
    .first()
    .tap();
  await button('Back').tap();
  await page.getByRole('dialog').waitFor();
  await shot('unsaved');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.deepEqual(await stored(), start);
  await tab('edit').tap();
  assert.equal(await field.inputValue(), 'City Courier');
  await button('Save changes').tap();
  await page.getByText('Profile saved.', { exact: true }).waitFor();
  const saved = await stored();
  assert.equal(saved.selectedTitleId, 'title_bread_bandit');
  assert.equal(saved.motto, 'On the last train home.');
  for (const key of ['createdAt', 'stats', 'matchHistory', 'elo']) assert.deepEqual(saved[key], start[key]);
  await tab('achievements').tap();
  assert(await page.getByRole('tabpanel').evaluate(el => el.scrollWidth <= el.clientWidth + 1));

  await page.goto(new URL('stats', base).href);
  await page.getByText('7 of 60 battles won', { exact: true }).waitFor();
  assert.equal(await tab('stats').getAttribute('aria-selected'), 'true');
  assert.equal(await tab('edit').count(), 0);
  assert.equal(await archive(), run);
  await shot('city');
  // Android's Back gesture arrives through the shared popstate handler.
  await page.goto(base.href);
  const menuProfile = button(/^Profile:/);
  await menuProfile.tap();
  await button('Edit profile').tap();
  await field.fill('Still typing');
  const editorUrl = page.url();
  await page.goBack();
  await button('Keep editing').tap();
  assert.equal(page.url(), editorUrl);
  assert.equal(await field.inputValue(), 'Still typing');
  await page.goBack();
  await button('Discard and leave').tap();
  await menuProfile.waitFor();
  assert.equal(page.url(), base.href);
  assert.deepEqual(await stored(), saved);
  await menuProfile.tap();
  await tab('overview').waitFor();
  await page.goBack();
  await menuProfile.waitFor();
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--disable-webgl'],
  });
  try {
    await check(
      await browser.newPage({
        viewport: { width: 320, height: 660 },
        serviceWorkers: 'block',
        hasTouch: true,
        isMobile: true,
        reducedMotion: 'reduce',
      }),
    );
    console.log('Profile, keyboard, draft, saved progress and campaign summary passed.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
