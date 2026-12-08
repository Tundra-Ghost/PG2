import { getVisibleSquares } from '../engine/visibility';
import { redactForViewer } from '../net/redact';
import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { isInCheck } from '../engine/moveGenerator';
import type { GameState, Square } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { oppositeSquare } from './definitions/vent-tiles';
import { makeEmptyState, makePiece, move } from './testHelpers';

const CHANCELLOR = MODIFIER_IDS.chancellor;
const TWINS = MODIFIER_IDS.twinTelepathy;
const VENTS = MODIFIER_IDS.ventTiles;

describe('MOD-E004 Equivalent Exchange', () => {
  it('turns one owner rook into a chancellor and drops castling on that side', () => {
    const state = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: CHANCELLOR, sourceColor: 'white' },
    ]);
    const chancellors = Array.from(state.pieces.values()).filter(p => p.type === 'chancellor');
    expect(chancellors).toHaveLength(1);
    expect(chancellors[0].color).toBe('white');
    const rights = state.flags.castlingRights.white;
    expect(chancellors[0].square === 'a1' ? rights.queenSide : rights.kingSide).toBe(false);
    expect(state.flags.castlingRights.black).toEqual({ kingSide: true, queenSide: true });
  });

  it('moves like a rook or a knight; only its rook moves give check (rules version 2)', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('chancellor', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
    ]);
    const moves = chessEngine.getLegalMoves(state, 'd4');
    expect(moves).toEqual(expect.arrayContaining(['d8', 'h4', 'a4', 'd1', 'e6', 'f5', 'b3', 'c2']));
    expect(moves).not.toContain('e5');

    const knightJump = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('chancellor', 'white', 'd4'),
      makePiece('king', 'black', 'e6'),
    ]);
    expect(isInCheck(knightJump, 'black')).toBe(false);
    const rookCheck = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('chancellor', 'white', 'd4'),
      makePiece('king', 'black', 'd7'),
    ]);
    expect(isInCheck(rookCheck, 'black')).toBe(true);
  });

  it('writes C in move notation', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('chancellor', 'white', 'd4'),
      makePiece('king', 'black', 'h8'),
      makePiece('pawn', 'black', 'a7'),
    ]);
    const next = chessEngine.applyMove(state, move('d4', 'f5', 'white'));
    expect(next.moveHistory[0].notation).toBe('Cf5');
  });
});

describe('MOD-E005 Twin Telepathy', () => {
  function twins(extra: Parameters<typeof makeEmptyState>[0] = []): GameState {
    return chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'e1'),
        makePiece('bishop', 'white', 'c1'),
        makePiece('bishop', 'white', 'f1'),
        makePiece('king', 'black', 'e8'),
        makePiece('pawn', 'black', 'a7'),
        ...extra,
      ]),
      [{ id: TWINS, sourceColor: null }],
    );
  }

  it('slides the twin the same direction and distance', () => {
    const next = chessEngine.applyMove(twins(), move('c1', 'e3', 'white'));
    expect(next.pieces.get('e3')?.type).toBe('bishop');
    expect(next.pieces.get('h3')?.type).toBe('bishop');
    expect(next.pieces.has('f1')).toBe(false);
    expect(next.eventHistory[next.eventHistory.length - 1]?.message).toBe('The white twin bishop mirrors f1 to h3.');
  });

  it('stops before blockers and never captures', () => {
    const next = chessEngine.applyMove(
      twins([makePiece('pawn', 'black', 'h3')]),
      move('c1', 'e3', 'white'),
    );
    expect(next.pieces.get('g2')?.type).toBe('bishop');
    expect(next.pieces.get('h3')).toMatchObject({ type: 'pawn', color: 'black' });
  });

  it('stays put when the slide would expose its own king', () => {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'e1'),
        makePiece('bishop', 'white', 'c1'),
        makePiece('bishop', 'white', 'e2'),
        makePiece('rook', 'black', 'e8'),
        makePiece('king', 'black', 'h8'),
      ]),
      [{ id: TWINS, sourceColor: null }],
    );
    const next = chessEngine.applyMove(state, move('c1', 'b2', 'white'));
    expect(next.pieces.get('e2')?.type).toBe('bishop');
    expect(isInCheck(next, 'white')).toBe(false);
  });
});

describe('MOD-A003 Vent Tiles', () => {
  function withVent(vent: Square, pieces: Parameters<typeof makeEmptyState>[0]): GameState {
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('king', 'black', 'h8'),
      ...pieces,
    ]);
    state.activeModifiers = [{ id: VENTS, name: 'Vent Tiles', activeFor: 'both', sourceColor: null }];
    state.tiles.set(vent, { square: vent, effects: [], isVent: true });
    return state;
  }

  it('places 3 hidden vents on empty middle ranks, none opposite another', () => {
    const state = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: VENTS, sourceColor: null },
    ]);
    const vents = Array.from(state.tiles.values()).filter(t => t.isVent).map(t => t.square);
    expect(vents).toHaveLength(3);
    for (const sq of vents) {
      expect(['3', '4', '5', '6']).toContain(sq[1]);
      expect(vents).not.toContain(oppositeSquare(sq));
    }
  });

  it('maps squares through the board centre', () => {
    expect(oppositeSquare('c3')).toBe('f6');
    expect(oppositeSquare('a1')).toBe('h8');
  });

  it('ejects a piece to the opposite square, capturing either colour, then stays open', () => {
    let state = withVent('c3', [
      makePiece('knight', 'white', 'b1'),
      makePiece('pawn', 'white', 'f6'),
      makePiece('rook', 'black', 'c8'),
    ]);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(state.pieces.get('f6')).toMatchObject({ type: 'knight', color: 'white' });
    expect(state.pieces.has('c3')).toBe(false);
    expect(state.tiles.get('c3')).toMatchObject({ isVent: false, ventOpen: true });
    expect(state.tiles.get('c3')?.isVoid).toBeFalsy();

    // The open vent never blocks: a rook may slide across it or stop on it.
    const rookMoves = chessEngine.getLegalMoves(state, 'c8');
    expect(rookMoves).toEqual(expect.arrayContaining(['c4', 'c3', 'c2', 'c1']));
  });

  it('sends every later piece that lands on an open vent through it', () => {
    let state = withVent('c3', [makePiece('knight', 'white', 'b1'), makePiece('rook', 'black', 'c8')]);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    state = chessEngine.applyMove(state, move('c8', 'c3', 'black'));
    // The black rook lands on c3, vents to f6 and takes the white knight there.
    expect(state.pieces.get('f6')).toMatchObject({ type: 'rook', color: 'black' });
    expect(state.pieces.has('c3')).toBe(false);
    expect(Array.from(state.pieces.values()).some(p => p.type === 'knight')).toBe(false);
    expect(state.tiles.get('c3')?.ventOpen).toBe(true);
  });

  it('lets a rook slide across an open vent without venting', () => {
    let state = withVent('c3', [makePiece('knight', 'white', 'b1'), makePiece('rook', 'black', 'c8')]);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    state = chessEngine.applyMove(state, move('c8', 'c2', 'black'));
    expect(state.pieces.get('c2')).toMatchObject({ type: 'rook', color: 'black' });
    expect(state.pieces.get('f6')?.type).toBe('knight');
  });

  it('shows an open vent to both players but keeps hidden vents hidden', () => {
    let state = withVent('c3', [makePiece('knight', 'white', 'b1')]);
    state.tiles.set('d4', { square: 'd4', effects: [], isVent: true });
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    state.status = 'active';
    for (const viewer of ['white', 'black'] as const) {
      const seen = redactForViewer(state, viewer);
      expect(seen.tiles.get('c3')?.ventOpen).toBe(true);
      expect(seen.tiles.get('d4')?.isVent).toBeUndefined();
    }
  });

  it('keeps the old shaft for games on rules version 1', () => {
    let state = withVent('c3', [makePiece('knight', 'white', 'b1'), makePiece('rook', 'black', 'c8')]);
    state.rules = { [VENTS]: 1 };
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(state.tiles.get('c3')).toMatchObject({ isVent: false, isVoid: true });
    expect(state.tiles.get('c3')?.ventOpen).toBeUndefined();
    expect(chessEngine.getLegalMoves(state, 'c8')).not.toContain('c3');
  });

  it('leaves no en passant square when a double-stepping pawn vents', () => {
    let state = withVent('e4', [makePiece('pawn', 'white', 'e2'), makePiece('pawn', 'black', 'd4')]);
    state.tiles.set('e4', { square: 'e4', effects: [], ventOpen: true });
    state = chessEngine.applyMove(state, move('e2', 'e4', 'white'));
    expect(state.pieces.get('d5')).toMatchObject({ type: 'pawn', color: 'white' });
    expect(state.flags.enPassantSquare).toBeNull();
    expect(chessEngine.getLegalMoves(state, 'd4')).not.toContain('e3');
  });

  it('hides an open vent on a square the viewer cannot see in fog', () => {
    let state = withVent('c3', [makePiece('knight', 'white', 'b1')]);
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    state.activeModifiers.push({ id: MODIFIER_IDS.darkAndScared, name: "It's Dark And I'm Scared", activeFor: 'both', sourceColor: null });
    state.status = 'active';
    // Black sees only near its King on h8; c3 is far away in the fog.
    expect(getVisibleSquares(state, 'black')?.has('c3')).toBe(false);
    expect(redactForViewer(state, 'black').tiles.get('c3')?.ventOpen).toBeUndefined();
  });

  it('lets a King stand on an open vent', () => {
    let state = withVent('b2', [makePiece('knight', 'white', 'd1'), makePiece('rook', 'black', 'h7')]);
    state = chessEngine.applyMove(state, move('d1', 'b2', 'white'));
    expect(state.tiles.get('b2')?.ventOpen).toBe(true);
    state = chessEngine.applyMove(state, move('h7', 'h6', 'black'));
    expect(chessEngine.getLegalMoves(state, 'a1')).toContain('b2');
    state = chessEngine.applyMove(state, move('a1', 'b2', 'white'));
    expect(state.pieces.get('b2')?.type).toBe('king');
  });

  it('jams and stays hidden when a king sits on the exit', () => {
    let state = withVent('c3', [makePiece('knight', 'white', 'b1')]);
    state.pieces.delete('h8');
    state.pieces.set('f6', makePiece('king', 'black', 'f6'));
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(state.pieces.get('c3')?.type).toBe('knight');
    expect(state.tiles.get('c3')?.isVent).toBe(true);
  });

  it('jams when the jump would expose the mover king', () => {
    // White king e1, rook on e3 shields from black rook e8 only after landing.
    let state = withVent('e4', [makePiece('rook', 'white', 'a4'), makePiece('rook', 'black', 'e8')]);
    state.pieces.delete('a1');
    state.pieces.set('e1', makePiece('king', 'white', 'e1'));
    state = chessEngine.applyMove(state, move('a4', 'e4', 'white'));
    expect(state.pieces.get('e4')?.type).toBe('rook');
    expect(isInCheck(state, 'white')).toBe(false);
  });
});
