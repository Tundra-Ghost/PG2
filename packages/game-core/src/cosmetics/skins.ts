/**
 * Skin packs (#245): piece sets, board themes and move effects. They change
 * looks only, never rules, and every pack is free. This file holds only the
 * ids, so the server can check a player's choice without any art. The art
 * lives in `game/src/skins/`.
 */

export const PIECE_SET_IDS = ['classic', 'tournament', 'pigeon', 'crayon', 'clockwork', 'fungal', 'house_parchment', 'ink_murmuration', 'ascii', 'pigeon_pixel', 'geralds_crown', 'phosphor'] as const;
export const BOARD_THEME_IDS = ['harbour', 'walnut', 'park', 'playroom', 'glasshouse', 'mirror_hall', 'sanctum', 'terminal', 'gilded_gerald', 'moonlit_park'] as const;
export const MOVE_EFFECT_IDS = ['glide', 'feathers', 'ripple', 'ascii_trail', 'feather_storm'] as const;

export type PieceSetId = (typeof PIECE_SET_IDS)[number];

/** Gerald's companion skins (tower-5.md section 11). 'gerald' is plain Gerald, everyone's from the start. */
export const COMPANION_IDS = ['gerald', 'corporate', 'goth'] as const;
export type CompanionId = (typeof COMPANION_IDS)[number];
/**
 * Sets that are only ever one piece, owned alone (`piece:<set>:<type>`), never whole:
 * Gerald's Crown is a King. They never become the base set, only a mix entry.
 */
export const SINGLE_PIECE_SETS: Readonly<Partial<Record<PieceSetId, MixPieceType>>> = { geralds_crown: 'king' };
export type BoardThemeId = (typeof BOARD_THEME_IDS)[number];
export type MoveEffectId = (typeof MOVE_EFFECT_IDS)[number];

/** The six piece types a set can be mixed by (docs/progression.md section 3). */
export const MIX_PIECE_TYPES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'] as const;
export type MixPieceType = (typeof MIX_PIECE_TYPES)[number];

/** Per-type piece sets that differ from `pieces`. Missing types use `pieces`. */
export type PieceMix = Partial<Record<MixPieceType, PieceSetId>>;

/** One player's chosen looks. */
export interface SkinChoice {
  /** The base set: every piece type not in `mix`, and changed-army pieces. */
  pieces: PieceSetId;
  board: BoardThemeId;
  move: MoveEffectId;
  /** Your own chess set: a different set for some piece types. Left out when unused. */
  mix?: PieceMix;
  /** How Gerald looks when he sits on your pieces. Left out for plain Gerald. */
  companion?: Exclude<CompanionId, 'gerald'>;
}

export const DEFAULT_SKINS: SkinChoice = { pieces: 'classic', board: 'harbour', move: 'glide' };

function pick<T extends string>(ids: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (ids as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** A per-type mix from untrusted input: known types and sets only, and only where it differs from `base`. */
export function normalizeMix(raw: unknown, base: PieceSetId): PieceMix | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const value = raw as Record<string, unknown>;
  const mix: PieceMix = {};
  for (const type of MIX_PIECE_TYPES) {
    const set = value[type];
    if (typeof set !== 'string' || !(PIECE_SET_IDS as readonly string[]).includes(set) || set === base) continue;
    const only = SINGLE_PIECE_SETS[set as PieceSetId];
    if (!only || only === type) mix[type] = set as PieceSetId;
  }
  return Object.keys(mix).length ? mix : undefined;
}

/**
 * A skin choice from untrusted input. Unknown or missing ids fall back to the defaults.
 * The old single-set shape (`pieces` only) still works and means all six types.
 */
export function normalizeSkins(raw: unknown): SkinChoice {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const picked = pick(PIECE_SET_IDS, value.pieces, DEFAULT_SKINS.pieces);
  const pieces = SINGLE_PIECE_SETS[picked] ? DEFAULT_SKINS.pieces : picked;
  const mix = normalizeMix(value.mix, pieces);
  const companion = pick(COMPANION_IDS, value.companion, 'gerald');
  return {
    pieces,
    board: pick(BOARD_THEME_IDS, value.board, DEFAULT_SKINS.board),
    move: pick(MOVE_EFFECT_IDS, value.move, DEFAULT_SKINS.move),
    ...(mix ? { mix } : {}),
    ...(companion !== 'gerald' ? { companion } : {}),
  };
}

/** The set a piece type is drawn in. Types outside the six (changed armies) use the base set. */
export function pieceSetFor(side: { pieces: PieceSetId; mix?: PieceMix }, type: string): PieceSetId {
  return side.mix?.[type as MixPieceType] ?? side.pieces;
}

/** Every set a choice draws with. */
export function setsInUse(side: { pieces: PieceSetId; mix?: PieceMix }): PieceSetId[] {
  return [...new Set([side.pieces, ...Object.values(side.mix ?? {})])];
}

/** Fridge Worthy: every piece type uses the Crayon set. */
export function isFullCrayon(side: { pieces: PieceSetId; mix?: PieceMix } | null | undefined): boolean {
  return !!side && setsInUse(side).join() === 'crayon';
}

export function sameSkins(a: SkinChoice, b: SkinChoice): boolean {
  return (
    a.pieces === b.pieces &&
    a.board === b.board &&
    a.move === b.move &&
    MIX_PIECE_TYPES.every(type => a.mix?.[type] === b.mix?.[type]) &&
    (a.companion ?? 'gerald') === (b.companion ?? 'gerald')
  );
}
