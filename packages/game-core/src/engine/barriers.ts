import type { Barrier, Color, GameState, Square, TileState } from './types';
import { getLegalMovesForPiece, isInCheck } from './moveGenerator';
import { validateMove } from './moveValidator';
import { asPieceTurn } from './seats';
import { withMoveRulesOff } from './moveRuleGuard';

/**
 * Timed blocked squares: a Dirt Hut wall (MOD-C018) or a flock of birds
 * (MOD-A009). Like Gerald's statue (engine/statue.ts) a barrier is a void
 * square, so nothing can land on it or slide through it and it blocks lines
 * of check. Unlike the statue it goes away on its own.
 */
export type { Barrier };

export function getBarrier(state: GameState, sq: Square): Barrier | undefined {
  return state.tiles.get(sq)?.barrier;
}

export function getBarriers(state: GameState, kind?: Barrier['kind']): { square: Square; barrier: Barrier }[] {
  const result: { square: Square; barrier: Barrier }[] = [];
  for (const [square, tile] of state.tiles) {
    if (tile.barrier && (!kind || tile.barrier.kind === kind)) result.push({ square, barrier: tile.barrier });
  }
  return result;
}

/** An empty, real square a barrier may go on: no piece, not void, no Lava. */
export function canHoldBarrier(state: GameState, sq: Square): boolean {
  if (state.pieces.has(sq)) return false;
  const tile = state.tiles.get(sq);
  if (tile?.isVoid || tile?.storm) return false;
  return !(tile?.effects.some(e => e.type === 'lava') ?? false);
}

/** Puts a barrier on each square (mutates `next`). */
export function placeBarriers(next: GameState, squares: Square[], barrier: Barrier): void {
  for (const sq of squares) {
    const tile = next.tiles.get(sq) ?? { square: sq, effects: [] };
    next.tiles.set(sq, { ...tile, barrier, isVoid: true });
  }
}

/** True while something other than a barrier keeps this tile void. */
function otherVoid(tile: TileState): boolean {
  return tile.storm === 'active' || tile.statue === true || tile.isClosed === true;
}

/** Removes the barrier from `sq` (mutates `next`), keeping other tile flags. */
export function clearBarrier(next: GameState, sq: Square): void {
  const tile = next.tiles.get(sq);
  if (!tile?.barrier) return;
  const { barrier: _b, isVoid: _v, ...rest } = tile;
  const keep: TileState = otherVoid(tile) ? { ...rest, isVoid: true } : rest;
  const { square: _s, effects, ...flags } = keep;
  if (effects.length === 0 && !Object.values(flags).some(Boolean)) next.tiles.delete(sq);
  else next.tiles.set(sq, keep);
}

/**
 * Lifts every barrier of `kind` whose time is up (turnNumber reached).
 * Returns the squares freed, or none.
 */
export function liftExpiredBarriers(state: GameState, kind: Barrier['kind']): { state: GameState; lifted: Square[] } {
  const due = getBarriers(state, kind).filter(b => state.turnNumber >= b.barrier.until);
  if (due.length === 0) return { state, lifted: [] };
  const waiting: Color = state.turn === 'white' ? 'black' : 'white';
  const next = { ...state, tiles: new Map(state.tiles) };
  const lifted: Square[] = [];
  for (const { square } of due) {
    // A barrier that shields the waiting side's King from check stays one
    // more turn: lifting it would leave a King in check off its turn.
    const tile = next.tiles.get(square)!;
    clearBarrier(next, square);
    if (isInCheck(next, waiting)) next.tiles.set(square, tile);
    else lifted.push(square);
  }
  return lifted.length === 0 ? { state, lifted } : { state: next, lifted };
}

/** Squares the King of `color` may legally move to, as if it were its turn. */
function kingMoveCount(state: GameState, color: Color): number {
  // Plain legal King moves: a curse that limits this turn's moves must not make a
  // King look already stuck, or a wall could shut it in for good.
  return withMoveRulesOff(() => countKingMoves(state, color));
}

function countKingMoves(state: GameState, color: Color): number {
  let count = 0;
  for (const king of state.pieces.values()) {
    if (king.type !== 'king' || king.color !== color) continue;
    // 2v1: each King is asked on its own seat's turn.
    const asTurn = asPieceTurn(state, king);
    count += getLegalMovesForPiece(asTurn, king).filter(to =>
      validateMove(asTurn, { from: king.square, to, playerColor: color }).valid,
    ).length;
  }
  return count;
}

/**
 * True when putting barriers on `squares` would take away the last legal
 * move of either King (Dirt Hut and The Birds never do that).
 */
export function cutsOffAKing(state: GameState, squares: Square[]): boolean {
  const after = { ...state, tiles: new Map(state.tiles) };
  placeBarriers(after, squares, { kind: 'wall', until: Infinity });
  for (const color of ['white', 'black'] as const) {
    if (kingMoveCount(state, color) > 0 && kingMoveCount(after, color) === 0) return true;
  }
  return false;
}
