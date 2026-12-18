// Use the local dev server for reproducible draft fixtures.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173/';
const key = 'pigeon-chess:roost:1';
const out = process.env.PRACTICE_PROOF;
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local server required');
(async () => {
  const browser = await chromium.launch({
    args: process.env.FLAT ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'],
  });
  const p = await browser.newPage({
    viewport: { width: 375, height: 796 },
    hasTouch: true,
    reducedMotion: process.env.FLAT ? 'reduce' : 'no-preference',
  });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const read = () => p.evaluate((k) => localStorage.getItem(k), key);
  const tap = (name, scope = p) =>
    scope
      .getByRole('button', { name, exact: typeof name === 'string' })
      .first()
      .tap();
  const table = p.getByRole('dialog', { name: /^Practice ·/ });
  const cell = (at) => table.locator('[data-square="' + at + '"]');
  const snap = async (name) => {
    if (!out) return;
    fs.mkdirSync(out, { recursive: true });
    await p.waitForTimeout(620);
    await p.screenshot({ path: out + '/' + name + '.jpg', quality: 95 });
  };
  const ready = async () => {
    await table.locator('[data-arena-renderer]').waitFor();
    assert.equal(
      await table.locator('[data-arena-renderer]').getAttribute('data-arena-renderer'),
      process.env.FLAT ? 'flat' : 'three',
    );
    assert.equal(
      await table.evaluate((el) => el.scrollWidth > el.clientWidth + 1),
      false,
      'wide practice dialog',
    );
    await p.waitForFunction(() => document.querySelector('dialog[open] [data-square]')?.offsetWidth > 16);
  };
  const pass = async () => table.getByText('Lesson complete').waitFor();
  const openJournal = async () => {
    await p.goto(base + 'story/');
    await p.locator('[data-phase="hub"]').waitFor();
    await tap('Journal');
    await tap('Practice');
  };
  try {
    await openJournal();
    const start = await read();
    await snap('Basics');
    await tap(/Hazard/);
    await ready();
    await snap('Hazard');
    await tap('Pass', table);
    await table.getByText(/Lost rook on c1/).waitFor();
    await snap('Lost');
    await tap('Retry step', table);
    await cell(21).tap();
    await pass();
    await tap('Next lesson', table);
    await ready();
    await tap('Aegis', table);
    await tap('Pass', table);
    await pass();
    await snap('Shield');
    await p.keyboard.press('Escape');
    await table.waitFor({ state: 'hidden' });
    await tap(/Rescue/);
    await ready();
    await cell(22).focus();
    for (let rank = 1; rank < 4; rank++) await p.keyboard.press('ArrowUp');
    assert.equal(await p.evaluate(() => document.activeElement?.dataset.square), '7');
    await p.keyboard.press('Enter');
    await pass();
    await tap('Lessons', table);
    await tap(/Nine hearts/);
    await ready();
    await cell(7).tap();
    await table.getByText(/rook dealt 7/).waitFor();
    await snap('Wounded');
    await cell(7).tap();
    await pass();
    await tap('Next lesson', table);
    await ready();
    await cell(7).tap();
    await table.getByText(/queen has 3 HP/).waitFor();
    await snap('Chain');
    await cell(5).tap();
    await pass();
    await tap('Next lesson', table);
    await ready();
    await tap('Pass', table);
    await table.getByText(/Lost pawn on c1/).waitFor();
    await tap('Retry step', table);
    await snap('Subway');
    await cell(17).tap();
    await pass();
    await table.getByText(/Knight · 2 HP/).waitFor();
    await tap('Lessons', table);
    await tap('Missions');
    await snap('Missions');
    await tap(/The getaway/i);
    await ready();
    await cell(2).tap();
    await table.getByText(/pawn made a lane/).waitFor();
    await cell(7).tap();
    await table.getByText(/diagonally onto/).waitFor();
    await snap('King-run');
    await cell(process.env.FLAT ? 1 : 3).tap();
    await pass();
    await tap('Lessons', table);
    assert.equal(await read(), start);
    if (process.env.FLAT) {
      for (const [width, height] of [
        [320, 640],
        [690, 390],
      ]) {
        await p.setViewportSize({ width, height });
        await tap(/Last bird standing/);
        await ready();
        await snap('Compact-' + width);
        await tap('Lessons', table);
      }
      await p.setViewportSize({ width: 375, height: 796 });
    }
    await tap(/Bread heist/);
    await ready();
    await snap('Heist');
    await cell(12).tap();
    await table.getByText(/Now land the rook/).waitFor();
    await snap('Gap');
    await cell(22).tap();
    await pass();
    await tap('Lessons', table);
    assert.equal(await read(), start);
    await p.setViewportSize({ width: 1280, height: 760 });
    await tap(/District boss/);
    await ready();
    await tap('Wingbeat', table);
    await tap('Show suggested move', table);
    await snap('Boss');
    await tap(/Play c1/, table);
    await table.getByText(/boss stepped/).waitFor();
    await snap('Sidestep');
    await cell(1).tap();
    await pass();
    await snap('Victory');
    await tap('Lessons', table);
    if (process.env.FLAT) {
      // Every remaining guided line, using only the assist and action buttons.
      const lessons = await p.evaluate(async () => {
        const { lessons } = await import('/src/components/Roost/practice.ts');
        return lessons.map(({ title, goal, steps }) => ({
          title,
          mission: !!goal,
          actions: steps.map((s) => s.action),
        }));
      });
      for (const { title, mission, actions } of lessons) {
        if (['Hazard', 'Rescue', 'Shield', 'Bread heist', 'District boss'].includes(title)) continue;
        await tap(mission ? 'Missions' : 'Basics');
        await tap(new RegExp(title));
        await ready();
        for (const action of actions) {
          if (typeof action === 'string')
            await tap(
              { aegis: 'Aegis', pair: 'Pair the cards', wingbeat: 'Wingbeat', pass: 'Pass' }[action],
              table,
            );
          else {
            await tap('Show suggested move', table);
            await tap(/^Play [a-e]/, table);
          }
        }
        await pass();
        if (['Build', 'Chaos', 'Hold the perch'].includes(title)) await snap(title);
        await tap('Lessons', table);
      }
    }
    assert.equal(await read(), start);
    const flat = !!process.env.FLAT;
    console.log('Journal passed', { flat, errors });
    await p.setViewportSize({ width: 375, height: 796 });
    await p.evaluate(async (k) => {
      const { fresh, blank, launch, spec } = await import('/src/components/Roost/campaign.ts');
      const r = fresh('campaign', 0, 0, 2);
      const run = launch({ ...r, phase: 'map' }, { ...spec(r), goal: 'heist' });
      localStorage.setItem(k, JSON.stringify({ version: 2, slots: { campaign: run }, meta: blank() }));
    }, key);
    await p.reload();
    await tap('Continue run');
    const cards = p.locator('button[data-rule]');
    await cards.first().waitFor();
    await snap('Draft');
    const anchor = Date.now();
    const clock = (seconds) => p.clock.setFixedTime(new Date(anchor + seconds * 1000));
    await clock(0);
    await cards.nth(1).tap();
    await clock(5);
    const before = await read();
    await tap('Practice this mission');
    await ready();
    await snap('InDraft');
    await clock(125);
    await cell(12).tap();
    await table.getByText(/Now land the rook/).waitFor();
    await cell(22).tap();
    await pass();
    await tap('Back to draft', table);
    assert.equal(await read(), before);
    await clock(128);
    await cards.nth(0).tap();
    const elapsed = (s) => JSON.parse(s).slots.campaign.elapsed;
    assert.equal(elapsed(await read()) - elapsed(before), 8, 'preserve 5s before and 3s after practice');
    await cards.nth(2).tap();
    await snap('DraftPicked');
    const covered = () =>
      p.evaluate(() => {
        const draft = document.querySelector('[data-phase=draft]');
        return (
          draft.querySelectorAll('[data-rule]')[4].getBoundingClientRect().bottom >
          draft.querySelector('footer').getBoundingClientRect().top
        );
      });
    assert.equal(await covered(), false, 'fifth card visible at 375 × 796');
    await p.setViewportSize({ width: 320, height: 640 });
    await p.locator('[data-phase="draft"]').evaluate((el) => (el.scrollTop = el.scrollHeight));
    assert.equal(await covered(), false, 'fifth card visible after scroll');
    await snap('DraftScroll');
    await tap(/Lock hand/);
    await p.locator('[data-phase="fight"]').waitFor();
    assert.equal(JSON.parse(await read()).slots.campaign.battle.rules.length, 3);
    assert.deepEqual(errors, []);
    console.log('Draft test passed');
  } catch (err) {
    console.log('page errors', errors);
    console.log((await p.locator('body').innerText()).slice(-700));
    await snap('Failure');
    throw err;
  } finally {
    await browser.close();
  }
})();
