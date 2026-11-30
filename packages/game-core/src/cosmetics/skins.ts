/**
 * Skin packs (#245): piece sets, board themes and move effects. They change
 * looks only, never rules, and every pack is free. This file holds only the
 * ids, so the server can check a player's choice without any art. The art
 * lives in `game/src/skins/`.
 */

export const PIECE_SET_IDS = ['classic', 'tournament', 'pigeon'] as const;
export const BOARD_THEME_IDS = ['harbour', 'walnut', 'park'] as const;
export const MOVE_EFFECT_IDS = ['glide', 'feathers', 'ripple'] as const;

export type PieceSetId = (typeof PIECE_SET_IDS)[number];
export type BoardThemeId = (typeof BOARD_THEME_IDS)[number];
export type MoveEffectId = (typeof MOVE_EFFECT_IDS)[number];

/** One player's chosen looks. */
export interface SkinChoice {
  pieces: PieceSetId;
  board: BoardThemeId;
  move: MoveEffectId;
}

export const DEFAULT_SKINS: SkinChoice = { pieces: 'classic', board: 'harbour', move: 'glide' };

function pick<T extends string>(ids: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (ids as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** A skin choice from untrusted input. Unknown or missing ids fall back to the defaults. */
export function normalizeSkins(raw: unknown): SkinChoice {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    pieces: pick(PIECE_SET_IDS, value.pieces, DEFAULT_SKINS.pieces),
    board: pick(BOARD_THEME_IDS, value.board, DEFAULT_SKINS.board),
    move: pick(MOVE_EFFECT_IDS, value.move, DEFAULT_SKINS.move),
  };
}

export function sameSkins(a: SkinChoice, b: SkinChoice): boolean {
  return a.pieces === b.pieces && a.board === b.board && a.move === b.move;
}
