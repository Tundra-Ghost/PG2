import { describe, expect, it } from 'vitest';
import { parkScreenShowing } from './onParkScreen';

describe('parkScreenShowing', () => {
  it('is true on a park menu screen or the Park', () => {
    expect(parkScreenShowing({ querySelector: (s: string) => (s.includes('.park-screen') ? ({} as Element) : null) })).toBe(true);
  });
  it('is false when no park screen is mounted (a match, a lesson)', () => {
    expect(parkScreenShowing({ querySelector: () => null })).toBe(false);
  });
});
