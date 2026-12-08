import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import type { Color, GameState, Square } from '../engine/types';
import { chessEngine } from '../engine/ChessEngine';
import { withRelics } from '../engine/relics';
import { MODIFIER_IDS } from '../modifiers/ids';
import { MINE_QUIRKS } from '../modifiers/definitions/minesweeper';
import { HATOFUL_QUIRKS } from '../modifiers/definitions/hatoful-gambit';
import { CLOAK_QUIRKS } from '../modifiers/definitions/invisibility-cloak';
import { flagItMove, tailorsChoicePick } from './quirkBot';
import { playBalanceGame } from './harness';

function start(cardId: string, color: Color, relics: string[], seed = 7): GameState {
  let state = chessEngine.getInitialState();
  state.prngSeed = seed;
  state.prngState = seed;
  state = withRelics(state, { [color]: relics });
  return chessEngine.beginTurn(chessEngine.activateDraftModifiers(state, [{ id: cardId, sourceColor: color }]));
}

function withMines(state: GameState, mines: Square[], clues: { square: Square; count: number }[]): GameState {
  const pieceId = [...state.pieces.values()].find(p => p.color === 'white' && p.type === 'pawn')!.id;
  return { ...state, modifierState: { ...state.modifierState, [MODIFIER_IDS.minesweeper]: { mines, clues: clues.map(c => ({ ...c, pieceId })) } } };
}

describe('Quirk bot (harness only)', () => {
  it('Flag It: flags the square a clue points at, and only with the Quirk', () => {
    const base = start(MODIFIER_IDS.minesweeper, 'white', [MINE_QUIRKS.flagIt]);
    // A "1" on a4: the "0" on a5 clears b4 and b5, so the mine is on a3 or b3 (1 in 2). Ties go to the first square.
    const state = withMines(base, ['a3'], [{ square: 'a4', count: 1 }, { square: 'a5', count: 0 }]);
    const move = flagItMove(state, 'white', null);
    expect(move).toMatchObject({ to: 'a3', ability: MODIFIER_IDS.minesweeper, playerColor: 'white' });
    expect(chessEngine.validateMove(state, move!).valid).toBe(true);
    const after = chessEngine.applyMove(state, move!);
    expect(after.eventHistory[after.eventHistory.length - 1]?.message).toContain('A mine was there');
    // No Quirk, no flag. No clue with a number, no flag. Never instead of a capture.
    const plain = withMines(start(MODIFIER_IDS.minesweeper, 'white', []), ['a3'], [{ square: 'a4', count: 1 }, { square: 'a5', count: 0 }]);
    expect(flagItMove(plain, 'white', null)).toBeNull();
    expect(flagItMove(withMines(base, ['a3'], [{ square: 'a4', count: 0 }]), 'white', null)).toBeNull();
    // A "1" with five open squares round it is too unsure (1 in 5).
    expect(flagItMove(withMines(base, ['a3'], [{ square: 'a4', count: 1 }]), 'white', null)).toBeNull();
    const enemy = [...state.pieces.values()].find(p => p.color === 'black')!;
    expect(flagItMove(state, 'white', { from: 'a2', to: enemy.square, playerColor: 'white' })).toBeNull();
    // En passant lands on an empty square but is still a capture.
    expect(flagItMove(state, 'white', { from: 'e2', to: 'd3', playerColor: 'white' })).toBeNull();
    expect(flagItMove(state, 'white', { from: 'e2', to: 'e3', playerColor: 'white' })).not.toBeNull();
  });

  it("Tailor's Choice: picks a bishop, king side first, and the cloak goes on it", () => {
    const state = start(MODIFIER_IDS.invisibilityCloak, 'white', [CLOAK_QUIRKS.tailorsChoice]);
    expect(tailorsChoicePick(state, 'white')).toBe('f1');
    expect(tailorsChoicePick(start(MODIFIER_IDS.invisibilityCloak, 'white', []), 'white')).toBeNull();
  });

  it('plays the Quirks in harness games, the same way for the same seed', () => {
    const opts = { bot: 'chick' as const, maxPlies: 80, quirkBot: true };
    const tailor = playBalanceGame([MODIFIER_IDS.invisibilityCloak], 'black', 3, { ...opts, relics: [CLOAK_QUIRKS.tailorsChoice] });
    expect(tailor.quirkUses).toBe(1);
    let carrierUses = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const game = playBalanceGame([MODIFIER_IDS.hatofulGambit], 'white', seed, { ...opts, relics: [HATOFUL_QUIRKS.carrierPigeon] });
      expect(game).toEqual(playBalanceGame([MODIFIER_IDS.hatofulGambit], 'white', seed, { ...opts, relics: [HATOFUL_QUIRKS.carrierPigeon] }));
      carrierUses += game.quirkUses;
    }
    expect(carrierUses).toBeGreaterThan(0);
    // Without quirkBot the side never chooses.
    expect(playBalanceGame([MODIFIER_IDS.hatofulGambit], 'white', 1, { ...opts, quirkBot: false, relics: [HATOFUL_QUIRKS.carrierPigeon] }).quirkUses).toBe(0);
  });
});
