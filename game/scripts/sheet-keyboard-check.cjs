// Keyboard check for sheets and dialogs. Start the game first (`pnpm dev`), then:
//   node game/scripts/sheet-keyboard-check.cjs            (BASE_URL to test another address)
// Keyboard only, at 360x740. For each sheet it opens with Enter it checks that:
// - focus moves into the sheet;
// - Shift+Tab from the first item, and Tab from the last, never leave it;
// - Escape closes it (where the sheet has a way out);
// - focus comes back to the button that opened it.
// Sheets: the Park menu's More sheet, Settings, a draft card's rules sheet and the draft summary sheet.
// Exits 1 and lists each problem when something fails.
// CI runs it (the menu-layout job in ci.yml).
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const found = [];

/** The focused element: a short name, and the label of the open dialog it is in, if any. */
function where(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    const box = a && a.closest('[role="dialog"], [role="alertdialog"]');
    return {
      name: a ? `${a.tagName}:${(a.getAttribute('aria-label') || a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}` : 'nothing',
      dialog: box ? box.getAttribute('aria-label') || box.getAttribute('aria-labelledby') || 'dialog' : null,
    };
  });
}

/** Polls `check` for up to `ms`, so a slow dev server is not read as a failure. */
async function until(check, want, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await check()) === want) return true;
    await new Promise(r => setTimeout(r, 100));
  }
  return false;
}

/**
 * `open` focuses the opener and presses Enter; `isOpen` says whether the sheet is on screen.
 * `escape` false skips the Escape and focus-return steps.
 */
async function checkSheet(page, label, { open, isOpen, escape = true }) {
  const opener = await open();
  if (!(await until(isOpen, true))) {
    found.push(`${label}: did not open from the keyboard`);
    return;
  }
  const inside = await where(page);
  if (!inside.dialog) found.push(`${label}: focus stayed outside the sheet when it opened (on ${inside.name})`);
  // Shift+Tab past the first item, then Tab all the way round until focus is back where it began.
  const presses = [...Array(3).fill('Shift+Tab'), ...Array(150).fill('Tab')];
  let start = null;
  for (const [i, key] of presses.entries()) {
    await page.keyboard.press(key);
    const now = await where(page);
    if (!now.dialog) {
      found.push(`${label}: ${key} left the sheet (to ${now.name})`);
      break;
    }
    if (i === 3) start = now.name;
    else if (i > 3 && now.name === start) break;
  }
  if (!escape) return;
  await page.keyboard.press('Escape');
  if (!(await until(isOpen, false))) {
    found.push(`${label}: Escape did not close it`);
    return;
  }
  const back = await where(page);
  if (opener && back.name !== opener) found.push(`${label}: focus went to ${back.name}, not back to ${opener}`);
}

/** Focuses `locator`, presses Enter, and returns the focused element's name before the press. */
async function press(page, locator) {
  await locator.focus();
  const name = (await where(page)).name;
  await page.keyboard.press('Enter');
  return name;
}

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  await page.addInitScript(() => {
    try { localStorage.setItem('pg2-tutorial', 'skipped'); } catch { /* storage blocked */ }
  });
  await page.goto(BASE);
  await page.waitForSelector('[aria-label="Park menu"]');
  await page.waitForTimeout(800);

  await checkSheet(page, 'More sheet', {
    open: () => press(page, page.locator('[data-park-more-button]')),
    isOpen: () => page.locator('[data-park-sheet]:not([hidden])').count().then(n => n > 0),
  });

  await checkSheet(page, 'Settings', {
    open: () => press(page, page.locator('[data-settings-gear], [aria-label="Settings"]').first()),
    isOpen: () => page.locator('[data-settings-screen]').count().then(n => n > 0),
  });

  // A draft against the first bot.
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: /^Egg/ }).click();
  await page.getByRole('button', { name: /^The Floor Is Lava/ }).first().waitFor({ timeout: 15000 });
  const noThanks = page.getByRole('button', { name: 'No thanks' });
  if (await noThanks.first().waitFor({ timeout: 1500 }).then(() => true, () => false)) await noThanks.first().click();

  await checkSheet(page, 'Draft card rules sheet', {
    open: () => press(page, page.getByRole('button', { name: /^The Floor Is Lava/ }).first()),
    isOpen: () => page.locator('[aria-labelledby="modifier-detail-title"]').count().then(n => n > 0),
  });

  await checkSheet(page, 'Draft summary sheet', {
    open: () => press(page, page.locator('button[aria-label^="Your draft:"]')),
    isOpen: () => page.locator('[aria-label="Draft summary"]').count().then(n => n > 0),
  });

  await browser.close();
  if (found.length) {
    for (const line of found) console.log(line);
    process.exit(1);
  }
  console.log('Sheets: focus moves in, Tab stays inside, Escape closes and focus comes back, on all 4.');
})();
