// Keyboard only: draft card sheet, summary sheet, More sheet.
const { chromium } = require('playwright');
const OUT = process.env.OUT || '.', TAG = process.env.TAG || '';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
  const where = () => p.evaluate(() => { const a = document.activeElement; const d = a && a.closest('[role="dialog"]'); return { tag: a ? a.tagName + ':' + (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30) : null, inDialog: d ? (d.getAttribute('aria-label') || d.getAttribute('aria-labelledby')) : null }; });
  const result = {};
  await p.goto('http://localhost:5173/'); await p.waitForTimeout(1000);
  try { await p.getByRole('button', { name: 'Skip, let me play' }).click({ timeout: 1500 }); } catch {}
  // More sheet (Park menu)
  const more = p.locator('[data-park-more-button]');
  if (await more.count()) {
    await more.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    result.moreOpen = await where();
    const seen = new Set(); let escaped = false;
    for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); const w = await where(); if (!w.inDialog) escaped = true; seen.add(w.tag); }
    result.moreTabStaysInside = !escaped; result.moreTabStops = seen.size;
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    result.moreAfterEscape = await where();
  }
  // Draft
  await p.getByRole('button', { name: 'Play', exact: true }).click(); await p.waitForTimeout(800);
  await p.getByRole('button', { name: /^Egg/ }).click(); await p.waitForTimeout(1800);
  const nt = p.getByRole('button', { name: 'No thanks' }); if (await nt.count()) await nt.first().click();
  const card = p.locator('button[aria-describedby^="quick-"]').first().locator('xpath=ancestor::*[1]').locator('button').first();
  // Open a card's rules with the keyboard: focus the card's own button, press Enter.
  const opener = p.getByRole('button', { name: /rules|details|^The Floor/i }).first();
  const target = (await opener.count()) ? opener : card;
  await target.focus(); const openerName = (await where()).tag;
  await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  result.detailOpener = openerName;
  result.detailOpen = await where();
  await p.screenshot({ path: `${OUT}/${TAG}detail-open-360x740.png` });
  let escaped = false; const seen = new Set();
  for (let i = 0; i < 30; i++) { await p.keyboard.press(i % 3 === 2 ? 'Shift+Tab' : 'Tab'); const w = await where(); if (!w.inDialog) escaped = true; seen.add(w.tag); }
  result.detailTabStaysInside = !escaped; result.detailTabStops = seen.size;
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  result.detailClosed = (await p.locator('[aria-labelledby="modifier-detail-title"]').count()) === 0;
  result.detailFocusBack = await where();
  // Summary sheet
  const picks = p.locator('button[aria-label^="Your draft:"]');
  await picks.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  result.summaryOpen = await where();
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  result.summaryClosed = (await p.locator('[aria-label="Draft summary"]').count()) === 0;
  result.summaryFocusBack = await where();
  console.log(JSON.stringify(result, null, 1));
  await b.close();
})();
