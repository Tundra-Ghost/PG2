import { PAYOFF_NAME } from '../streak/streakText';
import { chessEngine, getWinner, modifierName, isFrozen, isSeatOut, partnerOf, seatHP, seatKings, seatName, seatToMove, reviveError, type GameState, type Square, type TeamSeat } from '@pigeon-chess/game-core';

/** Starting HP of each friend in 2v1 (the bar's full width). */
export const TEAM_START_HP = 26;

export interface FriendStatus {
  seat: TeamSeat;
  name: string;
  hp: number;
  kings: number;
  out: boolean;
  /** Names of the cards this friend drafted. */
  cards: string[];
}

/** HP, king count and out state for both friends, A first. */
export function friendStatuses(state: GameState, names: Partial<Record<TeamSeat, string | null>> = {}): FriendStatus[] {
  return (['A', 'B'] as const).map(seat => ({
    seat,
    name: names[seat] ?? seatName(seat),
    hp: seatHP(state, seat),
    kings: seatKings(state, seat).length,
    out: isSeatOut(state, seat),
    cards: state.activeModifiers.filter(mod => mod.sourceSeat === seat).map(mod => modifierName(mod.id, mod.name)),
  }));
}

/** The turn line: who moves now, from this friend's side. */
export function turnLine(state: GameState, mySeat: TeamSeat | null, names: Partial<Record<TeamSeat, string | null>> = {}): string {
  if (state.status === 'checkmate') return state.turn === 'black' ? 'The bot is mated. You win!' : 'Both friends are out. The bot wins.';
  if (state.streak?.calledBy) return `${names[state.streak.calledBy as TeamSeat] ?? seatName(state.streak.calledBy as TeamSeat)} called in the ${PAYOFF_NAME}. You win!`;
  if (state.status === 'resigned') return 'The team resigned. The bot wins.';
  if (state.status === 'draw') return 'Draw.';
  if (state.status !== 'active') return 'Game over.';
  const seat = seatToMove(state);
  if (seat === 'bot') return 'The bot is thinking…';
  if (!seat) return '';
  if (seat === mySeat) return 'Your move.';
  return `${names[seat] ?? seatName(seat)} to move.`;
}

/**
 * The 2v1 result card's text, in the same shape as a 1v1 result (emoji, headline, sub),
 * so both modes end on the same card. Null while the game runs.
 */
export function teamResult(state: GameState, mySeat: TeamSeat | null, names: Partial<Record<TeamSeat, string | null>> = {}): { emoji: string; headline: string; sub: string } | null {
  if (state.status === 'active') return null;
  const winner = getWinner(state);
  // The turn line's reason, without the verdict the headline already gives.
  const sub = turnLine(state, mySeat, names).replace(/\s*(You win!|The bot wins\.)$/, '');
  if (winner === 'white') return { emoji: '♔', headline: 'You win', sub };
  if (winner === 'black') return { emoji: '♚', headline: 'The bot wins', sub };
  if (winner === 'draw') return { emoji: '🕊️', headline: 'Draw', sub: sub === 'Draw.' ? 'Nobody wins this one.' : sub };
  return { emoji: '🕊️', headline: 'Game over', sub: '' };
}

/** True when it is this friend's move. */
export function isMyTurn(state: GameState, mySeat: TeamSeat | null): boolean {
  return state.status === 'active' && mySeat !== null && seatToMove(state) === mySeat;
}

/** The promotion picker offers Revive only when the partner is out and can come back. */
export function canOfferRevive(state: GameState, mySeat: TeamSeat | null, from?: Square, to?: Square): boolean {
  if (!mySeat || !isSeatOut(state, partnerOf(mySeat))) return false;
  if (seatKings(state, partnerOf(mySeat)).length === 0) return false;
  if (!from || !to) return true;
  const move = { from, to, playerColor: 'white' as const, promotion: 'queen' as const, revive: true };
  // The revive must also pass the board rules: it may not leave a last king in check.
  return reviveError(state, move) === null && chessEngine.validateMove(state, move).valid;
}

/** Squares holding frozen pieces (for tests and the legend). */
export function frozenSquares(state: GameState): Square[] {
  return [...state.pieces.values()].filter(piece => isFrozen(state, piece)).map(piece => piece.square);
}
