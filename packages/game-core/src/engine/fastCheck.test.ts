import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import { applyMoveInternal, buildMove, getValidPromotionTypes, simulateMove } from './gameLoop';
import { botView, listBotMoves } from './bot';
import { startTwoVsOneGame } from '../modes/twoVsOneSetup';
import { MODIFIER_IDS } from '../modifiers/ids';
import { getAttackSquares, getLegalMovesForPiece, isInCheck, isSquareAttacked } from './moveGenerator';
import { seededRandom } from './prng';
import { modifierRegistry } from '../modifiers/registry';
import type { Color, GameState } from './types';

/** Random games, some with cards, to compare the fast check tests with the full attack lists. */
function* randomPositions(games: number): Generator<GameState> {
  const ids = [...modifierRegistry.getAll()].map(d => d.id).sort();
  for (let g = 0; g < games; g++) {
    const random = seededRandom(g * 13 + 5);
    let state = chessEngine.getInitialState();
    if (g % 2) state = chessEngine.activateDraftModifiers(state, [0, 1].map(i => ({ id: ids[Math.floor(random() * ids.length)], sourceColor: (i ? 'black' : 'white') as Color })));
    state = chessEngine.beginTurn(state);
    for (let ply = 0; ply < 40 && state.status === 'active'; ply++) {
      yield state;
      const moves = [...state.pieces.values()].filter(p => p.color === state.turn).flatMap(p => chessEngine.getLegalMoves(state, p.square).map(to => buildMove(state, p.square, to)));
      if (!moves.length) break;
      state = chessEngine.applyMove(state, moves[Math.floor(random() * moves.length)]);
    }
  }
}

/** 2v1 games from the start, random moves: seats, frozen pieces, two kings. */
function* twoVsOnePositions(games: number): Generator<GameState> {
  for (let g = 0; g < games; g++) {
    const random = seededRandom(g * 17 + 3);
    let state = startTwoVsOneGame({ picks: { A: [], B: [], bot: [] } }, g + 1);
    for (let ply = 0; ply < 40 && state.status === 'active'; ply++) {
      yield state;
      const moves = listBotMoves(state, state.turn);
      if (!moves.length) break;
      state = chessEngine.applyMove(state, moves[Math.floor(random() * moves.length)]);
    }
  }
}

/** The bots' own view under fog (It's Dark And I'm Scared): hidden enemy pieces are off the board. */
function* foggedViews(games: number): Generator<GameState> {
  for (let g = 0; g < games; g++) {
    const random = seededRandom(g * 29 + 1);
    let state = chessEngine.beginTurn(chessEngine.activateModifiers(chessEngine.getInitialState(), [MODIFIER_IDS.darkAndScared]));
    for (let ply = 0; ply < 30 && state.status === 'active'; ply++) {
      yield botView(state, state.turn);
      const moves = listBotMoves(state, state.turn);
      if (!moves.length) break;
      state = chessEngine.applyMove(state, moves[Math.floor(random() * moves.length)]);
    }
  }
}

describe('fast check tests', () => {
  it('isInCheck and isSquareAttacked agree with the full attack lists', () => {
    for (const state of randomPositions(24)) {
      for (const color of ['white', 'black'] as Color[]) {
        const other: Color = color === 'white' ? 'black' : 'white';
        const attacked = getAttackSquares(state, other);
        const king = [...state.pieces.values()].find(p => p.color === color && p.type === 'king');
        if (king && !state.seats) expect(isInCheck(state, color)).toBe(attacked.has(king.square));
        for (const sq of ['e4', 'd5', 'f7', 'c2'] as const) expect(isSquareAttacked(state, sq, other)).toBe(attacked.has(sq));
      }
    }
  });

  it('simulateMove gives the same board as applyMoveInternal and leaves the state alone', () => {
    for (const state of randomPositions(8)) {
      const before = JSON.stringify([...state.pieces], null, 0) + JSON.stringify([...state.tiles]) + JSON.stringify(state.flags);
      for (const piece of state.pieces.values()) {
        if (piece.color !== state.turn) continue;
        for (const to of getLegalMovesForPiece(state, piece)) {
          const move = buildMove(state, piece.square, to);
          const fast = simulateMove(state, move);
          const full = applyMoveInternal(state, move);
          expect([...fast.pieces].sort()).toEqual([...full.pieces].sort());
          expect(fast.flags).toEqual(full.flags);
          expect([...fast.tiles].sort()).toEqual([...full.tiles].sort());
        }
      }
      expect(JSON.stringify([...state.pieces], null, 0) + JSON.stringify([...state.tiles]) + JSON.stringify(state.flags)).toBe(before);
    }
  }, 20_000);

  // Heavy: every legal move in 42 seeded positions with random drafts. Card costs change which drafts are built, so its time moves with balance changes; it took 3 to 4.5 s on a busy machine and hit the 5 s default on CI.
  it('the bots\' move list matches getLegalMoves then validateMove, cards and all', () => {
    for (const state of [...randomPositions(30), ...twoVsOnePositions(6), ...foggedViews(6)]) {
      const color = state.turn;
      const slow: string[] = [];
      for (const piece of state.pieces.values()) {
        if (piece.color !== color) continue;
        for (const to of chessEngine.getLegalMoves(state, piece.square)) {
          const move = buildMove(state, piece.square, to);
          move.playerColor = color;
          if (chessEngine.isPromotionMove(state, piece.square, to)) {
            const [best] = getValidPromotionTypes(state, piece.square, to);
            if (!best) continue;
            move.promotion = best;
          }
          if (chessEngine.validateMove(state, move).valid) slow.push(`${move.from}${move.to}${move.promotion ?? ''}`);
        }
      }
      const fast = listBotMoves(state, color).filter(m => !m.ability).map(m => `${m.from}${m.to}${m.promotion ?? ''}`);
      expect(fast.sort()).toEqual(slow.sort());
    }
  }, 20_000);
});
