import { describe, expect, it } from 'vitest';
import { opensFit, scrollTargetIndex } from './scrollToNext';

const node = (disabled: boolean, current = false) => ({ disabled, current });

describe('scrollTargetIndex', () => {
  it('picks where you stand, so the next floor shows just above it', () => {
    expect(scrollTargetIndex([node(true), node(true), node(false), node(false), node(true, true)])).toBe(4);
  });

  it('picks the first node you can go to before floor 1 (nothing to stand on)', () => {
    expect(scrollTargetIndex([node(true), node(true), node(false), node(false), node(true)])).toBe(2);
  });

  it('falls back to where you stand when nothing is open', () => {
    expect(scrollTargetIndex([node(true), node(true, true), node(true)])).toBe(1);
  });

  it('returns null for an empty map', () => {
    expect(scrollTargetIndex([])).toBeNull();
    expect(scrollTargetIndex([node(true), node(true)])).toBeNull();
  });
});

describe('opensFit', () => {
  it('fits the next floor with where you stand on a phone', () => {
    expect(opensFit({ top: 900 }, { bottom: 1150 }, 640)).toBe(true);
  });
  it('does not fit a skip ahead two floors up on a short phone', () => {
    expect(opensFit({ top: 400 }, { bottom: 1150 }, 640)).toBe(false);
  });
});
