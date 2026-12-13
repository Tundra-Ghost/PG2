import { describe, expect, it } from 'vitest';
import { flockFor } from './FlockSweep';

describe('flock sweep', () => {
  it('flies only on the way back to the park', () => {
    expect(flockFor('puzzles', 'menu')).toBe(true);
    expect(flockFor('scrapbook', 'menu')).toBe(true);
    expect(flockFor('menu', 'puzzles')).toBe(false);
    expect(flockFor('puzzles', 'replays')).toBe(false);
  });

  it('never after a match, or on closing Settings over the park', () => {
    expect(flockFor('game', 'menu')).toBe(false);
    expect(flockFor('online', 'menu')).toBe(false);
    expect(flockFor('replay', 'menu')).toBe(false);
    expect(flockFor('settings', 'menu')).toBe(false);
  });
});
