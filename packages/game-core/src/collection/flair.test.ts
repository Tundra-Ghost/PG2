import { describe, expect, it } from 'vitest';
import { masteryFlair } from './flair';

describe('Mastery flair', () => {
  it('bronze at 2, silver at 4, gold and a title at 5', () => {
    expect(masteryFlair('MOD-A002', 1)).toEqual({ level: 1, frame: null, title: null });
    expect(masteryFlair('MOD-A002', 2).frame).toBe('bronze');
    expect(masteryFlair('MOD-A002', 4).frame).toBe('silver');
    expect(masteryFlair('MOD-A002', 5)).toEqual({ level: 5, frame: 'gold', title: 'Lava Lord' });
    expect(masteryFlair('MOD-B002', 5).title).toMatch(/^Master of /);
  });
});
