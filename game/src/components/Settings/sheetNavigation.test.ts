import { describe, expect, it } from 'vitest';
import { nextTab } from './sheetNavigation';

describe('Settings tab navigation', () => {
  it('stays in the same column on the phone grid', () => {
    for (let i = 0; i < 6; i++) {
      expect(nextTab('ArrowUp', i, 6, 3)).toBe((i + 3) % 6);
      expect(nextTab('ArrowDown', i, 6, 3)).toBe((i + 3) % 6);
    }
  });

  it('moves by one in either a single column or a single scrolling row', () => {
    for (const columns of [1, 6]) {
      expect(nextTab('ArrowUp', 0, 6, columns)).toBe(5);
      expect(nextTab('ArrowDown', 5, 6, columns)).toBe(0);
    }
  });

  it('keeps reading order, wrap and endpoints in both orientations', () => {
    for (const columns of [1, 3, 6]) {
      expect(nextTab('ArrowLeft', 0, 6, columns)).toBe(5);
      expect(nextTab('ArrowRight', 2, 6, columns)).toBe(3);
      expect(nextTab('Home', 4, 6, columns)).toBe(0);
      expect(nextTab('End', 4, 6, columns)).toBe(5);
      expect(nextTab('Escape', 4, 6, columns)).toBeNull();
    }
  });
});
