import type { Color, GameState, ModifierID, ModifierInstance, Piece, Seat } from '../engine/types';
import { ownMovesMade } from '../engine/ownMoves';

/**
 * The side that drafted the most recently activated instance of a modifier.
 * Use it in onActivate, which runs once per drafted instance. Null means the
 * modifier was activated without a draft source and applies to both sides.
 */
export function getModifierOwner(state: GameState, id: ModifierID): Color | null {
  return [...state.activeModifiers].reverse().find(mod => mod.id === id)?.sourceColor ?? null;
}

/** True if any active instance of the modifier applies to `color`. Both sides may draft an owned card. */
export function affectsColor(state: GameState, id: ModifierID, color: Color): boolean {
  return state.activeModifiers.some(
    mod => mod.id === id && (mod.sourceColor == null || mod.sourceColor === color),
  );
}

/**
 * True if any active instance of the modifier applies to this piece. Outside
 * 2v1 this is affectsColor for the piece's colour. In 2v1 a friend's card
 * covers that friend's pieces only, never the partner's, and pauses while
 * that friend is out (docs/modes/2v1.md). A piece with no seat counts as the
 * piece of the seat to move until the move settles. Shared cards cover every
 * piece.
 */
export function affectsPiece(state: GameState, id: ModifierID, piece: Pick<Piece, 'color' | 'seat'>): boolean {
  if (!state.seats) return affectsColor(state, id, piece.color);
  return state.activeModifiers.some(mod => mod.id === id && instanceCovers(state, mod, piece));
}

function instanceCovers(state: GameState, mod: ModifierInstance, piece: Pick<Piece, 'color' | 'seat'>): boolean {
  if (mod.sourceColor == null) return true;
  if (mod.sourceColor !== piece.color) return false;
  if (!mod.sourceSeat) return true;
  if (state.seats?.out.includes(mod.sourceSeat)) return false;
  // A piece with no seat belongs to whichever friend is moving it.
  const seat = piece.seat ?? state.seats?.actingFor ?? state.seats?.order[state.seats.index];
  return seat === mod.sourceSeat;
}

/**
 * For onActivate, which runs once per drafted instance: true if the instance
 * being activated (the newest) covers this piece. Outside 2v1, its drafting
 * side's pieces (both sides with no source). In 2v1, the drafting seat's
 * pieces only: a friend's card never changes the partner's army.
 */
export function activatingCovers(state: GameState, id: ModifierID, piece: Pick<Piece, 'color' | 'seat'>): boolean {
  const mod = [...state.activeModifiers].reverse().find(m => m.id === id);
  if (!mod || mod.sourceColor == null) return true;
  if (mod.sourceColor !== piece.color) return false;
  return !state.seats || !mod.sourceSeat || piece.seat === undefined || piece.seat === mod.sourceSeat;
}

/**
 * The every-N-moves counter: 1 on a side's first move, 2 on its second, and
 * so on, counting the move being made now (or about to be made, at turn
 * start). Shared by the scheduled curses so they count the same way. Extra
 * turns, passes and skipped turns all count.
 */
export function ownMoveNumber(state: GameState, color: Color = state.turn): number {
  return ownMovesMade(state)[color] + 1;
}

/**
 * Who a newly activated instance belongs to, as a key for card state that is
 * kept per owner: the drafting seat in 2v1 (two friends share white, so a
 * colour key would let one friend's copy overwrite the other's), else the
 * drafting colour. Null when the instance has no draft source (both sides).
 */
export function activatingKey(state: GameState, id: ModifierID): string | null {
  const mod = [...state.activeModifiers].reverse().find(m => m.id === id);
  if (!mod || mod.sourceColor == null) return null;
  return state.seats && mod.sourceSeat ? mod.sourceSeat : mod.sourceColor;
}

/** The 2v1 seat a per-owner state key names, or undefined for a colour key. */
export function keySeat(key: string): Seat | undefined {
  return key === 'A' || key === 'B' || key === 'bot' ? key : undefined;
}

/** The colour of a per-owner state key: a colour itself, or a 2v1 seat's team. */
export function keyColor(key: string): Color {
  if (key === 'white' || key === 'black') return key;
  return key === 'bot' ? 'black' : 'white';
}

/**
 * Like affectsPiece, but an out friend's card still counts as theirs. For
 * effects that must not undo themselves when a friend goes out: a hidden or
 * disguised piece stays hidden while frozen (docs/modes/2v1.md).
 */
export function draftedFor(state: GameState, id: ModifierID, piece: Pick<Piece, 'color' | 'seat'>): boolean {
  if (!state.seats) return affectsColor(state, id, piece.color);
  return state.activeModifiers.some(mod => mod.id === id && (mod.sourceColor == null
    || (mod.sourceColor === piece.color && (!mod.sourceSeat || piece.seat === undefined || mod.sourceSeat === piece.seat))));
}
