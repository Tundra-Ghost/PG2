import type { GameState, Piece, Square } from './types';
import { cloneState } from './gameLoop';
import { isInCheck } from './moveGenerator';
import { isStuck } from './boons';
import { rulesVersion } from './rulesVersions';
import { MODIFIER_IDS } from '../modifiers/ids';
import { isInCropCircle } from '../modifiers/definitions/crop-circles';

export interface TeleportResult {
  state: GameState;
  /** The piece that stood on the exit, if the jump may capture. */
  taken?: Piece;
}

/**
 * Moves the piece on `from` straight to `to`, as a vent or a portal does.
 * Returns null when the jump is jammed: the exit is void (a wall, a flock,
 * the statue), holds a King, holds any piece when `capture` is false, or the
 * jump would leave the mover's own King in check, or (Crop Circles rules version 2) the exit is
 * inside an active circle and holds a piece: circle pieces cannot be captured. Never moves a King or a
 * Sticky Feet piece (engine/boons.ts).
 */
export function teleport(state: GameState, from: Square, to: Square, { capture }: { capture: boolean }): TeleportResult | null {
  const piece = state.pieces.get(from);
  if (!piece || piece.type === 'king' || from === to) return null;
  // Story Boon Sticky Feet: the piece stays where it stopped.
  if (isStuck(state, piece)) return null;
  if (state.tiles.get(to)?.isVoid) return null;
  const occupant = state.pieces.get(to);
  if (occupant && (!capture || occupant.type === 'king')) return null;
  if (occupant && rulesVersion(state, MODIFIER_IDS.cropCircles) >= 2 && isInCropCircle(state, to)) return null;
  const next = cloneState(state);
  next.pieces.delete(from);
  next.pieces.set(to, { ...piece, square: to });
  if (isInCheck(next, piece.color)) return null;
  return { state: next, ...(occupant ? { taken: occupant } : {}) };
}
