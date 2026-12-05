import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState, Square } from '../../engine/types';
import { applyReplayAction, startReplayState } from '../../replay/replay';
import { getPigeonBotMove } from '../../engine/bot';
import { seededRandom } from '../../engine/prng';
import { earlyWarningRounds, MATCH_NAPKINS as N, withNapkins } from '../../engine/napkins';
import { makeEmptyState, makePiece } from '../../modifiers/testHelpers';
import { FULL_ROUND, getHouseState, registerHouseRule, timedHouseRule } from './framework';

/** A test-only House Rule: walls off the square ahead of a Viktor pawn for 2 plies. */
const ID = 'house:test-early-warning';
registerHouseRule(timedHouseRule({
  id: ID,
  on: 'viktor',
  maxUses: 2,
  lasts: 2,
  plan(state, _s, enemy) {
    const pawn = [...state.pieces.values()].find(p => p.color !== enemy && p.type === 'pawn');
    if (!pawn) return null;
    const up = `${pawn.square[0]}${Number(pawn.square[1]) + 1}` as Square;
    return state.pieces.has(up) ? null : { squares: [up], pieceIds: [] };
  },
  announceLine: (_s, plan) => `Wall on ${plan.squares[0]}.`,
  start: next => ({ line: 'Wall.' }),
}));

const nap = (state: GameState, id: string, targets: string[] = []) => applyReplayAction(state, { t: 'napkin', id, targets: targets as Square[] });

describe('N11 Early Warning and N12 Tidy Up', () => {
  it('Early Warning: only with a boss or a House Rule; the next House Rule gets a round more, then it is spent', () => {
    expect(nap(withNapkins(startReplayState('x', 1, [], []), 'white'), N.earlyWarning)).toBeNull();
    let state = withNapkins(startReplayState('ew', 3, [], [ID]), 'white');
    state = nap(state, N.earlyWarning)!;
    expect(earlyWarningRounds(state)).toBe(1);
    const random = seededRandom(9);
    const gaps: number[] = [];
    for (let i = 0; i < 40 && state.status === 'active' && gaps.length < 2; i++) {
      const move = getPigeonBotMove(state, state.turn, { depth: 1, timeBudgetMs: Infinity, random });
      if (!move) break;
      const before = getHouseState(state, ID)?.plan;
      state = applyReplayAction(state, { t: 'move', move })!;
      const plan = getHouseState(state, ID)?.plan;
      if (plan && !before) gaps.push(plan.startsAt - plan.announcedAt);
    }
    expect(gaps[0]).toBe(2 * FULL_ROUND);
    expect(earlyWarningRounds(state)).toBe(0);
    if (gaps.length > 1) expect(gaps[1]).toBe(FULL_ROUND);
  }, 30_000);

  it('Tidy Up: removes a Lava square or a card wall; never a boss\'s Lava; never gives check', () => {
    const lava = withNapkins(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')]), 'white');
    lava.tiles.set('d4', { square: 'd4', effects: [{ type: 'lava', turnsRemaining: -1 }] });
    const tidy = nap(lava, N.tidyUp, ['d4'])!;
    expect(tidy.tiles.get('d4')?.effects.some(e => e.type === 'lava') ?? false).toBe(false);
    expect(tidy.turn).toBe('white');
    expect(nap(lava, N.tidyUp, ['e4'])).toBeNull();
    const boss = withNapkins({ ...lava, napkins: undefined }, 'white', { boss: true });
    expect(nap(boss, N.tidyUp, ['d4'])).toBeNull();
    // A wall that shields the black King from a rook: removing it would give check.
    const walled = withNapkins(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'h1'), makePiece('king', 'black', 'h8')]), 'white');
    walled.tiles.set('h4', { square: 'h4', effects: [], isVoid: true, barrier: { kind: 'wall', owner: 'black', until: 99 } });
    expect(nap(walled, N.tidyUp, ['h4'])).toBeNull();
    walled.tiles.set('c4', { square: 'c4', effects: [], isVoid: true, barrier: { kind: 'wall', owner: 'black', until: 99 } });
    const cleared = nap(walled, N.tidyUp, ['c4'])!;
    expect(cleared.tiles.get('c4')?.barrier).toBeUndefined();
    expect(cleared.tiles.get('c4')?.isVoid ?? false).toBe(false);
  });
});
