import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../../gameCoreLite';
import { trackerRows } from './AchievementTracker';

describe('achievement tracker', () => {
  it('shows every locked pin, secret ones as ??? with no bar', () => {
    const progress = { ...emptyProgress(), counters: { ach_ten_games: 4 } };
    const rows = trackerRows(['ach_ten_games', 'ach_flawless_feathers', 'ach_knightmare'], progress);
    expect(rows.map(row => [row.def.id, row.name, row.goal])).toEqual([
      ['ach_ten_games', 'Seasoned Forager', { current: 4, goal: 10 }],
      ['ach_flawless_feathers', 'Flawless Feathers', null],
      ['ach_knightmare', '???', null],
    ]);
  });

  it('drops unlocked and unknown pins', () => {
    const progress = { ...emptyProgress(), unlocked: { ach_knightmare: '2026-11-29' } };
    expect(trackerRows(['ach_knightmare', 'nope'], progress)).toEqual([]);
  });
});
