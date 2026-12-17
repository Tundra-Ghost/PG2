// Private design QA. Exercise real park navigation without touching a run.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const base = process.env.BASE_URL ?? 'http://localhost:5173/';
const dir = process.env.SHOTS;
const flat = !!process.env.FLAT;
(async () => {
  const b = await chromium.launch({ args: [flat ? '--disable-webgl' : '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({
    viewport: { width: 393, height: 810 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(45000);
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const snap = async (n) => {
    if (!dir) return;
    fs.mkdirSync(dir, { recursive: true });
    await p.waitForTimeout(300);
    await p.screenshot({ path: dir + '/' + (flat ? 'flat-' : 'live-') + n + '.jpg', quality: 95 });
  };
  const btn = (name) => p.getByRole('button', { name, exact: true });
  const tap = async (name) => {
    await btn(name).tap();
    console.log('Tapped', name);
  };
  const book = p.getByRole('dialog', { name: 'Lost & Found' });
  const visible = async () => {
    await book.waitFor();
    const bad = await book.evaluate((el) =>
      [
        el,
        ...el.querySelectorAll('button,p,header,nav,footer,article,section,li,h2,h3,h4'),
        el.lastElementChild,
      ]
        .filter((e) => e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && e instanceof HTMLElement)
        .map((el) => el.outerHTML.slice(0, 66)),
    );
    assert.deepEqual(bad, []);
  };
  try {
    await p.addInitScript(() => localStorage.setItem('pg2-tutorial', 'skipped'));
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await tap('Change park scene');
    await tap('Change park scene');
    if (!flat) await p.locator('canvas[data-park-ready]').waitFor();
    await snap('park');
    await tap('Inspect brass ticket');
    await visible();
    await snap('ticket');
    await tap('Show hints');
    await snap('clues');
    if (flat) {
      await tap('Sunrise');
      await tap('Print');
      await tap('Nightfall');
      await tap('Table');
      await tap('Crown');
      await tap('Print');
      await tap('Autumn');
      await tap('Courier');
      await tap('Table');
      await tap('Print');
    } else {
      await tap('Open park camera');
      await tap('Take photo');
      await snap('silver');
      await tap('Silver recovered · Lost & Found');
      await visible();
      await p.goBack();
      await tap('Courier');
      await tap('Change lighting');
      await tap('Take photo');
      await tap('Ember recovered · Lost & Found');
      await tap('Open park camera');
      await tap('Crown');
      await tap('Change lighting');
      await tap('Take photo');
      await tap('Gilt recovered · Lost & Found');
    }
    await visible();
    await snap('developed');
    if (await btn('Trace the line').count()) await tap('Trace the line');
    await p.getByRole('group', { name: 'Station switches' }).waitFor();
    await visible();
    await snap('points');
    await tap('Hint');
    await snap('hint');
    await tap('Reset');
    await p.setViewportSize({ width: 320, height: 620 });
    await visible();
    await snap('mini');
    await p.setViewportSize({ width: 844, height: 390 });
    await visible();
    await snap('wide');
    const tiles = p.getByRole('group', { name: 'Station switches' }).getByRole('button');
    await tiles.nth(0).tap();
    const position = await tiles.nth(0).getAttribute('aria-label');
    await tap('Relics');
    await tap('Signal');
    assert.equal(await tiles.nth(0).getAttribute('aria-label'), position);
    for (const [i, steps] of [2, 3, 3, 1, 1, 1, 1, 3, 0].entries())
      for (let j = 0; j < steps; j++) await tiles.nth(i).tap();
    await btn('Collect the mail').waitFor();
    await snap('powered');
    await tap('Collect the mail');
    await p.setViewportSize({ width: 393, height: 810 });
    await snap('letter');
    await tap('Close Lost & Found');
    await book.waitFor({ state: 'hidden' });
    await p.reload();
    await tap('More');
    await tap('Lost & Found');
    await visible();
    await p.getByText('To the night porter').waitFor();
    await tap('Follow the courier');
    await visible();
    await snap('mail');
    const places = p.getByRole('group', { name: 'Courier board' }).getByRole('button');
    await places.nth(11).tap();
    await tap('Hint');
    await snap('wrong');
    await tap('Relics');
    await tap('Mail');
    await tap('Resume delivery');
    await tap('Undo');
    await tap('Hint');
    await snap('show');
    for (const i of [19, 12, 20, 11, 5, 0, 18, 3]) await places.nth(i).tap();
    await p.getByText('The missing fare', { exact: true }).waitFor();
    await snap('word');
    await tap('Back to Mail');
    await p.getByText(/fare is THIRTEEN/).waitFor();
    await p.keyboard.press('Escape');
    await book.waitFor({ state: 'hidden' });
    await tap('Rule the Roost');
    await tap('Legacy');
    for (const n of [1, 3, 5, 4, 2, 1]) await tap('Seat ' + n);
    await tap('Turn the ticket over');
    for (const n of [1, 2, 3, 4]) await tap('Seat ' + n);
    await snap('wrongfare');
    for (const n of [1, 3, 4, 5]) await tap('Seat ' + n);
    await p.getByText('PAID · XIII', { exact: true }).waitFor();
    await snap('paid');
    await p.goto(base);
    await tap('More');
    await tap('Lost & Found');
    await visible();
    await p.getByText(/Paid in full/).waitFor();
    await snap('returned');
    assert.deepEqual(errors, []);
    console.log('Recovered three plates and delivered the letter. Reload and Escape passed.', { flat });
  } catch (err) {
    await snap('failed');
    console.error(
      await p
        .locator('body')
        .innerText()
        .catch(() => ''),
    );
    throw err;
  } finally {
    await b.close();
  }
})();
