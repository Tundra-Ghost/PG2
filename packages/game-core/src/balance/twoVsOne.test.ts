import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { chessEngine } from '../engine/ChessEngine';
import { seededRandom } from '../engine/prng';
import { seatToMove } from '../engine/seats';
import { startTwoVsOneGame } from '../modes/twoVsOneSetup';
import { formatTwoVsOneReport, getFriendBotMove, harnessBotMove, isTwoVsOneFlagged, playTwoVsOneGame, runTwoVsOneBalance } from './twoVsOne';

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

  it('the bot really searches 2 deep: on some turn its depth-2 move differs from its depth-1 move', () => {
    let state = startTwoVsOneGame({ picks: { A: [], B: [], bot: [] } }, 5);
    const random = seededRandom(11);
    let differs = false;
    for (let ply = 0; ply < 24 && !differs && state.status === 'active'; ply++) {
      if (seatToMove(state) === 'bot') {
        const deep = harnessBotMove(state, seededRandom(1), 2);
        const shallow = harnessBotMove(state, seededRandom(1), 1);
        differs = JSON.stringify(deep) !== JSON.stringify(shallow);
        state = chessEngine.applyMove(state, deep!);
      } else {
        const move = getFriendBotMove(state, random, 1);
        state = move ? chessEngine.applyMove(state, move) : chessEngine.passTurn(state);
      }
    }
    expect(differs).toBe(true);
  });
});
