import { describe, expect, it } from 'vitest';
import { holdResultMoment, MODAL_ATTRIBUTES, modalOpen, OPEN_MODAL_SELECTOR, popupWhenFree, resultMomentHeld, subscribeResultMoment } from './resultHold';

describe('the end-of-match hold on popups', () => {
  it('is held while the splash or the card entrance holds it, and free after both let go', () => {
    expect(resultMomentHeld()).toBe(false);
    const splash = holdResultMoment();
    const card = holdResultMoment();
    expect(resultMomentHeld()).toBe(true);
    splash();
    expect(resultMomentHeld()).toBe(true);
    card();
    expect(resultMomentHeld()).toBe(false);
  });

  it('ignores a second release, so a skip and an unmount never free another hold', () => {
    const other = holdResultMoment();
    const release = holdResultMoment();
    release();
    release();
    expect(resultMomentHeld()).toBe(true);
    other();
    expect(resultMomentHeld()).toBe(false);
  });

  it('tells listeners when the hold starts and ends', () => {
    let calls = 0;
    const stop = subscribeResultMoment(() => { calls += 1; });
    const release = holdResultMoment();
    release();
    stop();
    expect(calls).toBe(2);
  });

  it('keeps an unlocked achievement waiting during the moment, then shows it', () => {
    expect(popupWhenFree('ach_first_flight', true)).toBeNull();
    expect(popupWhenFree('ach_first_flight', false)).toBe('ach_first_flight');
    expect(popupWhenFree(undefined, false)).toBeNull();
    // A popup already on screen when the hold starts stays, so it doesn't vanish and replay.
    expect(popupWhenFree('ach_first_flight', true, 'ach_first_flight')).toBe('ach_first_flight');
    expect(popupWhenFree('ach_next', true, 'ach_first_flight')).toBeNull();
  });
});

describe('the level-up badge holds the popups until its sparkle ends', () => {
  it('ends the hold after the card entrance, when the sparkle ends', async () => {
    const { LEVEL_BADGE_END_MS, LEVEL_SPARKLE_AT_MS, LEVEL_SPARKLE_MS } = await import('./LevelBadge');
    const { REVEAL_MS } = await import('./reveal');
    // The same numbers as .levelBadgeDrop .levelSparkle in GameStatus.module.css.
    expect(LEVEL_SPARKLE_AT_MS).toBe(1300);
    expect(LEVEL_SPARKLE_MS).toBe(420);
    expect(LEVEL_BADGE_END_MS).toBe(LEVEL_SPARKLE_AT_MS + LEVEL_SPARKLE_MS);
    expect(LEVEL_BADGE_END_MS).toBeGreaterThan(REVEAL_MS);
  });
});

describe('the line under "Level N!"', () => {
  it('rises in after the badge lands and is done before the badge holds the popups no longer', async () => {
    const { LEVEL_BADGE_AT_MS, LEVEL_BADGE_MS, LEVEL_NOTE_AT_MS, LEVEL_NOTE_MS, LEVEL_BADGE_END_MS } = await import('./LevelBadge');
    // The same numbers as .levelBadgeDrop .levelBadgeNote in GameStatus.module.css.
    expect(LEVEL_NOTE_AT_MS).toBe(1400);
    expect(LEVEL_NOTE_MS).toBe(200);
    expect(LEVEL_NOTE_AT_MS).toBeGreaterThanOrEqual(LEVEL_BADGE_AT_MS + LEVEL_BADGE_MS - 20);
    expect(LEVEL_NOTE_AT_MS + LEVEL_NOTE_MS).toBeLessThanOrEqual(LEVEL_BADGE_END_MS);
  });
});

describe('popups and open dialogs (#1294)', () => {
  it('shows no popup while a modal dialog is open, not even one already up', () => {
    expect(popupWhenFree('first-crumb', false, null, true)).toBeNull();
    expect(popupWhenFree('first-crumb', true, 'first-crumb', true)).toBeNull();
  });

  it('brings the popup back once the dialog closes', () => {
    expect(popupWhenFree('first-crumb', false, null, false)).toBe('first-crumb');
  });

  it('sees a dialog only when something open is aria-modal', () => {
    expect(modalOpen({ querySelector: (s: string) => (s === OPEN_MODAL_SELECTOR ? ({} as Element) : null) })).toBe(true);
    expect(modalOpen({ querySelector: () => null })).toBe(false);
  });

  it("does not count the park's closed More sheet, which stays mounted but hidden", () => {
    // ParkMenu.test.tsx pins that the closed sheet is aria-modal and hidden.
    expect(OPEN_MODAL_SELECTOR).toContain(':not([hidden])');
    expect(MODAL_ATTRIBUTES).toContain('hidden');
  });
});
