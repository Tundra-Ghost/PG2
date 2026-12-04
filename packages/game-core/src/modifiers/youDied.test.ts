import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { getPigeonBotMove } from '../engine/bot';
import type { GameState, Square } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { YOU_DIED_INTERVAL, allValidMoves, leavesPieceHanging, youDiedPool } from './definitions/you-died';
import { makeEmptyState, makePiece, move } from './testHelpers';

const YOU_DIED = MODIFIER_IDS.youDied;

function cursed(owner: 'white' | 'black'): GameState {
  return chessEngine.activateDraftModifiers(
    makeEmptyState([
      makePiece('king', 'white', 'e1'),
      makePiece('rook', 'white', 'a1'),
      makePiece('king', 'black', 'e8'),
      makePiece('rook', 'black', 'h8'),
    ]),
    [{ id: YOU_DIED, sourceColor: owner }],
  );
}

const N = YOU_DIED_INTERVAL;

describe('MOD-B001 YOU DIED', () => {
  it('plays the owner Nth turn automatically and hands the turn back', () => {
    let state = cursed('white');
    // White has made N-1 moves, black N-2: black's next move hands white its Nth.
    state = { ...state, turn: 'black', turnNumber: 2 * N - 2, ownMoves: { white: N - 1, black: N - 2 } };
    state = chessEngine.applyMove(state, move('h8', 'h7', 'black'));
    expect(state.moveHistory).toHaveLength(2);
    expect(state.moveHistory[1].move.playerColor).toBe('white');
    expect(state.turn).toBe('black');
    expect(state.eventHistory.some(e => e.modifierId === YOU_DIED && e.title === 'A PIECE MOVED')).toBe(true);
  });

  it('does not play the owner move one turn early', () => {
    let state = cursed('white');
    state = { ...state, turn: 'black', turnNumber: 2 * N - 4, ownMoves: { white: N - 2, black: N - 3 } };
    state = chessEngine.applyMove(state, move('h8', 'h7', 'black'));
    expect(state.moveHistory).toHaveLength(1);
    expect(state.turn).toBe('white');
  });

  it('counts the owner own moves, so extra turns keep the timing (#187)', () => {
    let state = cursed('white');
    // White has made N-1 moves (one was an extra turn), black only N-3.
    state = { ...state, turnNumber: 2 * N - 3, ownMoves: { white: N - 1, black: N - 3 } };
    const played = chessEngine.applyMove(
      { ...state, turn: 'black' },
      move('h8', 'h7', 'black'),
    );
    expect(played.moveHistory[played.moveHistory.length - 1].move.playerColor).toBe('white');
    expect(played.turn).toBe('black');
    expect(played.eventHistory.some(e => e.modifierId === YOU_DIED && e.title === 'A PIECE MOVED')).toBe(true);
  });

  it('never takes over the opponent', () => {
    let state = cursed('black');
    // White's move would hand black its (N-1)th turn: no takeover.
    state = { ...state, turnNumber: 2 * N - 3, ownMoves: { white: N - 2, black: N - 2 } };
    state = chessEngine.applyMove(state, move('a1', 'a2', 'white'));
    expect(state.turn).toBe('black');
    expect(state.moveHistory).toHaveLength(1);
  });

  it('a white owner is never played for when only black has the card', () => {
    let state = cursed('black');
    state = { ...state, turn: 'black', turnNumber: 2 * N - 2, ownMoves: { white: N - 1, black: N - 1 } };
    state = chessEngine.applyMove(state, move('h8', 'h7', 'black'));
    expect(state.turn).toBe('white');
    expect(state.moveHistory).toHaveLength(1);
  });

  it('the random move never leaves a piece hanging when a safe move exists', () => {
    // White: King h1, rook a1, knight b1. Black: King h8, bishop f6 and a pawn on c6.
    // Many white moves hang the knight or rook (to b5/d5, a8, c3...); safe moves exist.
    for (let seed = 1; seed <= 40; seed++) {
      let state = chessEngine.activateDraftModifiers(
        makeEmptyState([
          makePiece('king', 'white', 'h1'),
          makePiece('rook', 'white', 'a1'),
          makePiece('knight', 'white', 'b1'),
          makePiece('king', 'black', 'h8'),
          makePiece('bishop', 'black', 'f6'),
          makePiece('pawn', 'black', 'c6'),
        ]),
        [{ id: YOU_DIED, sourceColor: 'white' }],
      );
      state = { ...state, prngState: seed, turn: 'black', turnNumber: 2 * N - 2, ownMoves: { white: N - 1, black: N - 1 } };
      const before = { ...state, turn: 'white' as const };
      expect(allValidMoves(before).some(m => leavesPieceHanging(before, m))).toBe(true);
      const next = chessEngine.applyMove(state, move('h8', 'g8', 'black'));
      const auto = next.moveHistory[1].move;
      expect(auto.playerColor).toBe('white');
      // The position just before the automatic move.
      const board = { ...before, pieces: new Map(before.pieces) };
      board.pieces.delete('h8');
      board.pieces.set('g8', makePiece('king', 'black', 'g8'));
      expect(leavesPieceHanging(board, auto)).toBe(false);
    }
  });

  it('falls back to any legal move when every move leaves a piece hanging', () => {
    // The lone white knight on a1 is attacked, and both its escape squares (b3, c2)
    // are covered by black rooks: no move is safe, so every legal move may be picked.
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('knight', 'white', 'a1'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a8'),
      makePiece('rook', 'black', 'b7'),
      makePiece('rook', 'black', 'c7'),
    ]);
    const moves = allValidMoves(state);
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every(m => leavesPieceHanging(state, m))).toBe(true);
    expect(youDiedPool(state)).toEqual(moves);
  });

  it('counts a piece hit by a cheaper attacker as hanging even if defended', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('rook', 'white', 'a4'),
      makePiece('rook', 'white', 'b1'),
      makePiece('king', 'black', 'h8'),
      makePiece('pawn', 'black', 'c5'),
    ]);
    // b1-b4: the a4 rook defends it, but the c5 pawn attacks it and is cheaper.
    expect(leavesPieceHanging(state, move('b1', 'b4', 'white'))).toBe(true);
    // b1-b2: safe.
    expect(leavesPieceHanging(state, move('b1', 'b2', 'white'))).toBe(false);
  });

  describe('leavesPieceHanging board simulation', () => {
    const K = () => [makePiece('king', 'white', 'h2'), makePiece('king', 'black', 'h8')];

    it('castling moves the rook too', () => {
      // The c6 bishop hits the h1 rook; castling short takes it to f1, out of reach.
      const state = makeEmptyState([
        makePiece('king', 'white', 'e1'),
        makePiece('rook', 'white', 'h1'),
        makePiece('king', 'black', 'e8'),
        makePiece('bishop', 'black', 'c6'),
      ]);
      expect(leavesPieceHanging(state, { ...move('e1', 'g1', 'white'), isCastle: 'kingside' })).toBe(false);
      expect(leavesPieceHanging(state, move('e1', 'd1', 'white'))).toBe(true);
    });

    it('en passant removes the taken pawn, opening the file', () => {
      // After exd6 the d1 rook defends d6 through the empty d5.
      const state = makeEmptyState([
        ...K(),
        makePiece('rook', 'white', 'd1'),
        makePiece('pawn', 'white', 'e5'),
        makePiece('pawn', 'black', 'd5'),
        makePiece('rook', 'black', 'd8'),
      ]);
      expect(leavesPieceHanging(state, { ...move('e5', 'd6', 'white'), isEnPassant: true })).toBe(false);
      expect(leavesPieceHanging(state, move('e5', 'd6', 'white'))).toBe(true);
    });

    it('promotion judges the new piece', () => {
      // b8 is defended by the b1 rook. A queen there is worth more than the a8 rook; a knight is not.
      const state = makeEmptyState([
        ...K(),
        makePiece('rook', 'white', 'b1'),
        makePiece('pawn', 'white', 'b7'),
        makePiece('rook', 'black', 'a8'),
      ]);
      expect(leavesPieceHanging(state, { ...move('b7', 'b8', 'white'), promotion: 'queen' })).toBe(true);
      expect(leavesPieceHanging(state, { ...move('b7', 'b8', 'white'), promotion: 'knight' })).toBe(false);
    });

    it('a defender behind the attacker still counts', () => {
      // Ra3xa5 opens the a-file, so the a1 rook takes back.
      const state = makeEmptyState([
        makePiece('king', 'white', 'b2'),
        makePiece('rook', 'white', 'a1'),
        makePiece('knight', 'white', 'c4'),
        makePiece('king', 'black', 'h8'),
        makePiece('rook', 'black', 'a3'),
      ]);
      expect(leavesPieceHanging(state, move('c4', 'a5', 'white'))).toBe(false);
    });

    it('ignores Ghost decoys', () => {
      const state = makeEmptyState([
        ...K(),
        { ...makePiece('knight', 'white', 'a5'), isGhost: true },
        makePiece('rook', 'white', 'c1'),
        makePiece('rook', 'black', 'a8'),
      ]);
      expect(leavesPieceHanging(state, move('c1', 'c2', 'white'))).toBe(false);
    });
  });

  it('the automatic move is always legal', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let state = cursed('white');
      // White king in check from the black rook: the forced move must answer it.
      state.pieces.delete('h8');
      state.pieces.set('h7', makePiece('rook', 'black', 'h7'));
      state.prngState = seed;
      state.ownMoves = { white: N - 1, black: N - 1 }; // white's next turn is its Nth
      state.turn = 'black';
      const next = chessEngine.applyMove(state, move('h7', 'e7', 'black'));
      expect(next.moveHistory).toHaveLength(2);
      expect(chessEngine.isInCheck(next, 'white')).toBe(false);
    }
  });

  // Issue #187: the depth-2 balance run had this card at 0-40. Pin what a full
  // bot game does, so a wrong-side or every-move takeover would show up here.
  it.each(['white', 'black'] as const)('in a full bot game it moves only for %s, on every Nth own turn', owner => {
    let state = chessEngine.activateDraftModifiers(
      { ...chessEngine.getInitialState(), prngSeed: 3, prngState: 3 },
      [{ id: YOU_DIED, sourceColor: owner }],
    );
    state = chessEngine.beginTurn(state);
    const botPlies = new Set<number>();
    while (state.status === 'active' && state.moveHistory.length < 6 * N + 2) {
      const bot = getPigeonBotMove(state, state.turn, { depth: 1, timeBudgetMs: Infinity });
      if (!bot) break;
      botPlies.add(state.moveHistory.length);
      state = chessEngine.applyMove(state, bot);
    }

    const ownerStart = owner === 'white' ? 0 : 1;
    const taken = state.moveHistory.map((_, ply) => ply).filter(ply => !botPlies.has(ply));
    const expected = state.moveHistory
      .map((_, ply) => ply)
      .filter(ply => ply % 2 === ownerStart && (Math.floor(ply / 2) + 1) % N === 0);
    // At least two takeovers, so the gap between them is checked too.
    expect(expected.length).toBeGreaterThanOrEqual(2);
    expect(taken).toEqual(expected);
    for (const ply of taken) expect(state.moveHistory[ply].move.playerColor).toBe(owner);
    expect(state.eventHistory.filter(e => e.modifierId === YOU_DIED)).toHaveLength(taken.length);
  });
});
