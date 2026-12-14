import { describe, expect, it } from 'vitest';
import { holdResultMoment, popupWhenFree, resultMomentHeld, subscribeResultMoment } from './resultHold';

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
  });
});
