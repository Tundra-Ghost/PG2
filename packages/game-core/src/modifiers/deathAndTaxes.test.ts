import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import type { GameState, Piece, Square } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { TAX_EVERY, getTaxDayPawn, getTaxedPawn } from './definitions/death-and-taxes';
import { getValidOptions } from '../draft/rules';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { redactForViewer } from '../net/redact';
import { fromWire, toWire } from '../net/wire';
import { modifierRegistry } from './registry';

const TAX = MODIFIER_IDS.deathAndTaxes;

function withTax(pieces: Piece[], extra: { id: string; sourceColor: 'white' | 'black' | null }[] = []): GameState {
  return chessEngine.activateDraftModifiers(makeEmptyState(pieces), [{ id: TAX, sourceColor: 'white' }, ...extra]);
}

/** Kings shuffle until White has made `n` moves; the last one is White's. */
function playWhiteMoves(state: GameState, n: number): GameState {
  const steps: Record<string, Square> = { a1: 'b1', b1: 'a1', h8: 'g8', g8: 'h8' };
  let white = 0;
  while (white < n) {
    const king = Array.from(state.pieces.values()).find(p => p.type === 'king' && p.color === state.turn)!;
    if (state.turn === 'white') white++;
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move(king.square, steps[king.square], state.turn));
  }
  return state;
}

const PIECES = () => [
  makePiece('king', 'white', 'a1'),
  makePiece('rook', 'white', 'd1'),
  makePiece('pawn', 'white', 'c2'),
  makePiece('pawn', 'white', 'b2'),
  makePiece('pawn', 'white', 'e4'),
  makePiece('king', 'black', 'h8'),
  makePiece('pawn', 'black', 'g7'),
];

describe('MOD-B013 Death And Taxes', () => {
  it('warns at the start of the 10th move, then takes the rearmost pawn after it', () => {
    let state = withTax(PIECES());
    state = playWhiteMoves(state, TAX_EVERY - 1);
    // Black has moved; White's 10th move starts with the warning.
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('h8', 'g8', 'black'));
    expect(state.turn).toBe('white');
    const warning = state.eventHistory[state.eventHistory.length - 1];
    expect(warning).toMatchObject({ modifierId: TAX, title: 'TAX DAY', squares: ['b2'] });
    expect(state.pieces.get('b2')).toBeDefined();
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('a1', 'b1', 'white'));
    // b2 and c2 tie for rearmost; the a-file side goes first.
    expect(state.pieces.get('b2')).toBeUndefined();
    expect(state.pieces.get('c2')).toBeDefined();
    expect(state.eventHistory[state.eventHistory.length - 1]).toMatchObject({ modifierId: TAX, title: 'TAXED' });
  });

  it('marks the taxed pawn only on tax day (#179)', () => {
    let state = withTax(PIECES());
    state = playWhiteMoves(state, TAX_EVERY - 1);
    expect(getTaxDayPawn(state)).toBeNull(); // Black to move
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('h8', 'g8', 'black'));
    expect(getTaxDayPawn(state)).toBe('b2');
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('a1', 'b1', 'white'));
    expect(getTaxDayPawn(state)).toBeNull();
  });

  it('never takes a pawn that shields its King from check', () => {
    const state = withTax([
      makePiece('king', 'white', 'a4'),
      makePiece('pawn', 'white', 'd4'),
      makePiece('pawn', 'white', 'f6'),
      makePiece('rook', 'black', 'h4'),
      makePiece('king', 'black', 'h8'),
    ]);
    // d4 is further back but pinned; f6 is taken instead.
    expect(getTaxedPawn(state, 'white')).toBe('f6');
  });

  it('ends once there are no pawns', () => {
    const state = withTax([makePiece('king', 'white', 'a1'), makePiece('rook', 'white', 'd1'), makePiece('king', 'black', 'h8')]);
    expect(getTaxedPawn(state, 'white')).toBeNull();
    const played = playWhiteMoves(state, TAX_EVERY);
    expect(played.eventHistory.filter(e => e.modifierId === TAX)).toHaveLength(0);
    expect(played.pieces.get('d1')).toBeDefined();
  });

  it('passing on tax day does not dodge it', () => {
    let state = withTax(PIECES());
    state = playWhiteMoves(state, TAX_EVERY - 1);
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('h8', 'g8', 'black'));
    state = chessEngine.passTurn(state);
    expect(state.pieces.get('b2')).toBeDefined();
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('g8', 'h8', 'black'));
    state = chessEngine.applyMove({ ...state, positionHistory: {} }, move('d1', 'd2', 'white'));
    expect(state.pieces.get('b2')).toBeUndefined();
    expect(state.eventHistory.filter(e => e.title === 'TAXED')).toHaveLength(1);
  });

  it('never gives a Sus disguise away', () => {
    const fake = withTax([...PIECES(), makePiece('knight', 'white', 'a2', 'fake-pawn')]);
    fake.modifierState = { ...fake.modifierState, [MODIFIER_IDS.sus]: { white: { pieceId: 'fake-pawn', shownAs: 'pawn' } } };
    // The fake pawn on a2 is the rearmost "pawn": it is taxed like one.
    expect(getTaxedPawn(fake, 'white')).toBe('a2');
    const hidden = withTax(PIECES());
    hidden.modifierState = { ...hidden.modifierState, [MODIFIER_IDS.sus]: { white: { pieceId: 'white-pawn-b2', shownAs: 'knight' } } };
    // b2 looks like a knight, so c2 is taken.
    expect(getTaxedPawn(hidden, 'white')).toBe('c2');
  });

  it('always warns on tax day, even with no pawn to take yet', () => {
    let state = withTax([
      makePiece('king', 'white', 'a4'),
      makePiece('pawn', 'white', 'd4'),
      makePiece('rook', 'white', 'd1'),
      makePiece('rook', 'black', 'h4'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.ownMoves = { white: TAX_EVERY - 1, black: TAX_EVERY - 1 };
    state = chessEngine.beginTurn(state);
    const warning = state.eventHistory[state.eventHistory.length - 1];
    expect(warning).toMatchObject({ modifierId: TAX, title: 'TAX DAY' });
    expect(warning.squares).toBeUndefined();
    // The King steps off the pin, so d4 can now be taken.
    state = chessEngine.applyMove(state, move('a4', 'a3', 'white'));
    expect(state.pieces.get('d4')).toBeUndefined();
  });

  it('clears en passant when it taxes a pawn that just double-stepped', () => {
    let state = withTax([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'e2'),
      makePiece('pawn', 'white', 'g5'),
      makePiece('pawn', 'black', 'd4'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.ownMoves = { white: TAX_EVERY - 1, black: TAX_EVERY - 1 };
    state = chessEngine.applyMove(state, move('e2', 'e4', 'white'));
    expect(state.pieces.get('e4')).toBeUndefined();
    expect(state.flags.enPassantSquare).toBeNull();
  });

  it('keeps en passant when the taxed pawn is not the one that double-stepped (rules v2)', () => {
    const board = () => withTax([
      makePiece('king', 'white', 'a1'),
      makePiece('pawn', 'white', 'b2'),
      makePiece('pawn', 'white', 'e2'),
      makePiece('pawn', 'black', 'd4'),
      makePiece('king', 'black', 'h8'),
    ]);
    let state = board();
    state.ownMoves = { white: TAX_EVERY - 1, black: TAX_EVERY - 1 };
    state = chessEngine.applyMove(state, move('e2', 'e4', 'white'));
    // The rearmost pawn (b2) is taxed; e4 can still be taken en passant.
    expect(state.pieces.get('b2')).toBeUndefined();
    expect(state.flags.enPassantSquare).toBe('e3');
    expect(chessEngine.getLegalMoves(state, 'd4')).toContain('e3');

    // Rules v1 (old replays) cleared en passant on any tax.
    let old = board();
    old.rules = { [TAX]: 1 };
    old.ownMoves = { white: TAX_EVERY - 1, black: TAX_EVERY - 1 };
    old = chessEngine.applyMove(old, move('e2', 'e4', 'white'));
    expect(old.pieces.get('b2')).toBeUndefined();
    expect(old.flags.enPassantSquare).toBeNull();
  });

  it('warns even when the owner is in check on tax day', () => {
    let state = withTax([
      makePiece('king', 'white', 'e1'),
      makePiece('pawn', 'white', 'b2'),
      makePiece('rook', 'black', 'e8'),
      makePiece('king', 'black', 'h8'),
    ]);
    state.ownMoves = { white: TAX_EVERY - 1, black: TAX_EVERY - 1 };
    state = chessEngine.beginTurn(state);
    expect(state.eventHistory[state.eventHistory.length - 1]).toMatchObject({ modifierId: TAX, title: 'TAX DAY' });
  });

  it('only taxes its owner', () => {
    let state = withTax(PIECES());
    state = playWhiteMoves(state, TAX_EVERY);
    expect(state.pieces.get('g7')).toBeDefined();
  });

  it('and MINE! both hit on the 40th move without a clash (interaction)', () => {
    let state = withTax(PIECES(), [{ id: MODIFIER_IDS.mine, sourceColor: 'white' }]);
    state = playWhiteMoves(state, 40);
    expect(state.status).toBe('active');
    // 4 taxes would want 4 pawns; there were 3, so all are gone and the curse ended.
    expect(Array.from(state.pieces.values()).filter(p => p.color === 'white' && p.type === 'pawn')).toHaveLength(0);
  });

  it('cannot be drafted with The Small Council', () => {
    const ids = getValidOptions([MODIFIER_IDS.smallCouncil], [], new Set([TAX, MODIFIER_IDS.smallCouncil])).map(o => o.id);
    expect(ids).not.toContain(TAX);
  });
  describe('online, with pieces out of sight (Jump Scare)', () => {
    /** White's tax day in Jump Scare's dark round, with the e4 pawn shown again (a bump). */
    function darkTaxDay(): GameState {
      let state = withTax(PIECES(), [{ id: MODIFIER_IDS.jumpScare, sourceColor: null }]);
      state.ownMoves = { white: TAX_EVERY - 1, black: TAX_EVERY - 1 };
      state.flags.fullMoveNumber = 11;
      state = chessEngine.beginTurn(state);
      const e4 = state.pieces.get('e4')!;
      return modifierRegistry.get(MODIFIER_IDS.jumpScare)!.revealPieces!(state, [e4.id]);
    }

    it('the opponent sees no mark while the taxed pawn is hidden, not the pawn they can see', () => {
      const state = darkTaxDay();
      expect(getTaxDayPawn(state)).toBe('b2');
      const black = redactForViewer(state, 'black');
      expect(black.pieces.get('b2')).toBeUndefined();
      expect(black.pieces.get('e4')).toBeDefined();
      expect(getTaxDayPawn(black)).toBeNull();
    });

    it('the payer still gets the real pawn', () => {
      expect(getTaxDayPawn(redactForViewer(darkTaxDay(), 'white'))).toBe('b2');
    });

    it('the opponent sees the mark once the taxed pawn is in sight', () => {
      let state = darkTaxDay();
      state = modifierRegistry.get(MODIFIER_IDS.jumpScare)!.revealPieces!(state, [state.pieces.get('b2')!.id]);
      expect(getTaxDayPawn(redactForViewer(state, 'black'))).toBe('b2');
    });

    it('a mark sent for one position is not kept after a move', () => {
      const white = redactForViewer(darkTaxDay(), 'white');
      const after = chessEngine.applyMove({ ...white, positionHistory: {} }, move('a1', 'b1', 'white'));
      expect(getTaxDayPawn(after)).toBeNull();
    });
    it('the mark survives the trip over the network', () => {
      const sent = fromWire(JSON.parse(JSON.stringify(toWire(redactForViewer(darkTaxDay(), 'white')))));
      expect(getTaxDayPawn(sent)).toBe('b2');
    });

    it('a new client with an old server (no mark sent) works it out as before, without failing', () => {
      const old = redactForViewer(darkTaxDay(), 'black');
      const { view: _view, ...rest } = old.modifierState[TAX] as { view?: unknown };
      const fromOldServer = { ...old, modifierState: { ...old.modifierState, [TAX]: rest } };
      expect(() => getTaxDayPawn(fromOldServer)).not.toThrow();
      // A malformed mark shows nothing rather than failing.
      const odd = { ...old, modifierState: { ...old.modifierState, [TAX]: { ...rest, view: {} } } };
      expect(getTaxDayPawn(odd)).toBeNull();
    });

    it('an old client with the new server (extra mark in the card state) still plays the tax', () => {
      // An old client ignores `view` and works the pawn out from its own copy, as it used to.
      const black = redactForViewer(darkTaxDay(), 'black');
      expect(() => getTaxedPawn(black, 'white')).not.toThrow();
      const next = chessEngine.applyMove({ ...redactForViewer(darkTaxDay(), 'white'), positionHistory: {} }, move('a1', 'b1', 'white'));
      expect(next.pieces.get('b2')).toBeUndefined();
    });
  });
});
