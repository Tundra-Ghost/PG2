import type { Color, GameState, Move, Piece, Seat } from './types';
import { isInCheck } from './moveGenerator';
import { seatToMove } from './seats';

/**
 * The capture streak (docs/design/tactical-nuke.md). Internal name: nuke.
 * Each enemy piece you capture adds 1. Losing any of your pieces sets it to 0.
 * At 25 you earn one payoff per game: a move that wins the game at once.
 *
 * The streak is worked out from the board before and after each move, so it
 * follows every card without each card knowing about it, and replays rebuild it.
 */

/** 'show': the counter only (Story boss fights). 'on': counter and payoff. Absent state: off. */
export type StreakRules = 'show' | 'on';

/** Captures in a row that earn the payoff. */
export const STREAK_GOAL = 25;
/** The counter shows from this many up. */
export const STREAK_SHOWN_FROM = 5;
/** Counts that get a popup. */
export const STREAK_MILESTONES: readonly number[] = [5, 10, 15, 20, 24, 25];

export interface StreakState {
  rules: StreakRules;
  /** Current streak per player: a colour, or a seat in 2v1. */
  count: Record<string, number>;
  /** Longest streak per player this game. */
  best: Record<string, number>;
  /** Players who earned the payoff and have not used it. */
  ready: string[];
  /** Players who used it. */
  used: string[];
  /** The player whose payoff ended the game. */
  calledBy?: string;
}

/** Turns the streak on for a new game. 'off' (or nothing) leaves it off. */
export function withStreak(state: GameState, rules: StreakRules | 'off' | undefined): GameState {
  if (!rules || rules === 'off') return state;
  return { ...state, streak: { rules, count: {}, best: {}, ready: [], used: [] } };
}

/** A player's key: their seat in 2v1, else their colour. */
export function playerKey(state: Pick<GameState, 'seats'>, color: Color, seat?: Seat | null): string {
  if (state.seats) return seat ?? (color === 'black' ? 'bot' : 'A');
  return color;
}

function pieceKey(state: GameState, piece: Piece): string {
  return state.seats ? piece.seat ?? (piece.color === 'black' ? 'bot' : 'A') : piece.color;
}

/** The player to move now. */
export function moverKey(state: GameState): string {
  return playerKey(state, state.turn, seatToMove(state));
}

export function getStreak(state: GameState, key: string): number {
  return state.streak?.count[key] ?? 0;
}

export function getBestStreak(state: GameState, key: string): number {
  return state.streak?.best[key] ?? 0;
}

interface ArmyEntry {
  key: string;
  color: Color;
  king: boolean;
}

/** Every real piece on the board by id. Ghosts were never real pieces. */
function armies(state: GameState): Map<string, ArmyEntry> {
  const out = new Map<string, ArmyEntry>();
  for (const piece of state.pieces.values()) {
    if (piece.isGhost) continue;
    out.set(piece.id, { key: pieceKey(state, piece), color: piece.color, king: piece.type === 'king' || piece.isRealKing === true });
  }
  return out;
}

/**
 * Updates the streak from the board before and after a step of the game.
 * `mover` is the player whose move it was: enemy pieces that left the board
 * count for them. Pass null for turn-start effects, which belong to nobody
 * (Storm, Gravity, belts): those only reset.
 * A piece that changes colour (a bribe, a traitor) is lost for its old side
 * and is not a capture. A friend's piece given to the partner (a 2v1 revive) is not lost.
 */
export function trackStreak(before: GameState, after: GameState, mover: string | null): GameState {
  const streak = after.streak;
  if (!streak) return after;
  const was = armies(before);
  const now = armies(after);
  const onBoard = new Set([...after.pieces.values()].map(p => p.id));
  const reset = new Set<string>();
  let gained = 0;
  const moverColor = mover === null ? null : mover === 'white' || mover === 'black' ? mover : mover === 'bot' ? 'black' : 'white';
  for (const [id, entry] of was) {
    const still = now.get(id);
    if (still && still.color === entry.color) continue;
    // A lost King only matters in 2v1, where a friend's King can be taken.
    if (!entry.king || before.seats) reset.add(entry.key);
    if (moverColor && entry.color !== moverColor && !onBoard.has(id)) gained++;
  }
  // 2v1: a friend who is out has nothing left to lose.
  for (const seat of after.seats?.out ?? []) reset.add(seat);
  if (gained === 0 && reset.size === 0) return after;

  const count = { ...streak.count };
  const best = { ...streak.best };
  const ready = [...streak.ready];
  if (mover && gained > 0) {
    count[mover] = (count[mover] ?? 0) + gained;
    best[mover] = Math.max(best[mover] ?? 0, count[mover]);
    // One payoff per player per game. Once earned it stays until used.
    if (count[mover] >= STREAK_GOAL && !ready.includes(mover) && !streak.used.includes(mover)) ready.push(mover);
  }
  // Any loss wins over a capture on the same move: it sets the streak to 0.
  for (const key of reset) count[key] = 0;
  return { ...after, streak: { ...streak, count, best, ready } };
}

/** Why the player to move may not use the payoff now, or null when they may. */
export function payoffBlocker(state: GameState, blocksPass: (state: GameState) => string | null): string | null {
  const streak = state.streak;
  if (state.status !== 'active') return 'The game is over.';
  if (!streak || streak.rules !== 'on') return 'Not in this game.';
  const key = moverKey(state);
  // 2v1: the bot never uses it. Two players would lose at once.
  if (key === 'bot') return 'The bot cannot use this.';
  if (streak.used.includes(key)) return 'Already used this game.';
  if (!streak.ready.includes(key)) return `Needs ${STREAK_GOAL} captures in a row.`;
  if (isInCheck(state, state.turn)) return 'You are in check. Answer the check first.';
  // Cards that demand a move this turn forbid it, like shooing Gerald.
  return blocksPass(state);
}

/** True when `key` has earned the payoff and not used it. Shown as the button. */
export function hasPayoffReady(state: GameState, key: string): boolean {
  return !!state.streak && state.streak.rules === 'on' && state.streak.ready.includes(key) && !state.streak.used.includes(key);
}

/** True for the payoff move. */
export function isPayoffMove(move: Pick<Move, 'nuke'>): boolean {
  return move.nuke === true;
}

/** The player whose payoff ended the game, or null. */
export function payoffWinner(state: GameState): string | null {
  return state.streak?.calledBy ?? null;
}
