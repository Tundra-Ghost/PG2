import type { Color, GameState, Seat } from './types';
import { cloneState, startTurn } from './gameLoop';
import { knockOut, partnerOf, settleTwoVsOne } from './elimination';
import { SEAT_TEAMS, seatToMove } from './seats';
import { isSeatOut } from './team';

/** Ends an active game: the given side gives up. */
export function resign(state: GameState, color: Color): GameState {
  if (state.status !== 'active') return state;
  const next = cloneState(state);
  next.status = 'resigned';
  next.resignedBy = color;
  return next;
}

/**
 * A seat gives up. Outside 2v1 (or for the bot) this is resign(). In 2v1 a
 * friend who resigns goes out, as if eliminated, and can be revived. If the
 * partner is already out, the team loses.
 */
export function resignSeat(state: GameState, seat: Seat): GameState {
  if (state.status !== 'active') return state;
  if (!state.seats || seat === 'bot') return resign(state, SEAT_TEAMS[seat]);
  if (isSeatOut(state, seat)) return state;
  if (isSeatOut(state, partnerOf(seat))) return resign(state, 'white');
  const wasMoving = seatToMove(state) === seat;
  const next = settleTwoVsOne(knockOut(state, seat, 'resigns'));
  // The turn moved on (or back to the slot's owner): start it.
  return wasMoving ? startTurn(next) : next;
}

/**
 * Ends an active game because `color` ran out of time (#255). The opponent
 * wins, unless they have nothing but a King left: then nobody could have
 * won, so it is a draw.
 */
export function flagOnTime(state: GameState, color: Color): GameState {
  if (state.status !== 'active') return state;
  const next = cloneState(state);
  const opponentCanWin = [...state.pieces.values()].some(p => p.color !== color && p.type !== 'king');
  if (opponentCanWin) {
    next.status = 'timeout';
    next.timedOut = color;
  } else {
    next.status = 'draw';
    next.drawReason = 'timeout-insufficient';
    next.timedOut = color;
  }
  return next;
}

/** Ends an active game as a draw both players agreed to. */
export function drawByAgreement(state: GameState): GameState {
  if (state.status !== 'active') return state;
  const next = cloneState(state);
  next.status = 'draw';
  next.drawReason = 'agreement';
  return next;
}

/** Who won a finished game, 'draw', or null while it is still going. */
export function getWinner(state: GameState): Color | 'draw' | null {
  switch (state.status) {
    case 'checkmate':
      // The side to move is the one that got mated.
      return state.turn === 'white' ? 'black' : 'white';
    case 'resigned':
      return state.resignedBy === 'white' ? 'black' : 'white';
    case 'timeout':
      return state.timedOut === 'white' ? 'black' : 'white';
    case 'draw':
      return 'draw';
    default:
      return null;
  }
}
