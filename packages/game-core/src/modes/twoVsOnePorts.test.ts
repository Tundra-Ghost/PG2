import { describe, expect, it } from 'vitest';
// Registers every modifier definition.
import '../index';
import { chessEngine } from '../engine/ChessEngine';
import { listBotMoves } from '../engine/bot';
import { seededRandom } from '../engine/prng';
import { seatToMove, withTwoVsOneSeats } from '../engine/seats';
import { seatHP } from '../engine/team';
import { activateDraftModifiers } from '../engine/gameLoop';
import { getAbilityOptions } from '../engine/abilities';
import { TWO_VS_ONE_READY } from '../draft/rules';
import { MODIFIER_IDS } from '../modifiers/ids';
import { modifierRegistry } from '../modifiers/registry';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import type { GameState, Piece, Seat, Square } from '../engine/types';
import { startTwoVsOneGame } from './twoVsOneSetup';

const kings = (state: GameState) => [...state.pieces.values()].filter(p => p.type === 'king').length;

/** A 12x8 2v1 position with `id` drafted by `seat`. */
function withCard(pieces: Piece[], id: string, seat: Seat = 'A'): GameState {
  const state = makeEmptyState(pieces);
  state.board = { files: 12, ranks: 8 };
  const seated = withTwoVsOneSeats(state);
  return activateDraftModifiers(seated, [{ id, sourceColor: seat === 'bot' ? 'black' : 'white', sourceSeat: seat }]);
}

describe('2v1 ports: smoke test', () => {
  for (const id of TWO_VS_ONE_READY) {
    it(`${id} plays 100 seeded moves on 12x8 with three seats, and never removes a king itself`, () => {
      // The card for Friend A and the bot (an owned card may be drafted by both).
      const shared = modifierRegistry.get(id)?.draftScope === 'shared';
      let state = startTwoVsOneGame({ picks: { A: [id], B: [], bot: shared ? [] : [id] } }, 7);
      const random = seededRandom(11);
      for (let i = 0; i < 100 && state.status === 'active'; i++) {
        const moves = listBotMoves(state, state.turn);
        const before = kings(state);
        if (moves.length === 0) {
          state = chessEngine.passTurn(state);
          continue;
        }
        const pick = moves[Math.floor(random() * moves.length)];
        expect(chessEngine.validateMove(state, pick).valid).toBe(true);
        state = chessEngine.applyMove(state, pick);
        const captured = state.moveHistory[state.moveHistory.length - 1]?.pieceCaptured?.type === 'king' ? 1 : 0;
        expect(kings(state)).toBeGreaterThanOrEqual(before - captured);
      }
    });
  }
});

describe('2v1 ports: a friend\'s card is theirs only', () => {
  const base = () => [
    makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('pawn', 'white', 'b4'), makePiece('knight', 'white', 'e4'),
    makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'k4'), makePiece('knight', 'white', 'h4'),
    makePiece('king', 'black', 'l8'), makePiece('pawn', 'black', 'a7'),
  ];

  it('Crab Rave: A\'s pawns step sideways, B\'s do not', () => {
    const state = withCard(base(), MODIFIER_IDS.crabRave);
    expect(chessEngine.getLegalMoves(state, 'b4')).toContain('a4');
    const atB = { ...state, seats: { ...state.seats!, index: 2 } };
    expect(chessEngine.getLegalMoves(atB, 'k4')).not.toContain('l4');
  });

  it('Zerg Rush: A\'s pawns double-step from any rank, B\'s do not', () => {
    const state = withCard(base(), MODIFIER_IDS.zergRush);
    expect(chessEngine.getLegalMoves(state, 'b4')).toContain('b6');
    const atB = { ...state, seats: { ...state.seats!, index: 2 } };
    expect(chessEngine.getLegalMoves(atB, 'k4')).not.toContain('k6');
  });

  it('Reject Queen: A may not queen, B may', () => {
    const pieces = [...base().filter(p => p.square !== 'b4' && p.square !== 'k4'), makePiece('pawn', 'white', 'b7'), makePiece('pawn', 'white', 'k7')];
    const state = withCard(pieces, MODIFIER_IDS.rejectQueen);
    expect(chessEngine.validateMove(state, move('b7', 'b8', 'white', { promotion: 'queen' })).valid).toBe(false);
    const atB = { ...state, seats: { ...state.seats!, index: 2 } };
    expect(chessEngine.validateMove(atB, move('k7', 'k8', 'white', { promotion: 'queen' })).valid).toBe(true);
  });

  it('Did I Do That?: only A\'s knights have it, and only A\'s own moves tick its cooldown', () => {
    let state = withCard(base(), MODIFIER_IDS.didIDoThat);
    const atB = { ...state, seats: { ...state.seats!, index: 2 } };
    expect(getAbilityOptions(atB, 'h4')).toEqual([]);
    const oops = getAbilityOptions(state, 'e4')[0];
    expect(oops.targets).toContain('e8');
    state = chessEngine.applyMove(state, move('e4', 'e7', 'white', { ability: MODIFIER_IDS.didIDoThat }));
    const left = () => state.pieces.get('e7')!.abilityCooldowns?.[MODIFIER_IDS.didIDoThat] ?? 0;
    const start = left();
    expect(start).toBeGreaterThan(0);
    // Bot, then B: A's cooldown does not tick on B's move.
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    expect(seatToMove(state)).toBe('B');
    state = chessEngine.applyMove(state, move('k4', 'k5', 'white'));
    expect(left()).toBe(start);
    state = chessEngine.applyMove(state, move('a6', 'a5', 'black'));
    // A's own move ticks it.
    state = chessEngine.applyMove(state, move('b4', 'b5', 'white'));
    expect(left()).toBe(start - 1);
  });

  it('Retaliatory Swipe: the bot never swipes onto a friend\'s King, even one of two', () => {
    const pieces = [
      makePiece('king', 'white', 'c3'), makePiece('king', 'white', 'e1'), makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'),
      makePiece('king', 'black', 'l8'), makePiece('pawn', 'black', 'b2'),
    ];
    const state = withCard(pieces, MODIFIER_IDS.retaliatorySwipe, 'bot');
    const atBot = { ...state, seats: { ...state.seats!, index: 1 }, turn: 'black' as const };
    expect(getAbilityOptions(atBot, 'b2')[0]?.targets ?? []).not.toContain('c3');
    expect(chessEngine.validateMove(atBot, move('b2', 'c3', 'black', { ability: MODIFIER_IDS.retaliatorySwipe })).valid).toBe(false);
  });

  it('Retaliatory Swipe: reads the 12-file board', () => {
    const pieces = [...base(), makePiece('pawn', 'white', 'k6'), makePiece('rook', 'black', 'l5')];
    const state = withCard(pieces, MODIFIER_IDS.retaliatorySwipe, 'B');
    const atB = { ...state, seats: { ...state.seats!, index: 2 } };
    expect(getAbilityOptions(atB, 'k6')[0]?.targets).toEqual(['l5']);
  });

  it('the bot\'s copy covers the bot\'s pieces only', () => {
    const pieces = [...base(), makePiece('pawn', 'black', 'f5')];
    const state = withCard(pieces, MODIFIER_IDS.crabRave, 'bot');
    expect(chessEngine.getLegalMoves(state, 'b4')).not.toContain('a4');
    const atBot = { ...state, seats: { ...state.seats!, index: 1 }, turn: 'black' as const };
    expect(chessEngine.getLegalMoves(atBot, 'f5')).toContain('e5');
  });

  it('a card pauses while its friend is out', () => {
    const state = withCard(base(), MODIFIER_IDS.crabRave);
    const aOut = { ...state, seats: { ...state.seats!, out: ['A' as Seat], actingFor: undefined, index: 2 } };
    // A's pieces are frozen, and the card no longer covers anyone.
    expect(chessEngine.getLegalMoves(aOut, 'b4')).toEqual([]);
    expect(chessEngine.getLegalMoves(aOut, 'k4')).not.toContain('l4');
  });
});

describe('2v1: pieces a card makes or turns get a seat', () => {
  const base = () => [
    makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('pawn', 'white', 'b4'),
    makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('pawn', 'white', 'k4'),
    makePiece('king', 'black', 'l8'), makePiece('pawn', 'black', 'a7'),
  ];
  const seated = () => {
    const state = makeEmptyState(base());
    state.board = { files: 12, ranks: 8 };
    return withTwoVsOneSeats(state);
  };
  /** Drops a piece in mid-game, as a card would: no seat, or the old team's seat. */
  const drop = (state: GameState, piece: Piece): GameState => {
    const pieces = new Map(state.pieces);
    pieces.set(piece.square, piece);
    return { ...state, pieces };
  };

  it('a white piece made on a friend\'s move goes to that friend and counts for their HP', () => {
    let state = drop(seated(), makePiece('knight', 'white', 'k6'));
    // A turned one of the bot's pieces: it still carries the bot's seat.
    state = drop(state, { ...makePiece('rook', 'white', 'f6'), seat: 'bot' });
    state = chessEngine.applyMove(state, move('b4', 'b5', 'white'));
    expect(state.pieces.get('k6')!.seat).toBe('A');
    expect(state.pieces.get('f6')!.seat).toBe('A');
    expect(seatHP(state, 'A')).toBe(1 + 3 + 5);
  });

  it('a white piece made on the bot\'s move goes to the friend whose half it stands on', () => {
    let state: GameState = { ...seated(), seats: { ...seated().seats!, index: 1 }, turn: 'black' };
    state = drop(drop(state, makePiece('knight', 'white', 'k6')), makePiece('bishop', 'white', 'b6'));
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    expect(state.pieces.get('k6')!.seat).toBe('B');
    expect(state.pieces.get('b6')!.seat).toBe('A');
  });

  it('a black piece goes to the bot, and an out friend\'s share goes to the partner', () => {
    let state: GameState = { ...seated(), seats: { ...seated().seats!, index: 1, out: ['A'] }, turn: 'black' };
    state = drop(drop(state, { ...makePiece('knight', 'black', 'd6'), seat: 'A' }), makePiece('bishop', 'white', 'b6'));
    state = chessEngine.applyMove(state, move('a7', 'a6', 'black'));
    expect(state.pieces.get('d6')!.seat).toBe('bot');
    expect(state.pieces.get('b6')!.seat).toBe('B');
  });
});

describe('2v1 ports batch 2: piece swaps change the drafting friend\'s army only', () => {
  const army = () => [
    makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('knight', 'white', 'b1'), makePiece('bishop', 'white', 'd1'), makePiece('queen', 'white', 'e1'), makePiece('rook', 'white', 'f1'),
    makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('knight', 'white', 'g1'), makePiece('bishop', 'white', 'i1'), makePiece('queen', 'white', 'k1'), makePiece('rook', 'white', 'l1'),
    makePiece('king', 'black', 'h8'), makePiece('knight', 'black', 'b8'), makePiece('bishop', 'black', 'd8'), makePiece('queen', 'black', 'e8'), makePiece('rook', 'black', 'a8'),
  ];
  const typeAt = (state: GameState, sq: Square) => state.pieces.get(sq)!.type;

  const swaps: [string, string, string][] = [
    [MODIFIER_IDS.knightRider, 'knight', 'nightrider'],
    [MODIFIER_IDS.lawrenceOfArabia, 'knight', 'camel'],
    [MODIFIER_IDS.elephantInTheRoom, 'bishop', 'elephant'],
  ];
  for (const [id, from, to] of swaps) {
    it(`${id}: B's ${from}s become ${to}s; A's and the bot's stay`, () => {
      const state = withCard(army(), id, 'B');
      const square = (seat: 'A' | 'B' | 'bot') => [...state.pieces.values()].find(p => p.seat === seat && (p.type === from || p.type === to))!.square;
      expect(typeAt(state, square('B'))).toBe(to);
      expect(typeAt(state, square('A'))).toBe(from);
      expect(typeAt(state, square('bot'))).toBe(from);
    });
  }

  it('Slay Queen: only A\'s queen becomes an Amazon, and counts 12 HP', () => {
    const state = withCard(army(), MODIFIER_IDS.slayQueen, 'A');
    expect(state.pieces.get('e1')!.isAmazon).toBe(true);
    expect(state.pieces.get('k1')!.isAmazon).toBeFalsy();
    expect(state.pieces.get('e8')!.isAmazon).toBeFalsy();
    expect(seatHP(state, 'A')).toBe(3 + 3 + 12 + 5);
  });

  it('Hopscotch and Overseas Hire: one of the drafting friend\'s rooks changes, never the partner\'s', () => {
    for (const [id, type] of [[MODIFIER_IDS.hopscotch, 'grasshopper'], [MODIFIER_IDS.overseasHire, 'cannon']] as const) {
      const state = withCard(army(), id, 'B');
      expect(typeAt(state, 'l1')).toBe(type);
      expect(typeAt(state, 'f1')).toBe('rook');
      expect(typeAt(state, 'a8')).toBe('rook');
    }
  });

  it('the bot\'s copy changes the bot\'s pieces only', () => {
    const state = withCard(army(), MODIFIER_IDS.knightRider, 'bot');
    expect(typeAt(state, 'b8')).toBe('nightrider');
    expect(typeAt(state, 'b1')).toBe('knight');
    expect(typeAt(state, 'g1')).toBe('knight');
  });
});

describe('2v1 ports batch 2: a random rook swap picks one of the drafting friend\'s rooks', () => {
  it('B with two rooks: exactly one becomes a cannon; A\'s rook stays', () => {
    const state = withCard([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('rook', 'white', 'f1'),
      makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'), makePiece('rook', 'white', 'g1'), makePiece('rook', 'white', 'l1'),
      makePiece('king', 'black', 'h8'),
    ], MODIFIER_IDS.overseasHire, 'B');
    expect([state.pieces.get('g1')!.type, state.pieces.get('l1')!.type].sort()).toEqual(['cannon', 'rook']);
    expect(state.pieces.get('f1')!.type).toBe('rook');
  });
});
