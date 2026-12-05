import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import type { GameState } from '../engine/types';
import { MODIFIER_IDS } from './ids';
import { getCrownOrders } from './definitions/heavy-is-the-crown';
import { makeEmptyState, makePiece, move } from './testHelpers';

const ID = MODIFIER_IDS.heavyIsTheCrown;

function cursed(pieces: Parameters<typeof makeEmptyState>[0]): GameState {
  const state = makeEmptyState(pieces);
  state.activeModifiers = [{ id: ID, name: 'Heavy Is The Crown', activeFor: 'both', sourceColor: 'white' }];
  return state;
}

describe('Heavy Is The Crown', () => {
  it('blocks a plain King move, then allows it after an order', () => {
    let state = cursed([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('pawn', 'black', 'a7')]);
    expect(chessEngine.validateMove(state, move('e1', 'e2', 'white')).valid).toBe(false);

    state = chessEngine.applyMove(state, move('e1', 'e2', 'white', { ability: ID }));
    expect(state.pieces.get('e1')?.type).toBe('king');
    expect(getCrownOrders(state).get('e2')).toBe('white');
    expect(state.turn).toBe('black');

    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    expect(chessEngine.validateMove(state, move('e1', 'd2', 'white')).valid).toBe(false);
    state = chessEngine.applyMove(state, move('e1', 'e2', 'white'));
    expect(state.pieces.get('e2')?.type).toBe('king');
    expect(getCrownOrders(state).size).toBe(0);
  });

  it('cannot order again on the very next turn (cooldown 0 still waits one turn)', () => {
    let state = cursed([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('pawn', 'black', 'a7')]);
    state = chessEngine.applyMove(state, move('e1', 'e2', 'white', { ability: ID }));
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    expect(chessEngine.validateMove(state, move('e1', 'd1', 'white', { ability: ID })).valid).toBe(false);
  });

  it('only weighs on the owner', () => {
    const state = cursed([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')]);
    state.turn = 'black';
    expect(chessEngine.validateMove(state, move('e8', 'e7', 'black')).valid).toBe(true);
  });

  it('lets a checked King move freely', () => {
    const state = cursed([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'e7')]);
    expect(chessEngine.validateMove(state, move('e1', 'd1', 'white')).valid).toBe(true);
  });

  it('drops the order when the King is put in check, even if the check is blocked', () => {
    let state = cursed([
      makePiece('king', 'white', 'e1'),
      makePiece('bishop', 'white', 'c1'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a8'),
    ]);
    state = chessEngine.applyMove(state, move('e1', 'f1', 'white', { ability: ID }));
    expect(getCrownOrders(state).get('f1')).toBe('white');
    // The rook checks along the e-file: the order is dropped at the start of White's turn.
    state = chessEngine.applyMove(state, move('a8', 'e8', 'black'));
    expect(getCrownOrders(state).size).toBe(0);
    expect(state.eventHistory.some(event => event.modifierId === ID && /order is dropped/.test(event.message))).toBe(true);
    // Blocked with the bishop: no order comes back, so the King needs a new one.
    state = chessEngine.applyMove(state, move('c1', 'e3', 'white'));
    state = chessEngine.applyMove(state, move('h8', 'g8', 'black'));
    expect(getCrownOrders(state).size).toBe(0);
    expect(chessEngine.validateMove(state, move('e1', 'f1', 'white')).valid).toBe(false);
  });

  it('drops the order when the check is answered by a capture, or arrives after turn start', () => {
    let state = cursed([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'a2'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a8'),
    ]);
    state = chessEngine.applyMove(state, move('e1', 'f1', 'white', { ability: ID }));
    state = chessEngine.applyMove(state, move('a8', 'e8', 'black'));
    // Capture the checker: still no order.
    state = chessEngine.applyMove(state, move('a2', 'a8', 'white'));
    expect(getCrownOrders(state).size).toBe(0);
    // A check the turn-start hook did not see is caught just before the move.
    let late = cursed([makePiece('king', 'white', 'e1'), makePiece('bishop', 'white', 'c1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'e8')]);
    late.modifierState = { [ID]: { white: { kingId: late.pieces.get('e1')!.id, to: 'f1' } } };
    late = chessEngine.applyMove(late, move('c1', 'e3', 'white'));
    expect(getCrownOrders(late).size).toBe(0);
  });

  it('2v1: only the ordered King being in check drops the order', async () => {
    const { withTwoVsOneSeats } = await import('../engine/seats');
    let state = cursed([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'white', 'h1'),
      makePiece('king', 'black', 'e8'),
      makePiece('rook', 'black', 'h7'),
    ]);
    state = withTwoVsOneSeats(state);
    const aKing = [...state.pieces.values()].find(piece => piece.square === 'a1')!;
    expect(aKing.seat).toBe('A');
    state.modifierState = { [ID]: { white: { kingId: aKing.id, to: 'a2' } } };
    // B's King on h1 is in check from h7; A's ordered King is not.
    state = chessEngine.beginTurn(state);
    expect(getCrownOrders(state).get('a2')).toBe('white');
  });

  it('keeps the order when no check comes', () => {
    let state = cursed([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'black', 'a7')]);
    state = chessEngine.applyMove(state, move('e1', 'f1', 'white', { ability: ID }));
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    expect(getCrownOrders(state).get('f1')).toBe('white');
  });

  it('castling takes two turns: order it, then castle later', () => {
    let state = cursed([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'h1'),
      makePiece('king', 'black', 'e8'),
      makePiece('pawn', 'black', 'a7'),
    ]);
    state.flags.castlingRights.white.kingSide = true;
    const castle = move('e1', 'g1', 'white', { isCastle: 'kingside' });
    expect(chessEngine.validateMove(state, castle).valid).toBe(false);
    state = chessEngine.applyMove(state, move('e1', 'g1', 'white', { ability: ID }));
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    expect(chessEngine.validateMove(state, castle).valid).toBe(true);
    state = chessEngine.applyMove(state, castle);
    expect(state.pieces.get('g1')?.type).toBe('king');
    expect(state.pieces.get('f1')?.type).toBe('rook');
  });

  it('does not count a lone King as stuck: ordering is a move', () => {
    const state = cursed([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')]);
    expect(chessEngine.hasAnyValidMove(state)).toBe(true);
  });
});
