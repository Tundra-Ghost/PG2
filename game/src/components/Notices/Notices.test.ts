import { describe, expect, it } from 'vitest';
import { shownChallenges } from './Notices';

const a = { from: 'A', roomId: 'r1' };
const b = { from: 'B', roomId: 'r2' };

describe('shownChallenges', () => {
  it('shows every pending challenge together', () => {
    expect(shownChallenges([a, b], true, [])).toEqual([a, b]);
  });

  it('hides them all after Later, until a new one arrives', () => {
    expect(shownChallenges([a, b], true, ['r1', 'r2'])).toEqual([]);
    expect(shownChallenges([a, b, { from: 'C', roomId: 'r3' }], true, ['r1', 'r2'])).toHaveLength(3);
  });

  it('shows none where challenges would get in the way', () => {
    expect(shownChallenges([a], false, [])).toEqual([]);
  });
});
