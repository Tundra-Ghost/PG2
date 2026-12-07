import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { chessEngine } from '../engine/ChessEngine';
import { seededRandom } from '../engine/prng';
import { seatToMove } from '../engine/seats';
import { startTwoVsOneGame } from '../modes/twoVsOneSetup';
import { formatTwoVsOneReport, getFriendBotMove, harnessBotMove, isTwoVsOneFlagged, playTwoVsOneGame, randomTeamDraft, runTwoVsOneBalance, spendTwoVsOneGrants } from './twoVsOne';
import { cardCost } from './harness';
import { TWO_VS_ONE_READY } from '../draft/rules';
import { STANDARD_LIMITS, TWO_VS_ONE_BOT_LIMITS } from '../draft/rules';
import { ALL_MODIFIERS } from '../modifiers/data';
import { createTwoVsOneState } from '../modes/twoVsOneSetup';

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

  it('tuning: a start row override changes only that rank, and "." is empty', () => {
    const state = createTwoVsOneState(1, { 8: 'RNB.BNKNB.N.' });
    const blackQueens = [...state.pieces.values()].filter(p => p.color === 'black' && p.type === 'queen');
    const blackRooks = [...state.pieces.values()].filter(p => p.color === 'black' && p.type === 'rook');
    expect(blackQueens).toHaveLength(0);
    expect(blackRooks).toHaveLength(1);
    expect(createTwoVsOneState(1).pieces.size).toBe(47);
    expect(state.pieces.size).toBe(45);
  });

  it('tuning: a random team draft keeps the card under test, stays in budget and restores the real budgets', () => {
    const cost = (ids: string[]) => ids.reduce((sum, id) => sum + (ALL_MODIFIERS.find(c => c.id === id)?.cost ?? 0), 0);
    const picks = randomTeamDraft({ A: [MODIFIER_IDS.crabRave], B: [], bot: [] }, { friend: 4, bot: 6 }, seededRandom(3));
    expect(picks.A).toContain(MODIFIER_IDS.crabRave);
    expect(cost(picks.B)).toBeLessThanOrEqual(4);
    expect(cost(picks.bot)).toBeLessThanOrEqual(6);
    expect(picks.bot.length).toBeGreaterThan(0);
    expect(STANDARD_LIMITS.budget).toBe(8);
    expect(TWO_VS_ONE_BOT_LIMITS.budget).toBe(12);
  });

  it('tuning: a seat whose seeded card leaves it no pick is done, and the others still draft', () => {
    // Elephant In The Room costs 3: with a friend budget of 3, A has nothing left to pick at the start.
    const picks = randomTeamDraft({ A: ['MOD-E014'], B: [], bot: [] }, { friend: 3, bot: 12 }, seededRandom(3));
    expect(picks.A[0]).toBe('MOD-E014');
    expect(picks.bot.length).toBeGreaterThan(0);
  });

  it('tuning: the bot can search a different depth from the friends', () => {
    let differs = false;
    for (let seed = 1; seed <= 5 && !differs; seed++) {
      const same = playTwoVsOneGame({ A: [], B: [], bot: [] }, seed, { maxPlies: 60, depth: 1 });
      const deeper = playTwoVsOneGame({ A: [], B: [], bot: [] }, seed, { maxPlies: 60, depth: 1, botDepth: 2 });
      differs = JSON.stringify(same) !== JSON.stringify(deeper);
    }
    expect(differs).toBe(true);
    // The bot's depth 2 includes a capture search, so allow for a slow CI machine.
  }, 30_000);

  it('tuning: a game with random drafts plays to a result', () => {
    const game = playTwoVsOneGame({ A: [], B: [], bot: [] }, 2, { maxPlies: 40, draftBudgets: { friend: 8, bot: 12 } });
    expect(['team', 'bot', 'draw']).toContain(game.outcome);
  });

  it('spends a curse\'s granted points on legal 2v1 cards for the seat that drafted it', () => {
    for (const seat of ['A', 'bot'] as const) {
      for (let seed = 1; seed <= 10; seed++) {
        const picks = { A: [] as string[], B: [] as string[], bot: [] as string[] };
        picks[seat] = [MODIFIER_IDS.elephantInTheRoom];
        const out = spendTwoVsOneGrants(picks, seededRandom(seed));
        const bought = out[seat].slice(1);
        expect(out[seat][0]).toBe(MODIFIER_IDS.elephantInTheRoom);
        expect(bought.length).toBeGreaterThan(0);
        expect(bought.reduce((sum, id) => sum + cardCost(id), 0)).toBeLessThanOrEqual(3);
        expect(bought.every(id => TWO_VS_ONE_READY.includes(id) && cardCost(id) > 0)).toBe(true);
        // The other seats are untouched, and the input is not changed.
        for (const other of (['A', 'B', 'bot'] as const).filter(s => s !== seat)) expect(out[other]).toEqual([]);
        expect(picks[seat]).toEqual([MODIFIER_IDS.elephantInTheRoom]);
      }
    }
    const none = { A: [MODIFIER_IDS.crabRave], B: [], bot: [] };
    expect(spendTwoVsOneGrants(none, seededRandom(1))).toEqual(none);
  });
});
