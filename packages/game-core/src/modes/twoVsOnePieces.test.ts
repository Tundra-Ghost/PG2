import { describe, expect, it } from 'vitest';
// Registers every modifier definition.
import '../index';
import { chessEngine } from '../engine/ChessEngine';
import { withTwoVsOneSeats } from '../engine/seats';
import { activateDraftModifiers } from '../engine/gameLoop';
import { MODIFIER_IDS } from '../modifiers/ids';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { isQueenDoubting } from '../modifiers/definitions/imposter-syndrome';
import type { GameState, Piece, Seat } from '../engine/types';
import { startTwoVsOneGame } from './twoVsOneSetup';

const S = MODIFIER_IDS;
const start = (A: string[], B: string[]) => startTwoVsOneGame({ picks: { A, B, bot: [] } }, 7);
const ofSeat = (state: GameState, seat: Seat, test: (p: Piece) => boolean) => [...state.pieces.values()].filter(p => p.seat === seat && test(p));

describe('2v1 piece batch: a friend\'s card changes only their own army', () => {
  const cases: [string, (p: Piece) => boolean][] = [
    [S.holyKnight, p => p.type === 'archbishop'],
    [S.chancellor, p => p.type === 'chancellor'],
    [S.conscientiousObjector, p => p.isPacifist === true],
    [S.berserker, p => p.isBerserker === true],
  ];
  for (const [id, changed] of cases) {
    it(`${id}: B drafts it, one of B's pieces changes, none of A's or the bot's`, () => {
      const state = start([], [id]);
      expect(ofSeat(state, 'B', changed)).toHaveLength(1);
      expect(ofSeat(state, 'A', changed)).toHaveLength(0);
      expect(ofSeat(state, 'bot', changed)).toHaveLength(0);
    });
  }

  it('BOY.: when B\'s Berserker is captured, the rage passes to another of B\'s pieces', () => {
    const pieces = [
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('knight', 'white', 'e3'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), { ...makePiece('rook', 'white', 'k4'), isBerserker: true }, makePiece('bishop', 'white', 'l1'),
      makePiece('king', 'black', 'a8'), makePiece('rook', 'black', 'k8'),
    ];
    let state = makeEmptyState(pieces);
    state.board = { files: 12, ranks: 8 };
    state = activateDraftModifiers(withTwoVsOneSeats(state), [{ id: S.berserker, sourceColor: 'white', sourceSeat: 'B' }]);
    // The bot's turn: its rook takes B's Berserker.
    state = { ...state, seats: { ...state.seats!, index: 1 }, turn: 'black' };
    // Clear any Berserker the activation picked, so only k4 carries it.
    for (const [sq, p] of state.pieces) if (p.isBerserker && sq !== 'k4') state.pieces.set(sq, { ...p, isBerserker: false });
    state = chessEngine.applyMove(state, move('k8', 'k4', 'black'));
    expect(ofSeat(state, 'B', p => p.isBerserker === true)).toHaveLength(1);
    expect(ofSeat(state, 'A', p => p.isBerserker === true)).toHaveLength(0);
  });
});

describe('2v1 piece batch: move rules bind only the drafting friend', () => {
  it('IMPOSTER SYNDROME: B\'s doubting Queen does not bind A, and A\'s card does not cover B\'s Queen', () => {
    const state = start([S.imposterSyndrome], [S.imposterSyndrome]);
    const bQueen = ofSeat(state, 'B', p => p.type === 'queen')[0];
    const pieces = new Map(state.pieces);
    pieces.set(bQueen.square, { ...bQueen, isDoubting: true });
    const doubting = { ...state, pieces };
    expect(isQueenDoubting(doubting, 'white')).toBe(false);
    expect(isQueenDoubting({ ...doubting, seats: { ...doubting.seats!, index: 2 } }, 'white')).toBe(true);
  });

  it('Reginald Beak: only the drafting friend\'s moves get a review', () => {
    let state = start([S.reginaldBeak], []);
    const reviews = (s: GameState) => s.eventHistory.filter(e => e.modifierId === S.reginaldBeak).length;
    state = chessEngine.applyMove(state, move('a2', 'a3', 'white'));
    expect(reviews(state)).toBe(1);
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    state = chessEngine.applyMove(state, move('l2', 'l3', 'white'));
    expect(reviews(state)).toBe(1);
  });
});

describe('2v1 piece batch: a revive never hands a card mark to the partner', () => {
  /** A is out; B (to move) has a pawn on k7, with the given marks, and one more piece. */
  function bRevives(marks: Partial<Piece>, id: string): GameState {
    let state = makeEmptyState([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'l3'),
      { ...makePiece('pawn', 'white', 'k7'), ...marks },
      makePiece('king', 'black', 'a8'),
    ]);
    state.board = { files: 12, ranks: 8 };
    state = activateDraftModifiers(withTwoVsOneSeats(state), [{ id, sourceColor: 'white', sourceSeat: 'B' }]);
    for (const [sq, p] of state.pieces) if ((p.isBerserker || p.isPacifist) && sq !== 'k7') state.pieces.set(sq, { ...p, isBerserker: false, isPacifist: false });
    state = { ...state, seats: { ...state.seats!, index: 2, out: ['A'] } };
    return chessEngine.applyMove(state, move('k7', 'k8', 'white', { promotion: 'rook', revive: true }));
  }

  it('Conscientious Objector: B\'s pacifist pawn revives A with a plain rook', () => {
    const state = bRevives({ isPacifist: true }, S.conscientiousObjector);
    expect(state.pieces.get('k8')).toMatchObject({ seat: 'A', type: 'rook' });
    expect(state.pieces.get('k8')!.isPacifist).toBeFalsy();
  });

  it('BOY.: B\'s Berserker pawn revives A with a plain rook, and the rage stays with B', () => {
    const state = bRevives({ isBerserker: true }, S.berserker);
    expect(state.pieces.get('k8')!.isBerserker).toBeFalsy();
    expect(ofSeat(state, 'B', p => p.isBerserker === true).map(p => p.square)).toEqual(['l3']);
  });
});
