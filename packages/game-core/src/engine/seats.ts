import type { Color, GameState, Piece, Seat, SeatModel } from './types';
import { FILE_LETTERS } from './board';
import { positionKey } from './gameLoop';

/**
 * The 2v1 turn model (#256, docs/modes/2v1.md). Two friends (seats A and B)
 * play one team against the bot. The order is A, Bot, B, Bot, then repeat.
 *
 * A state with no `seats` is a normal two-player game and nothing here
 * applies. In 2v1 the colours are the teams: both friends play white and the
 * bot plays black, so the partner's pieces block like your own and can never
 * be captured (friendly fire is off). Each piece carries its seat, and only
 * the seat to move may move its pieces.
 */

export const TWO_VS_ONE_ORDER: readonly Seat[] = ['A', 'bot', 'B', 'bot'];

export const SEAT_TEAMS: Readonly<Record<Seat, Color>> = { A: 'white', B: 'white', bot: 'black' };

const SEAT_NAMES: Readonly<Record<Seat, string>> = { A: 'Friend A', B: 'Friend B', bot: 'The bot' };

/** A fresh 2v1 turn model: Friend A to move, cycle 1. */
export function createTwoVsOneSeats(): SeatModel {
  return { order: [...TWO_VS_ONE_ORDER], index: 0, cycle: 1, out: [] };
}

/** True in 2v1. This is the mode flag: a state without seats plays as normal chess. */
export function isTwoVsOne(state: Pick<GameState, 'seats'>): boolean {
  return state.seats !== undefined;
}

/** The seat to move, or null in a normal game. */
export function seatToMove(state: Pick<GameState, 'seats'>): Seat | null {
  const seats = state.seats;
  return seats ? seats.actingFor ?? seats.order[seats.index] : null;
}

export function seatName(seat: Seat): string {
  return SEAT_NAMES[seat];
}

/** Whose piece it is, for event text: the seat in 2v1 ("Friend A's"), the colour otherwise ("white"). */
export function ownerWord(state: Pick<GameState, 'seats'>, piece: Pick<Piece, 'color' | 'seat'>): string {
  return state.seats && piece.seat ? `${seatName(piece.seat)}'s` : piece.color;
}

/** What to call the side to move in the feed: a seat in 2v1, a colour otherwise. */
export function moverName(state: GameState): string {
  const seat = seatToMove(state);
  if (seat) return seatName(seat);
  return state.turn === 'white' ? 'White' : 'Black';
}

/**
 * True if the piece may move this turn: always in a normal game; in 2v1 only
 * the seat to move's own pieces. Pieces a card makes get a seat when the
 * move settles (settleTwoVsOne); until then a piece with no seat belongs to
 * whichever seat of its team is moving, so it is never stuck. Frozen pieces
 * never move.
 */
export function isSeatToMovePiece(state: GameState, piece: Piece): boolean {
  const seat = seatToMove(state);
  if (seat === null) return true;
  // Frozen pieces (their friend is out) never move.
  if (piece.seat !== undefined && state.seats!.out.includes(piece.seat)) return false;
  return piece.seat === undefined ? piece.color === SEAT_TEAMS[seat] : piece.seat === seat;
}

/**
 * The state as if it were `piece`'s turn: its team to move and, in 2v1, its
 * own seat. Used to ask what a piece could do off its turn.
 */
export function asPieceTurn(state: GameState, piece: Piece): GameState {
  const seats = state.seats;
  if (!seats) return state.turn === piece.color ? state : { ...state, turn: piece.color };
  const seat = piece.seat ?? (piece.color === 'black' ? 'bot' : seatToMove(state) !== 'bot' ? seatToMove(state)! : 'A');
  const index = seats.order.indexOf(seat);
  if (state.turn === piece.color && seats.index === index) return state;
  return { ...state, turn: piece.color, seats: { ...seats, index } };
}

/**
 * The order index of the next turn after the one at `index`, skipping seats
 * that are out. When a friend is out, the bot turn right after them is
 * skipped too (Default, owner to confirm), so with B out the order is A, Bot,
 * A, Bot and the bot never moves twice in a row. `wraps` counts how many
 * times the order went past its end, which is how many cycles finished.
 */
export function nextSeatIndex(seats: SeatModel, index = seats.index): { index: number; wraps: number } {
  const step = index + 1 >= seats.order.length ? { index: 0, wraps: 1 } : { index: index + 1, wraps: 0 };
  const settled = settleSeatIndex(seats, step.index);
  return { index: settled.index, wraps: settled.wraps + step.wraps };
}

/**
 * The first playable order index from `index` on, itself included: skips
 * out seats, each with the bot turn right after it.
 */
export function settleSeatIndex(seats: SeatModel, index = seats.index): { index: number; wraps: number } {
  const { order } = seats;
  const out = new Set(seats.out);
  let i = index;
  let wraps = 0;
  const step = () => {
    i += 1;
    if (i >= order.length) {
      i = 0;
      wraps += 1;
    }
  };
  for (let guard = 0; guard < order.length * 2; guard++) {
    const seat = order[i];
    if (!out.has(seat)) return { index: i, wraps };
    step();
    // A skipped friend takes the bot turn after them with them.
    if (seat !== 'bot' && order[i] === 'bot') step();
  }
  return { index: i, wraps };
}

/**
 * Hands the turn to the next seat on `next` (mutates it). An extra turn keeps
 * the seat. Sets `turn` to the new seat's team, so every colour-based rule
 * reads the right side. No-op in a normal game.
 */
export function advanceSeat(next: GameState, keepSeat = false): void {
  const seats = next.seats;
  if (!seats) return;
  if (keepSeat) {
    next.seats = { ...seats, out: [...seats.out] };
    return;
  }
  const { index, wraps } = nextSeatIndex(seats);
  next.seats = { order: seats.order, index, cycle: seats.cycle + wraps, out: [...seats.out] };
  next.turn = SEAT_TEAMS[seats.order[index]];
}

/**
 * Turns in one cycle that seats actually play, after skips for out seats.
 * 4 in a full 2v1 game, 2 with one friend out. A normal game has 2.
 */
export function turnsPerCycle(state: GameState): number {
  const seats = state.seats;
  if (!seats) return 2;
  // Walk one cycle from its first playable turn and count the turns played.
  let { index } = nextSeatIndex(seats, seats.order.length - 1);
  let count = 1;
  while (count <= seats.order.length) {
    const step = nextSeatIndex(seats, index);
    if (step.wraps > 0) break;
    index = step.index;
    count += 1;
  }
  return count;
}

/** The round number cards read: the cycle in 2v1, the full-move number otherwise. */
export function roundNumber(state: GameState): number {
  return state.seats ? state.seats.cycle : state.flags.fullMoveNumber;
}

/** Moves in a row without a capture or pawn move before a draw: 50 rounds (100 in chess, 200 in 2v1). */
export function noProgressMoveLimit(state: GameState): number {
  return state.seats ? 50 * state.seats.order.length : 100;
}

/**
 * Turns a set-up position into a 2v1 game: the turn model, A to move, and a
 * seat on every piece. White pieces on the left half of the board belong to
 * Friend A, the right half to Friend B; black pieces are the bot's. Pieces
 * that already have a seat keep it. No castling in 2v1.
 */
export function withTwoVsOneSeats(state: GameState): GameState {
  const files = state.board?.files ?? 8;
  const half = Math.floor(files / 2);
  const pieces = new Map(state.pieces);
  for (const [sq, piece] of pieces) {
    if (piece.seat) continue;
    const seat: Seat = piece.color === 'black' ? 'bot' : FILE_LETTERS.indexOf(sq[0]) < half ? 'A' : 'B';
    pieces.set(sq, { ...piece, seat });
  }
  const result: GameState = {
    ...state,
    pieces,
    seats: createTwoVsOneSeats(),
    turn: 'white',
    flags: {
      ...state.flags,
      castlingRights: { white: { kingSide: false, queenSide: false }, black: { kingSide: false, queenSide: false } },
    },
  };
  // The 2v1 start counts toward repetition, in place of the old start.
  result.positionHistory = { [positionKey(result)]: 1 };
  return result;
}
