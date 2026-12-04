import { positionKey } from '../engine/gameLoop';
import type { GameState, Piece } from '../engine/types';

/**
 * Engine-neutral views of a GameState for the conformance vectors
 * (docs/godot/06-testing-ci-and-migration.md 6.2). Piece ids are random
 * UUIDs, so they never appear as themselves:
 * - a setup (`aliasState`) renames every id to a stable alias, so another
 *   engine can load the exact state;
 * - a ply snapshot (`snapshot`) replaces each id with `@<square>`, the square
 *   the piece stood on at the start of the ply.
 */

/** JSON-safe copy: Maps become `{"$map": entries}`, Sets `{"$set": values}`, undefined is dropped. */
export function toPlain(value: unknown, rewrite: (s: string) => string = s => s): unknown {
  if (typeof value === 'string') return rewrite(value);
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Map) return { $map: [...value.entries()].map(([k, v]) => [toPlain(k, rewrite), toPlain(v, rewrite)]) };
  if (value instanceof Set) return { $set: [...value].map(v => toPlain(v, rewrite)) };
  if (Array.isArray(value)) return value.map(v => (v === undefined ? null : toPlain(v, rewrite)));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (v === undefined) continue;
    out[rewrite(k)] = toPlain(v, rewrite);
  }
  return out;
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const UUID_EXACT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Replaces exact ids, and UUIDs inside longer strings, using `lookup`. */
function idRewriter(lookup: (id: string) => string | undefined): (s: string) => string {
  return s => {
    const exact = lookup(s);
    if (exact !== undefined) return exact;
    return s.includes('-') ? s.replace(UUID, id => lookup(id) ?? id) : s;
  };
}

/**
 * The whole state as JSON with ids renamed: pieces on the board become
 * `p0`, `p1`, ... in `pieces` insertion order, and any other UUID (captured
 * pieces in the history, event ids, the game id) becomes `x0`, `x1`, ...
 * in the order it is met. Loading this gives an engine the exact state.
 */
export function aliasState(state: GameState): Record<string, unknown> {
  const alias = new Map<string, string>();
  let next = 0;
  for (const piece of state.pieces.values()) if (!alias.has(piece.id)) alias.set(piece.id, `p${alias.size}`);
  const lookup = (id: string) => {
    if (alias.has(id)) return alias.get(id);
    if (UUID_EXACT.test(id)) {
      alias.set(id, `x${next++}`);
      return alias.get(id);
    }
    return undefined;
  };
  const rewrite = idRewriter(lookup);
  const plain = toPlain({ ...state, pieces: [...state.pieces.entries()], tiles: [...state.tiles.entries()] }, rewrite) as Record<string, unknown>;
  return plain;
}

/** Piece fields a snapshot leaves out of the extras: the id is random, the rest is in the tuple. */
const PIECE_SKIP = new Set(['id', 'type', 'color', 'square']);

/** A piece as `[square, type, color]`, plus an object of everything else it carries (seat, flags, cooldowns). */
function pieceSnapshot(piece: Piece, rewrite: (s: string) => string): unknown[] {
  const extra: Record<string, unknown> = {};
  for (const key of Object.keys(piece).sort()) {
    const value = (piece as unknown as Record<string, unknown>)[key];
    if (PIECE_SKIP.has(key) || value === undefined || value === false) continue;
    if ((key === 'cooldowns' || key === 'abilityCooldowns') && Object.keys(value as object).length === 0) continue;
    extra[key] = toPlain(value, rewrite);
  }
  return Object.keys(extra).length ? [piece.square, piece.type, piece.color, extra] : [piece.square, piece.type, piece.color];
}

/**
 * Writes piece ids as squares. Call `startPly` with the state before each ply.
 * A piece on the board at the start of the ply is `@<square>`. A piece made
 * during the ply is `@new:<square>`. A piece no longer on the board (captured
 * earlier) is `@gone:<n>`, where n counts pieces in the order first seen, so
 * two pieces never share a name.
 */
export class IdSquares {
  private onBoard = new Map<string, string>();
  private seen = new Map<string, number>();

  startPly(state: GameState): void {
    this.onBoard = new Map();
    for (const piece of state.pieces.values()) {
      this.onBoard.set(piece.id, piece.square);
      if (!this.seen.has(piece.id)) this.seen.set(piece.id, this.seen.size);
    }
  }

  rewriter(after: GameState): (s: string) => string {
    const born = new Map<string, string>();
    for (const piece of after.pieces.values()) if (!this.seen.has(piece.id)) born.set(piece.id, piece.square);
    return idRewriter(id => {
      const at = this.onBoard.get(id);
      if (at !== undefined) return `@${at}`;
      const fresh = born.get(id);
      if (fresh !== undefined) return `@new:${fresh}`;
      const n = this.seen.get(id);
      if (n !== undefined) return `@gone:${n}`;
      // Any other UUID (a game id or event id inside saved state) is random: hide it.
      return UUID_EXACT.test(id) ? '@id' : undefined;
    });
  }
}

/** Expected state after a ply, compared field by field by the port's runner. */
export interface Snapshot {
  ply: number;
  position_key: string;
  turn: string;
  turn_number: number;
  status: string;
  draw_reason: string | null;
  flags: unknown;
  /** Pieces in `pieces` insertion order, as `[square, type, color, extras?]`. No ids. */
  pieces: unknown[];
  /** Tiles in insertion order, as `[square, tile]`. */
  tiles: unknown[];
  active_modifiers: unknown;
  modifier_state: unknown;
  /** Events added by this ply. */
  events: Array<{ modifier_id: string; title: string; message: string; squares: string[] | null; color: string | null }>;
  notation: string | null;
  prng_state: number;
  tempo_tokens: unknown;
  merc_tokens: unknown;
  own_moves: unknown;
  madness_meter: number;
  relics_used: string[];
  seats: unknown;
}

/**
 * Snapshot of `state` after action number `ply` (0 is the start). `ids` must have seen the state before the
 * ply (`ids.startPly`). `eventsBefore` and `movesBefore` are the history
 * lengths before the ply, so only this ply's events and move show.
 */
export function snapshot(state: GameState, ids: IdSquares, ply: number, eventsBefore: number, movesBefore: number): Snapshot {
  const rewrite = ids.rewriter(state);
  const pieces = [...state.pieces.values()].map(piece => pieceSnapshot(piece, rewrite));
  const tiles = [...state.tiles.entries()].map(([square, tile]) => {
    const { square: _omit, ...rest } = tile;
    return [square, toPlain(rest, rewrite)];
  });
  const lastMove = state.moveHistory.length > movesBefore ? state.moveHistory[state.moveHistory.length - 1] : null;
  return {
    ply,
    position_key: positionKey(state),
    turn: state.turn,
    turn_number: state.turnNumber,
    status: state.status,
    draw_reason: state.drawReason ?? null,
    flags: toPlain(state.flags, rewrite),
    pieces,
    tiles,
    active_modifiers: state.activeModifiers.map(m => ({ id: m.id, active_for: m.activeFor, source_color: m.sourceColor ?? null, ...(m.sourceSeat ? { source_seat: m.sourceSeat } : {}) })),
    modifier_state: toPlain(state.modifierState, rewrite),
    events: state.eventHistory.slice(eventsBefore).map(event => ({
      modifier_id: event.modifierId,
      title: event.title,
      message: rewrite(event.message),
      squares: event.squares ?? null,
      color: event.color ?? null,
    })),
    notation: lastMove?.notation ?? null,
    prng_state: state.prngState,
    tempo_tokens: state.tempoTokens,
    merc_tokens: state.mercTokens,
    own_moves: state.ownMoves ?? null,
    madness_meter: state.madnessMeter,
    relics_used: state.relicsUsed ?? [],
    seats: toPlain(state.seats ?? null, rewrite),
  };
}

/**
 * Keeps only what changed: each entry has `ply` and the fields whose value
 * differs from the snapshot before it (the first is compared with `start`).
 * A runner rebuilds the full expected state by laying each entry over the last.
 * `events` and `notation` belong to their ply, so they are kept whenever set.
 */
export function deltaSnapshots(start: Snapshot, list: Snapshot[]): Array<Partial<Snapshot> & { ply: number }> {
  let prev = start as unknown as Record<string, unknown>;
  return list.map(snap => {
    const cur = snap as unknown as Record<string, unknown>;
    const out: Record<string, unknown> = { ply: snap.ply };
    for (const key of Object.keys(cur)) {
      if (key === 'ply') continue;
      if (key === 'events' ? snap.events.length > 0 : key === 'notation' ? snap.notation !== null : JSON.stringify(cur[key]) !== JSON.stringify(prev[key])) out[key] = cur[key];
    }
    prev = cur;
    return out as Partial<Snapshot> & { ply: number };
  });
}
