import { describe, expect, it } from 'vitest';
import { parkScreenShowing, topRowClearance } from './onParkScreen';

describe('parkScreenShowing', () => {
  it('is true on a park menu screen or the Park', () => {
    expect(parkScreenShowing({ querySelector: (s: string) => (s.includes('.park-screen') ? ({} as Element) : null) })).toBe(true);
  });
  it('is false when no park screen is mounted (a match, a lesson)', () => {
    expect(parkScreenShowing({ querySelector: () => null })).toBe(false);
  });
});

describe('topRowClearance', () => {
  const doc = (rects: { top: number; bottom: number }[]) => ({
    querySelectorAll: () => rects.map(r => ({ getBoundingClientRect: () => ({ ...r, width: 44, height: r.bottom - r.top }) })),
  }) as unknown as Document;

  it('starts below the lowest top-row button on a phone', () => {
    expect(topRowClearance(doc([{ top: 30, bottom: 74 }, { top: 32, bottom: 76 }]), 390)).toBe(84);
  });
  it('ignores buttons further down the page', () => {
    expect(topRowClearance(doc([{ top: 400, bottom: 444 }]), 390)).toBeNull();
  });
  it('leaves desktop alone', () => {
    expect(topRowClearance(doc([{ top: 30, bottom: 74 }]), 1440)).toBeNull();
  });
});
