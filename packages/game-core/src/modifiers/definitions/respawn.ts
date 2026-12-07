import type { ModifierDefinition } from '../types';
import type { Color, GameState, Square } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { getVisibleSquares } from '../../engine/visibility';
import { MODIFIER_IDS } from '../ids';

const ID = MODIFIER_IDS.respawn;
/** A pawn comes back every this many rounds. */
export const RESPAWN_EVERY = 8;
/** Most pawns one side gets back in a game. */
export const RESPAWN_MAX = 4;
/** Files tried in order, centre first. */
export const RESPAWN_FILES = 'decfbgah';

const COLORS: Color[] = ['white', 'black'];

interface SideLedger {
  /** Ids of every pawn this side has had, so a lost pawn is any of them gone from its army. */
  seen: string[];
  /** Pawns given back so far. */
  respawned: number;
}

interface RespawnState {
  white?: SideLedger;
  black?: SideLedger;
  /** The last round a respawn ran, so a second onTurnStart call does nothing. */
  lastRound?: number;
  /**
   * Squares shown this round, worked out at turn start from the real board.
   * Stored so an online client, which may not see hidden pieces, shows what the server will do.
   */
  preview?: Square[];
}

function read(state: GameState): RespawnState {
  return (state.modifierState[ID] as RespawnState | undefined) ?? {};
}

function isActive(state: GameState): boolean {
  return state.activeModifiers.some(mod => mod.id === ID);
}

function opponent(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

/** Adds every pawn now on the board to its side's ledger. Ids already there stay. */
function withSeen(state: GameState, data: RespawnState): RespawnState {
  const next: RespawnState = { ...data };
  for (const color of COLORS) {
    const ledger = data[color] ?? { seen: [], respawned: 0 };
    const seen = new Set(ledger.seen);
    for (const piece of state.pieces.values()) {
      if (piece.color === color && piece.type === 'pawn' && !piece.isGhost) seen.add(piece.id);
    }
    next[color] = { seen: [...seen], respawned: ledger.respawned };
  }
  return next;
}

/** Pawns a side has lost and not had back: any pawn it had that is no longer in its army. */
export function pawnsOwed(state: GameState, color: Color): number {
  const data = withSeen(state, read(state));
  const ledger = data[color]!;
  const inArmy = new Set([...state.pieces.values()].filter(p => p.color === color).map(p => p.id));
  const lost = ledger.seen.filter(id => !inArmy.has(id)).length;
  return Math.max(0, lost - ledger.respawned);
}

/** Pawns a side has been given back so far. */
export function respawnsUsed(state: GameState, color: Color): number {
  return read(state)[color]?.respawned ?? 0;
}

/**
 * A square a pawn may appear on: empty, part of the board, no tile effect (Lava), no wall, portal or water.
 * Mines (Minesweeper, MOD-A014) and Vents only sit on ranks 3 to 6, so they never reach the second rank.
 */
function isOpen(state: GameState, sq: Square): boolean {
  if (state.pieces.has(sq)) return false;
  const tile = state.tiles.get(sq);
  if (!tile) return true;
  return !tile.isVoid && !tile.isClosed && !tile.barrier && !tile.statue && !tile.portal && !tile.tide && !tile.ice && !tile.isVent && !tile.ventOpen && tile.effects.length === 0;
}

/** True when a pawn of `color` on `sq` would give check. */
function wouldCheck(state: GameState, color: Color, sq: Square): boolean {
  const trial = cloneState(state);
  trial.pieces.set(sq, { id: 'respawn-trial', type: 'pawn', color, square: sq, cooldowns: {} });
  return isInCheck(trial, opponent(color));
}

/** The square `color`'s pawn would come back on now: the first open one in order that gives no check. */
export function respawnSquare(state: GameState, color: Color): Square | null {
  const rank = color === 'white' ? '2' : '7';
  for (const file of RESPAWN_FILES) {
    const sq = `${file}${rank}` as Square;
    if (isOpen(state, sq) && !wouldCheck(state, color, sq)) return sq;
  }
  return null;
}

/** True on a round a respawn runs: round 9, 17, 25 and so on. */
function isRespawnRound(round: number): boolean {
  return round > 1 && (round - 1) % RESPAWN_EVERY === 0;
}

/** The squares where pawns would come back at the start of next round, from the real board. */
function computePreview(state: GameState): Square[] {
  if (!isRespawnRound(state.flags.fullMoveNumber + 1)) return [];
  const squares: Square[] = [];
  for (const color of COLORS) {
    if (respawnsUsed(state, color) >= RESPAWN_MAX || pawnsOwed(state, color) === 0) continue;
    const sq = respawnSquare(state, color);
    if (sq) squares.push(sq);
  }
  return squares;
}

/**
 * The squares where pawns come back at the start of next round, shown one
 * round ahead. Empty on other rounds. Both players see them. Read from the
 * state stored at turn start, so it matches the server even on a redacted view.
 */
export function getRespawnPreview(state: GameState): Square[] {
  if (!isActive(state) || state.status !== 'active') return [];
  return read(state).preview ?? [];
}

/** Rounds until the next respawn: 1 means at the start of next round. */
export function roundsToRespawn(state: GameState): number {
  const round = state.flags.fullMoveNumber;
  return RESPAWN_EVERY - ((round - 1) % RESPAWN_EVERY);
}

function side(color: Color): string {
  return color === 'white' ? 'White' : 'Black';
}

/**
 * MOD-E021 Respawn: every 8 rounds each side that has lost a pawn gets one
 * back on the first open square of its second rank (d, e, c, f, b, g, a, h).
 * At most 4 per side. The squares are shown one round ahead. A pawn never
 * comes back where it would give check.
 */
export const respawnDef: ModifierDefinition = {
  id: ID,
  name: 'Respawn',
  category: 'E',
  pointCost: 2,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'shared',

  onTurnStart(state) {
    if (state.status !== 'active') return state;
    const data = read(state);
    const round = state.flags.fullMoveNumber;
    // The ledger learns every pawn as soon as it is on the board.
    let ledger = withSeen(state, data);
    const due = state.turn === 'white' && isRespawnRound(round) && data.lastRound !== round;
    if (!due) {
      const preview = computePreview(state);
      const sameSeen = COLORS.every(c => (ledger[c]?.seen.length ?? 0) === (data[c]?.seen.length ?? 0));
      const samePreview = preview.join() === (data.preview ?? []).join();
      // Nothing new: keep the state as it is (bots run this in every searched position).
      if (sameSeen && samePreview && data.white && data.black) return state;
      const marked = cloneState(state);
      marked.modifierState = { ...marked.modifierState, [ID]: { ...ledger, preview } };
      return marked;
    }
    let next = cloneState(state);
    ledger = { ...ledger, lastRound: round };
    const back: Square[] = [];
    const messages: string[] = [];
    for (const color of COLORS) {
      const mine = ledger[color]!;
      if (mine.respawned >= RESPAWN_MAX || pawnsOwed(next, color) === 0) continue;
      const sq = respawnSquare(next, color);
      if (!sq) {
        messages.push(`${side(color)} has no safe square, so no pawn comes back.`);
        continue;
      }
      const id = `respawn-${color}-${mine.respawned + 1}`;
      next.pieces.set(sq, { id, type: 'pawn', color, square: sq, cooldowns: {} });
      ledger[color] = { seen: [...mine.seen, id], respawned: mine.respawned + 1 };
      back.push(sq);
      messages.push(`A ${side(color)} pawn is back on ${sq}.`);
    }
    next.modifierState = { ...next.modifierState, [ID]: { ...ledger, preview: [] } };
    if (messages.length === 0) return next;
    next = appendGameEvent(next, {
      ply: state.moveHistory.length + 1,
      type: 'modifier',
      modifierId: ID,
      title: 'Respawn',
      message: messages.join(' '),
      ...(back.length ? { squares: back } : {}),
    });
    return next;
  },

  // Learn pawns made during a move too (a Moneyball drop), so one lost before the next turn still counts.
  onPostMove(state) {
    const data = read(state);
    const next = cloneState(state);
    next.modifierState = { ...next.modifierState, [ID]: { ...withSeen(state, data), lastRound: data.lastRound, preview: data.preview } };
    return next;
  },

  // Online: the ledger stays on the server. The viewer gets the shown squares they can see.
  redactState(state, viewer) {
    const visible = getVisibleSquares(state, viewer);
    const preview = (read(state).preview ?? []).filter(sq => !visible || visible.has(sq));
    return { preview };
  },
};
