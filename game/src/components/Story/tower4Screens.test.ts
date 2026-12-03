import { describe, expect, it } from 'vitest';
import { openTowers } from './StoryScreen';

describe('Tower 4 screens', () => {
  it('Tower 4 opens after a Tower 3 clear, and only in order', () => {
    expect(openTowers([])).toEqual([1]);
    expect(openTowers([1, 2])).toEqual([1, 2, 3]);
    expect(openTowers([1, 2, 3])).toEqual([1, 2, 3, 4]);
    expect(openTowers([1, 3])).toEqual([1, 2]);
  });
});
