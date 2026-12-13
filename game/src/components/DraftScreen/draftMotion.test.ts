import { describe, expect, it } from 'vitest';
import { BEAT_MS, changeDirection, removedIds } from './draftMotion';
import { withLeaving } from './PointsMeter';

const block = (id: string) => ({ id, pct: 10, category: 'A' as const });

describe('draft screen beats', () => {
  it('ticks the picks count up or down, never on load', () => {
    expect(changeDirection(null, 2)).toBeNull();
    expect(changeDirection(2, 2)).toBeNull();
    expect(changeDirection(2, 3)).toBe('up');
    expect(changeDirection(3, 2)).toBe('down');
  });

  it('finds the picks just taken back', () => {
    expect(removedIds(['a', 'b', 'c'], ['a', 'c'])).toEqual(['b']);
    expect(removedIds(['a'], ['a', 'b'])).toEqual([]);
  });

  it('puts a removed meter block back where it was, to shrink away', () => {
    const shown = withLeaving([block('a'), block('b'), block('c')], [block('a'), block('c')], new Set(['b']));
    expect(shown.map(b => `${b.id}${'leaving' in b ? '-' : ''}`)).toEqual(['a', 'b-', 'c']);
  });

  it('keeps each beat\'s class on for one short beat (the CSS beats are 200 to 240 ms)', () => {
    expect(BEAT_MS).toBeLessThanOrEqual(300);
  });
});
