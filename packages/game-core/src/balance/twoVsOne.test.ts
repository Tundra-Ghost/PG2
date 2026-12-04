import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { formatTwoVsOneReport, isTwoVsOneFlagged, playTwoVsOneGame, runTwoVsOneBalance } from './twoVsOne';

describe('2v1 balance harness', () => {
  it('plays a full game to a result, the same way for the same seed', () => {
    const a = playTwoVsOneGame({ A: [], B: [], bot: [] }, 3, { maxPlies: 400 });
    const b = playTwoVsOneGame({ A: [], B: [], bot: [] }, 3, { maxPlies: 400 });
    expect(['team', 'bot', 'draw']).toContain(a.outcome);
    expect(b).toEqual(a);
  });

  it('a capped game is a draw', () => {
    const game = playTwoVsOneGame({ A: [], B: [], bot: [] }, 3, { maxPlies: 4 });
    expect(game).toEqual({ outcome: 'draw', plies: 4, capped: true });
  });

  it('counts results per card and side, and flags a side above 60%', () => {
    const result = runTwoVsOneBalance(MODIFIER_IDS.crabRave, 'team', { games: 2, maxPlies: 60 });
    expect(result.team + result.bot + result.draws).toBe(2);
    expect(isTwoVsOneFlagged({ ...result, games: 10, team: 7, bot: 3, draws: 0 })).toBe(true);
    expect(isTwoVsOneFlagged({ ...result, games: 10, team: 5, bot: 5, draws: 0 })).toBe(false);
    expect(formatTwoVsOneReport([result], new Map([[MODIFIER_IDS.crabRave, 'Crab Rave']]))).toContain('Crab Rave');
  });
});
