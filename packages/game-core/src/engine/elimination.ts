import type { GameState, Move, Piece, Seat } from './types';
import { appendGameEvent, cloneState, isPromotionMove } from './gameLoop';
import { checkedKings } from './moveGenerator';
import { FILE_LETTERS } from './board';
import { SEAT_TEAMS, seatName, seatToMove, settleSeatIndex } from './seats';
import { FRIEND_SEATS, isSeatOut, seatHP, seatKings } from './team';

/**
 * 2v1 elimination, team check and revive (#256, docs/modes/2v1.md).
 *
 * A friend is out at 0 HP, with no king left, or when their last king is
 * mated. Their pieces stay on the board, frozen. The partner can revive them
 * by promoting a pawn. The friends lose when both are out.
 */

export function partnerOf(seat: Seat): Seat {
  return seat === 'A' ? 'B' : 'A';
}

function feed(state: GameState, title: string, message: string): GameState {
  return appendGameEvent(state, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: 'ENGINE',
    title,
    message,
  });
}

/** Puts a friend out: their pieces freeze and their turns are skipped. */
export function knockOut(state: GameState, seat: Seat, why: string): GameState {
  const seats = state.seats;
  if (!seats || isSeatOut(state, seat)) return state;
  const next = cloneState(state);
  next.seats = {
    order: seats.order,
    index: seats.index,
    cycle: seats.cycle,
    out: [...seats.out, seat],
    ...(seats.actingFor && seats.actingFor !== seat ? { actingFor: seats.actingFor } : {}),
  };
  return feed(next, 'Friend out', `${seatName(seat)} ${why} and is out. Their pieces freeze.`);
}

/**
 * The seat a piece belongs to when a card made it or moved it to the other
 * team: black is the bot's. A white piece goes to the friend whose move or
 * turn made it (`actor`); on a bot move, to the friend whose half of the
 * board it stands on. A friend who is out does not get it while the partner
 * is in.
 */
function seatForCardPiece(state: GameState, piece: Piece, actor: Seat | null | undefined): Seat {
  if (piece.color === 'black') return 'bot';
  const half = Math.floor((state.board?.files ?? 8) / 2);
  const seat: Seat = actor && actor !== 'bot' ? actor : FILE_LETTERS.indexOf(piece.square[0]) < half ? 'A' : 'B';
  return isSeatOut(state, seat) && !isSeatOut(state, partnerOf(seat)) ? partnerOf(seat) : seat;
}

/**
 * Gives a seat to every piece with none, or with a seat on the wrong team,
 * so pieces a card makes or turns count for someone's HP.
 */
function seatCardPieces(state: GameState, actor: Seat | null | undefined): GameState {
  let next = state;
  for (const [square, piece] of state.pieces) {
    if (piece.seat !== undefined && SEAT_TEAMS[piece.seat] === piece.color) continue;
    if (next === state) next = cloneState(state);
    next.pieces.set(square, { ...piece, seat: seatForCardPiece(state, piece, actor) });
  }
  return next;
}

/**
 * After anything that changes the board or the out list: friends at 0 HP or
 * with no king go out, the game ends if both friends are out, and the turn
 * moves past a seat that is out. No-op outside 2v1 or once the game is over.
 * It first gives a seat to pieces a card made or turned (`actor` made them).
 */
export function settleTwoVsOne(state: GameState, actor?: Seat | null): GameState {
  if (!state.seats || state.status !== 'active') return state;
  let next = seatCardPieces(state, actor ?? seatToMove(state));
  for (const seat of FRIEND_SEATS) {
    if (isSeatOut(next, seat)) continue;
    if (seatKings(next, seat).length === 0) next = knockOut(next, seat, 'has no king left');
    else if (seatHP(next, seat) === 0) next = knockOut(next, seat, 'has no HP left');
  }
  const seats = next.seats!;
  if (FRIEND_SEATS.every(seat => seats.out.includes(seat))) {
    next = feed(next === state ? cloneState(next) : next, 'Bot wins', 'Both friends are out. The bot wins.');
    next.status = 'checkmate';
    next.turn = 'white';
    return next;
  }
  if (!seats.actingFor && seats.out.includes(seats.order[seats.index])) {
    const { index, wraps } = settleSeatIndex(seats);
    if (next === state) next = cloneState(next);
    next.seats = { ...seats, index, cycle: seats.cycle + wraps };
    next.turn = SEAT_TEAMS[seats.order[index]];
  }
  return next;
}

/**
 * The friend to move has no move and a last king is in check. If the checked
 * king is the partner's, the move passes to the partner. If nobody can stop
 * the check, the checked friends are mated and out. Each call either passes
 * the move once or puts a friend out, so callers can loop on it.
 */
export function resolveTeamCheck(state: GameState): GameState {
  const seats = state.seats;
  const mover = seatToMove(state);
  if (!seats || !mover || mover === 'bot') return state;
  const checked = checkedKings(state, 'white').map(king => king.seat).filter((seat): seat is Seat => seat !== undefined);
  // The stand-in could not stop the check on their own king: they are mated, and the slot goes back to its owner.
  if (seats.actingFor) {
    const next = knockOut(state, seats.actingFor, 'is checkmated');
    return settleTwoVsOne({ ...next, seats: { ...next.seats!, actingFor: undefined } });
  }
  // The mover's own last king is in check and they have no answer: only they are mated.
  // If the partner's last king is in check too, the partner answers it in this same turn.
  if (checked.includes(mover) || checked.length === 0) {
    const next = knockOut(state, mover, 'is checkmated');
    const partner = checked.find(seat => seat !== mover);
    if (partner && next.seats && !next.seats.out.includes(partner)) {
      return { ...next, seats: { ...next.seats, actingFor: partner } };
    }
    return settleTwoVsOne(next);
  }
  // Only the partner's king is in check and the mover cannot stop it: the move passes to the partner.
  const partner = checked[0];
  const next = cloneState(state);
  next.seats = { ...seats, out: [...seats.out], actingFor: partner };
  return feed(next, 'Check', `${seatName(mover)} cannot stop the check on ${seatName(partner)}'s king. ${seatName(partner)} moves.`);
}

/** Why a revive promotion is not allowed, or null when it is. Board checks (check, path) are validateMove's. */
export function reviveError(state: GameState, move: Move): string | null {
  if (!state.seats) return 'Revive is a 2v1 rule.';
  const piece = state.pieces.get(move.from);
  if (!piece || piece.type !== 'pawn' || !move.promotion || !isPromotionMove(state, move.from, move.to)) {
    return 'Revive needs a pawn promotion.';
  }
  const mover = seatToMove(state);
  if (!mover || mover === 'bot') return 'Only a friend can revive.';
  const partner = partnerOf(mover);
  if (!isSeatOut(state, partner)) return 'Your partner is not out.';
  if (seatKings(state, partner).length === 0) return 'Your partner has no king left.';
  return null;
}
