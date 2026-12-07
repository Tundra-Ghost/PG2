import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { withTwoVsOneSeats } from '../engine/seats';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import type { GameState, Piece } from '../engine/types';
import { activateDraftModifiers } from '../engine/gameLoop';
import { botView } from '../engine/bot';
import { seatHP } from '../engine/team';
import { settleTwoVsOne } from '../engine/elimination';
import { redactForViewer } from '../net/redact';
import { modifierRegistry } from '../modifiers/registry';
import type { ModifierDefinition } from '../modifiers/types';
import { createTwoVsOneState } from './twoVsOneSetup';
import { TWO_VS_ONE_BOT_TIME_MS, TWO_VS_ONE_OPENING_BOT_MOVES, TWO_VS_ONE_OPENING_TIME_MS, getTwoVsOneBotMove, twoVsOneBotTimeMs } from './twoVsOneBot';

function botToMove(pieces: Piece[], slot = 1): GameState {
  const state = makeEmptyState(pieces);
  state.board = { files: 12, ranks: 8 };
  const seated = withTwoVsOneSeats(state);
  return { ...seated, seats: { ...seated.seats!, index: slot }, turn: 'black' };
}

describe('2v1 bot', () => {
  it('finds a mate in one on a friend\'s last king', () => {
    // A's only king on a1 is boxed in by its pawns; Rf8-f1 mates it (the bishop guards f1).
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'a2'), makePiece('pawn', 'white', 'b2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l3'), makePiece('pawn', 'white', 'j3'),
      makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'f8'), makePiece('bishop', 'black', 'd3'),
    ], 3);
    const move = getTwoVsOneBotMove(state, { random: () => 0 });
    expect(move).toMatchObject({ from: 'f8', to: 'f1' });
    expect(chessEngine.applyMove(state, move!).seats?.out).toEqual(['A']);
  });

  it('takes a free king from a friend with two kings', () => {
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'd4'), makePiece('pawn', 'white', 'a2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
      makePiece('king', 'black', 'h8'), makePiece('knight', 'black', 'b5'),
    ]);
    // One ply: a deeper search finds Nc3, which knocks Friend A out a cycle later (a better move).
    expect(getTwoVsOneBotMove(state, { random: () => 0, depth: 1 })).toMatchObject({ from: 'b5', to: 'd4' });
  });

  it('searching deeper, sets up a knockout instead: Nc3 threatens Nxa2 before Friend A moves again', () => {
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'd4'), makePiece('pawn', 'white', 'a2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
      makePiece('king', 'black', 'h8'), makePiece('knight', 'black', 'b5'),
    ]);
    expect(getTwoVsOneBotMove(state, { random: () => 0, depth: 3, timeBudgetMs: Infinity })).toMatchObject({ from: 'b5', to: 'c3' });
  });

  it('with no capture search (quietPlies 0, a harness setting) it still plays a legal move', () => {
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'd4'), makePiece('pawn', 'white', 'a2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
      makePiece('king', 'black', 'h8'), makePiece('knight', 'black', 'b5'),
    ]);
    const move = getTwoVsOneBotMove(state, { random: () => 0, depth: 2, timeBudgetMs: Infinity, quietPlies: 0 });
    expect(move && chessEngine.validateMove(state, move).valid).toBe(true);
  });

  it('slips: with a slip rate it sometimes plays a seeded random legal move, the same one on a replay', () => {
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'd4'), makePiece('pawn', 'white', 'a2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
      makePiece('king', 'black', 'h8'), makePiece('knight', 'black', 'b5'),
    ]);
    const always = getTwoVsOneBotMove(state, { random: () => 0, depth: 1, timeBudgetMs: Infinity, slip: 1 })!;
    expect(chessEngine.validateMove(state, always).valid).toBe(true);
    expect(getTwoVsOneBotMove(state, { random: () => 0.9, depth: 1, timeBudgetMs: Infinity, slip: 1 })).toEqual(always);
    // No slip: the best move.
    expect(getTwoVsOneBotMove(state, { random: () => 0, depth: 1, timeBudgetMs: Infinity, slip: 0 })).toMatchObject({ from: 'b5', to: 'd4' });
    // Across many games (seeds), a 20% rate slips about a fifth of the time.
    let slips = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = { ...state, prngSeed: seed };
      const move = getTwoVsOneBotMove(s, { random: () => 0, depth: 1, timeBudgetMs: Infinity, slip: 0.2 })!;
      if (!(move.from === 'b5' && move.to === 'd4')) slips++;
    }
    expect(slips).toBeGreaterThan(20);
    expect(slips).toBeLessThan(60);
  });

  it('never leaves its own king in check', () => {
    // A friend's rook pins the bot's knight to its king.
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'b1'), makePiece('rook', 'white', 'e1'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
      makePiece('king', 'black', 'e8'), makePiece('knight', 'black', 'e5'), makePiece('pawn', 'black', 'a7'),
    ]);
    for (let seed = 0; seed < 5; seed++) {
      const move = getTwoVsOneBotMove(state, { random: () => seed / 5 })!;
      expect(chessEngine.validateMove(state, move).valid).toBe(true);
      expect(move.from).not.toBe('e5');
    }
  });

  it('replies inside the time budget on the 12x8 start', () => {
    const start = createTwoVsOneState(5);
    const afterA = chessEngine.applyMove(start, { from: 'e2', to: 'e4', playerColor: 'white' });
    const began = Date.now();
    const move = getTwoVsOneBotMove(afterA);
    // One ply always finishes, even past the budget (documented); deeper plies stop at it.
    expect(Date.now() - began).toBeLessThan(TWO_VS_ONE_BOT_TIME_MS * 3);
    expect(move && chessEngine.validateMove(afterA, move).valid).toBe(true);
  });

  it('thinks less in the opening, so early moves come quickly', () => {
    const start = createTwoVsOneState(5);
    const afterA = chessEngine.applyMove(start, { from: 'e2', to: 'e4', playerColor: 'white' });
    expect(twoVsOneBotTimeMs(afterA)).toBe(TWO_VS_ONE_OPENING_TIME_MS);
    expect(TWO_VS_ONE_OPENING_TIME_MS).toBeLessThan(TWO_VS_ONE_BOT_TIME_MS);
    // A smaller budget is never raised.
    expect(twoVsOneBotTimeMs(afterA, 50)).toBe(50);
    const later = { ...afterA, ownMoves: { white: 20, black: TWO_VS_ONE_OPENING_BOT_MOVES } };
    expect(twoVsOneBotTimeMs(later)).toBe(TWO_VS_ONE_BOT_TIME_MS);
    expect(twoVsOneBotTimeMs(later, 300)).toBe(300);
  });

  it('a search cut off by time still plays a sound, legal move', () => {
    // The mate in one from above is found even when the deeper search has no time.
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'a2'), makePiece('pawn', 'white', 'b2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l3'), makePiece('pawn', 'white', 'j3'),
      makePiece('king', 'black', 'h8'), makePiece('rook', 'black', 'f8'), makePiece('bishop', 'black', 'd3'),
    ], 3);
    expect(getTwoVsOneBotMove(state, { timeBudgetMs: 0, random: () => 0 })).toMatchObject({ from: 'f8', to: 'f1' });
    const start = createTwoVsOneState(5);
    const afterA = chessEngine.applyMove(start, { from: 'e2', to: 'e4', playerColor: 'white' });
    for (const budget of [0, 5, 20]) {
      const move = getTwoVsOneBotMove(afterA, { timeBudgetMs: budget });
      expect(move && chessEngine.validateMove(afterA, move).valid).toBe(true);
    }
  });

  it('a deeper search cut off part way keeps what it found', () => {
    // Nxg4 wins a pawn at one ply, but B's h3 pawn takes the knight back at two.
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'b1'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'g4'), makePiece('pawn', 'white', 'h3'),
      makePiece('king', 'black', 'e8'), makePiece('knight', 'black', 'f6'),
    ]);
    const greedy = { from: 'f6', to: 'g4' };
    expect(getTwoVsOneBotMove(state, { depth: 1, random: () => 0 })).toMatchObject(greedy);
    expect(getTwoVsOneBotMove(state, { timeBudgetMs: Infinity, random: () => 0 })).not.toMatchObject(greedy);
    // Count how often a full think reads the clock, then run out of time half way through.
    let reads = 0;
    getTwoVsOneBotMove(state, { timeBudgetMs: 1000, random: () => 0, now: () => (reads++, 0) });
    let left = Math.floor(reads / 2);
    const cut = getTwoVsOneBotMove(state, { timeBudgetMs: 1000, random: () => 0, now: () => (left-- > 0 ? 0 : 10_000) });
    expect(left).toBeLessThan(0);
    expect(cut).not.toMatchObject(greedy);
  });

  it('the same seed gives the same moves', () => {
    const play = () => {
      let state = createTwoVsOneState(42);
      const moves: string[] = [];
      state = chessEngine.applyMove(state, { from: 'c2', to: 'c3', playerColor: 'white' });
      const move = getTwoVsOneBotMove(state, { depth: 1 })!;
      moves.push(`${move.from}${move.to}`);
      return moves;
    };
    expect(play()).toEqual(play());
  });

  it('does not move on a friend\'s turn', () => {
    expect(getTwoVsOneBotMove(createTwoVsOneState(1))).toBeNull();
  });
});

describe('2v1 bot view keeps friend HP', () => {
  // A test card that hides all of A's non-king pieces from the bot.
  const HIDE_A = 'TEST-HIDE-A';
  modifierRegistry.register({
    id: HIDE_A,
    name: 'Hide A',
    getHiddenPieces: (state: GameState) => [...state.pieces.values()].filter(p => p.seat === 'A' && p.type !== 'king').map(p => p.id),
  } as unknown as ModifierDefinition);

  it('a friend whose pieces are all hidden keeps their real HP, and is not out, in the bot\'s view', () => {
    const real = activateDraftModifiers(
      botToMove([
        makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('rook', 'white', 'b3'), makePiece('pawn', 'white', 'd2'),
        makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
        makePiece('king', 'black', 'h8'), makePiece('knight', 'black', 'f6'),
      ]),
      [{ id: HIDE_A, sourceColor: 'white', sourceSeat: 'A' }],
    );
    const view = botView(real, 'black');
    expect(view.pieces.has('b3')).toBe(false);
    expect(view.pieces.has('d2')).toBe(false);
    expect(seatHP(real, 'A')).toBe(6);
    expect(seatHP(view, 'A')).toBe(6);
    expect(seatHP(view, 'B')).toBe(1);
    expect(settleTwoVsOne(view).seats!.out).toEqual([]);
    // The bot still finds a legal move on the real board.
    const move = getTwoVsOneBotMove(real, { random: () => 0 });
    expect(chessEngine.validateMove(real, move!).valid).toBe(true);
  });

  it('a view with nothing unseen carries no HP offset', () => {
    const state = botToMove([
      makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'), makePiece('pawn', 'white', 'b2'),
      makePiece('king', 'white', 'k1'), makePiece('king', 'white', 'l1'), makePiece('pawn', 'white', 'k2'),
      makePiece('king', 'black', 'h8'),
    ]);
    expect(redactForViewer(state, 'black').unseenHP).toBeUndefined();
  });
});
