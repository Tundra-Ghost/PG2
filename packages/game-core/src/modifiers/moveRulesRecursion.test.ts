import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import type { GameState } from '../engine/types';
import { MODIFIER_IDS } from './ids';
import { makeEmptyState, makePiece, move } from './testHelpers';

/**
 * Dirt Hut's wall targets ask whether a wall would cut off a King, which
 * validates King moves. A move-rule curse validating a move asks which actions
 * exist, which asks Dirt Hut for its targets again. That used to loop until the
 * stack ran out (found in random 4-card drafts).
 */
function withCards(state: GameState, ids: string[]): GameState {
  return chessEngine.activateDraftModifiers(state, ids.map(id => ({ id, sourceColor: 'white' as const })));
}

describe('move rules and Dirt Hut', () => {
  it('validates a move without looping when a move-rule curse and Dirt Hut are both on', () => {
    const base = makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('pawn', 'white', 'd4'),
      makePiece('king', 'black', 'e8'),
      makePiece('pawn', 'black', 'e5'),
    ]);
    const state = chessEngine.beginTurn(withCards(base, [MODIFIER_IDS.dirtHut, MODIFIER_IDS.peerPressure]));
    // Peer Pressure: a pawn can capture (d4xe5), so a rook move is refused, not a crash.
    expect(chessEngine.validateMove(state, move('a1', 'a2', 'white')).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('d4', 'e5', 'white')).valid).toBe(true);
    // The wall is still offered, and never where it would trap a King.
    expect(chessEngine.validateMove(state, move('a1', 'a2', 'white', { ability: MODIFIER_IDS.dirtHut })).valid).toBe(false);
  });

  it('plays on with every move-rule curse next to Dirt Hut', () => {
    for (const curse of [MODIFIER_IDS.peerPressure, MODIFIER_IDS.rollForInitiative, MODIFIER_IDS.mainCharacterSyndrome, MODIFIER_IDS.caseOfTheMondays]) {
      let state = chessEngine.getInitialState();
      state = chessEngine.beginTurn(withCards(state, [MODIFIER_IDS.dirtHut, curse]));
      for (let ply = 0; ply < 12 && state.status === 'active'; ply++) {
        const piece = [...state.pieces.values()].filter(p => p.color === state.turn).sort((a, b) => a.square.localeCompare(b.square))
          .find(p => chessEngine.getLegalMoves(state, p.square).some(to => chessEngine.validateMove(state, move(p.square, to, state.turn)).valid));
        if (!piece) break;
        const to = chessEngine.getLegalMoves(state, piece.square).find(t => chessEngine.validateMove(state, move(piece.square, t, state.turn)).valid)!;
        state = chessEngine.applyMove(state, move(piece.square, to, state.turn));
      }
      expect(state.moveHistory.length, curse).toBeGreaterThan(0);
    }
  });
});
