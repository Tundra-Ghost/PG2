import { describe, expect, it } from 'vitest';
import { parkScreenShowing, screenLoading, topRowClearance } from './onParkScreen';

describe('parkScreenShowing', () => {
  it('is true on a park menu screen or the Park', () => {
    expect(parkScreenShowing({ querySelector: (s: string) => (s.includes('.park-screen') ? ({} as Element) : null) })).toBe(true);
  });
  it('is false when no park screen is mounted (a match, a lesson)', () => {
    expect(parkScreenShowing({ querySelector: () => null })).toBe(false);
  });
});

describe('topRowClearance', () => {
  const doc = (rects: { top: number; bottom: number; left?: number }[]) => ({
    querySelectorAll: () => rects.map(r => ({
      closest: () => null,
      getBoundingClientRect: () => ({ ...r, left: r.left ?? 10, right: (r.left ?? 10) + 44, width: 44, height: r.bottom - r.top }),
    })),
  }) as unknown as Document;

  it('starts below the lowest top-row button on a phone', () => {
    expect(topRowClearance(doc([{ top: 30, bottom: 74 }, { top: 32, bottom: 76 }]), 390)).toBe(84);
  });
  it('ignores buttons further down the page', () => {
    expect(topRowClearance(doc([{ top: 400, bottom: 444 }]), 390)).toBeNull();
  });
  it('on desktop counts only what is in the top-right corner, where the popup sits (#1051)', () => {
    // The title sign and the centre buttons do not push it down; the Discord button does.
    expect(topRowClearance(doc([{ top: 10, bottom: 120, left: 600 }]), 1440)).toBeNull();
    expect(topRowClearance(doc([{ top: 12, bottom: 56, left: 1380 }]), 1440)).toBe(64);
  });
});

describe('screenLoading', () => {
  const page = (has: string[]) => ({ querySelector: (s: string) => (has.some(h => s.includes(h)) ? ({}) as Element : null) });
  it('is true while a loading screen or the Park placeholder shows', () => {
    expect(screenLoading(page(['main', 'aria-busy']))).toBe(true);
    expect(screenLoading(page(['main', 'data-loading-screen']))).toBe(true);
  });
  it('is true before any screen is up, false once one is', () => {
    expect(screenLoading(page([]))).toBe(true);
    expect(screenLoading(page(['main']))).toBe(false);
  });
});
