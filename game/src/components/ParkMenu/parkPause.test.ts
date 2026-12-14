import { describe, expect, it } from 'vitest';
import { COVER_SELECTOR, parkCovered } from './parkPause';

const doc = (hidden: boolean, cover: boolean) => ({ hidden, querySelector: (s: string) => (s === COVER_SELECTOR && cover ? ({} as Element) : null) });

describe('parkCovered', () => {
  it('holds the park still while the tab is hidden or a dialog covers it', () => {
    expect(parkCovered(doc(true, false))).toBe(true);
    expect(parkCovered(doc(false, true))).toBe(true);
  });
  it('lets it move when the park is in view', () => {
    expect(parkCovered(doc(false, false))).toBe(false);
  });
});
