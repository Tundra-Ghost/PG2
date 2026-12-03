import { describe, expect, it } from 'vitest';
import { scrollTargetIndex } from './scrollToNext';

const node = (disabled: boolean, current = false) => ({ disabled, current });

describe('scrollTargetIndex', () => {
  it('picks the first node you can go to', () => {
    expect(scrollTargetIndex([node(true), node(true), node(false), node(false), node(true, true)])).toBe(2);
  });

  it('falls back to where you stand when nothing is open', () => {
    expect(scrollTargetIndex([node(true), node(true, true), node(true)])).toBe(1);
  });

  it('returns null for an empty map', () => {
    expect(scrollTargetIndex([])).toBeNull();
    expect(scrollTargetIndex([node(true), node(true)])).toBeNull();
  });
});
