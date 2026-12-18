// Run against pnpm dev, or set BASE_URL to the URL of a local production build.
// A fresh browser context keeps all writes separate from a player's saves.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const url = process.env.BASE_URL ?? 'http://localhost:5173/';
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await b.newPage({
      viewport: { width: 1360, height: 840 },
      hasTouch: true,
      reducedMotion: 'reduce',
      offline: !!process.env.PORTABLE,
    });
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    if (process.env.PORTABLE)
      await p.route(url, (r) => r.fulfill({ path: process.env.PORTABLE, contentType: 'text/html' }));
    const press = (name) => p.getByRole('button', { name, exact: true }).first().tap();
    const stage = (phase) => p.waitForSelector('[data-phase="' + phase + '"]');
    const current = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('pigeon-chess:roost:1')).slots.campaign);
    const shot = async (label) => {
      if (!process.env.SHOTS) return;
      mkdirSync(process.env.SHOTS, { recursive: true });
      await p.waitForTimeout(950);
      await p.screenshot({ path: process.env.SHOTS + '/' + label + '.jpg', quality: 93 });
    };
    async function draft() {
      await stage('draft');
      const cards = p.locator('[data-rule]');
      assert.equal(await cards.count(), 5);
      const lock = p.getByRole('button', { name: 'Lock hand' });
      assert.ok(await lock.isDisabled());
      for (let i = 0; i < 3; i++) await cards.nth(i).tap();
      assert.equal(await p.locator('[data-rule][aria-pressed=true]').count(), 3);
      await shot(p.viewportSize().width > 600 ? 'Draft' : 'Draft-phone');
      await lock.tap();
      await stage('fight');
    }
    await p.goto(url);
    await p.waitForSelector('[data-park-renderer="three"]');
    await shot('Park');
    await press('Rule the Roost');
    await stage('hub');
    await shot('Captains');
    await press('Start run');
    await stage('intro');
    await shot('The-Crown');
    await press('Next');
    await press('Skip scene');
    await press('Skip scene');
    await stage('map');
    await shot('District');
    await press('Start battle');
    await draft();
    await p.waitForSelector('[data-arena-grid] canvas');
    await shot('Fight');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(700);
    await shot('Phone');
    await press('Active modifiers');
    await press('Back to fight');
    await press('Battle log and rules');
    const beforePractice = (await current()).battle;
    assert.equal(beforePractice.spec.material, true);
    const lab = p.locator('details').filter({ has: p.getByText(/Try a strike/) }).last();
    await p.getByText(/Try a strike/).tap();
    await press('Strike for 6');
    assert.match(await lab.innerText(), /3 \/ 9 HP/);
    await press('Chain · 3');
    assert.match(await lab.innerText(), /Blast finished/);
    await press('Reset practice');
    await p.getByLabel('Attacker', { exact: true }).selectOption('rook');
    await press('Strike for 7');
    await press('Blast · 2');
    assert.match(await lab.innerText(), /0 \/ 9 HP/);
    assert.deepEqual((await current()).battle, beforePractice);
    await p.getByText(/Try a strike/).tap();
    await p.getByText(/Try a turn/).tap();
    await press('Pass in demo');
    await shot('Guide');
    await press('Close guide');
    await press('Aegis · Shield the flock.');
    assert.equal((await current()).hand.length, 0);
    await p
      .getByRole('button', { name: /Wingbeat/ })
      .first()
      .tap();
    const ally = p.locator('[data-square][aria-label*="Your"][aria-label*="available"]').first();
    await ally.tap();
    assert.equal((await current()).battle.power, 0);
    await p.locator('[data-square][aria-label*="Your"][aria-label*="knight"]').first().tap();
    const move = p.locator('[data-square][aria-label*="available"]').first();
    const beforePreview = (await current()).battle.seq;
    await press('Preview');
    await move.tap();
    await p.getByText(/again to play/).first().waitFor();
    assert.equal((await current()).battle.seq, beforePreview);
    await shot('Preview');
    await move.tap();
    const before = await current();
    assert.ok(before.battle.seq >= 3);
    await press('Run menu');
    await stage('hub');
    await press('Daily run');
    await press('Start run');
    await stage('intro');
    await press('Run menu');
    await press('Rule the Roost');
    await press('Continue run');
    await stage('fight');
    assert.deepEqual((await current()).battle, before.battle);
    await press('Pass');
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('pigeon-chess:roost:1')).slots.campaign.battle.turn === 2,
    );
    await press('Your flock');
    await press('Done');
    await press('Run menu');
    await press('Sandbox');
    await press('The Lunatic');
    await p
      .locator('label')
      .filter({ hasText: /^District/ })
      .locator('select')
      .selectOption('5');
    await p
      .locator('label')
      .filter({ hasText: /^Objective/ })
      .locator('select')
      .selectOption('boss');
    await press('Test this build');
    await draft();
    await p.waitForSelector('[data-arena-grid] canvas');
    await p.setViewportSize({ width: 1360, height: 840 });
    await shot('Crown-Heights');
    const blast = p.getByRole('button', { name: /^Thunderclap/ });
    assert.ok(
      await blast.evaluate((button) => button.scrollWidth <= button.clientWidth + 1),
      'Thunderclap card label must fit inside the button',
    );
    assert.ok(await p.getByText('The Black Crown', { exact: false }).count());
    for (let i = 0; i < 8; i++) {
      const loss = p.locator('[data-loss="true"]');
      if (await loss.count()) break;
      await press('Pass');
      await p.getByRole('button', { name: 'Pass', exact: true }).evaluate(async (btn) => {
        for (let j = 0; j < 120 && btn.disabled && btn.isConnected; j++)
          await new Promise((resolve) => setTimeout(resolve, 75));
      });
      if (!(await p.locator('[data-phase="fight"]').count())) break;
    }
    if (await p.locator('[data-loss="true"]').count()) {
      await p.locator('button[data-loss="true"]').tap();
      await p.getByRole('heading', { name: /Why your .* fell|pieces lost/ }).waitFor();
      await shot('Loss');
      await press('Full battle log');
      await p
        .getByText(/Battle recap/)
        .first()
        .waitFor();
      await shot('Recap');
      await press('Close guide');
    }
    assert.deepEqual(errors, []);
    console.log(
      'Rule the Roost passed park, captain, map, card, power, movement, resume, daily, reply, flock and sandbox boss checks.',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
