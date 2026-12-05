import type { ModifierDefinition } from '../../modifiers/types';
import { earlyWarningRounds, spendEarlyWarning } from '../../engine/napkins';
import type { Color, DraftModifierPick, GameState, Move, PieceType, Square } from '../../engine/types';
import { appendGameEvent, cloneState, hasAnyValidMove } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { prngPickIndex } from '../../engine/prng';
import { bootsReady, hasRelic, MATCH_RELICS } from '../../engine/relics';
import { clearBarrier, placeBarriers } from '../../engine/barriers';
import { modifierRegistry } from '../../modifiers/registry';
import { moveRuleHooks, registerMoveRule } from '../../modifiers/move-rules';
import { affectsColor } from '../../modifiers/owner';
import { capturedIds } from '../../modifiers/captures';
import { useBoots } from '../../modifiers/boots';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { GROUNDSKEEPER_TUNING, SEASONS, type Season } from './groundskeeperData';
import { houseRuleBusy, registerEffectSlot } from '../house/framework';

/**
 * Tower 3's boss, Hazel Moss the Groundskeeper (docs/story/tower-3.md section 9).
 * Pruning Season: she plants a row of seedlings; a round later each one left
 * grows into a hedge that blocks both sides for 3 rounds, then wilts. Any
 * piece that lands on a seedling tramples it. Summer rows leave compost when
 * they wilt; Mushroom Season alternates a Fairy Ring with a row. Only one of
 * these is on the board at a time. Viktor's tramples move the Seasons on.
 *
 * Every square comes from the match's seeded generator, so replays rebuild
 * every row. Rounds are `flags.fullMoveNumber`; everything happens at the
 * start of Viktor's turn. Viktor is White, the Groundskeeper Black.
 */

export const GROUNDSKEEPER_ID = 'BOSS-groundskeeper';
/** The Notebook's "Read her plans": her first row shows from the start of the fight. */
export const GROUNDSKEEPER_NOTEBOOK_ID = 'BOSS-groundskeeper-notebook';

const VIKTOR: Color = 'white';
const KEEPER: Color = 'black';
const FILES = 'abcdefgh';

export type RowStage = 'planned' | 'seedling' | 'hedge' | 'compost';

export interface Row {
  stage: RowStage;
  squares: Square[];
  /** Seedlings appear at the start of this round. */
  plantRound: number;
  /** Seedlings left grow at the start of this round. */
  growRound: number;
  /** Hedges wilt (and compost starts) at the start of this round. */
  wiltRound: number;
  /** Compost ends at the start of this round. */
  endRound: number;
  /** Planted in a Season that leaves compost. */
  compost: boolean;
  /** Every hedge that grew: they all become compost, even when one is held back a round. */
  grown?: Square[];
}

export interface Ring {
  stage: 'warning' | 'active';
  squares: Square[];
  startRound: number;
  endRound: number;
}

export type SeasonReason = 'start' | 'material' | 'trample' | 'round';

export interface GroundskeeperStats {
  /** Seedlings planted. */
  planted: number;
  /** Seedlings Viktor trampled. */
  trampled: number;
  /** Seedlings trampled by anyone (her pieces, the mower). */
  trampledAll: number;
  /** Hedges that grew. */
  hedges: number;
  rings: number;
  /** Plantings with nowhere to go. */
  nowhere: number;
}

export interface GroundskeeperState {
  season: Season;
  seasonReason: SeasonReason;
  /** Viktor's tramples in the current Season. */
  trampledInSeason: number;
  row: Row | null;
  ring: Ring | null;
  /** The next planting (or ring) happens at the start of this round. */
  nextAt: number;
  nextKind: 'row' | 'ring';
  /** Knights held by compost: they cannot move on their owner's next move (cleared once that side moves). */
  stuck: { id: string; color: Color }[];
  /** The last turnNumber acted on, so a second onTurnStart is a no-op. */
  tick: number;
  stats: GroundskeeperStats;
}

const VALUES: Partial<Record<PieceType, number>> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9, king: 0 };
const KEEPER_START = 39;

export function getGroundskeeperState(state: GameState): GroundskeeperState | null {
  return (state.modifierState[GROUNDSKEEPER_ID] as GroundskeeperState | undefined) ?? null;
}

function save(state: GameState, s: GroundskeeperState): void {
  state.modifierState = { ...state.modifierState, [GROUNDSKEEPER_ID]: s };
}

export function keeperMaterialLost(state: GameState): number {
  let total = 0;
  for (const piece of state.pieces.values()) if (piece.color === KEEPER) total += VALUES[piece.type] ?? 3;
  return Math.max(0, KEEPER_START - total);
}

const roundOf = (state: GameState): number => state.flags.fullMoveNumber;

function event(state: GameState, title: string, message: string, squares: Square[] = []): GameState {
  return appendGameEvent(state, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: GROUNDSKEEPER_ID,
    title,
    message,
    ...(squares.length ? { squares: [...new Set(squares)] } : {}),
  });
}

/** Rounds of warning: 1, or 2 with the Almanac, the Pocket Watch or the Crayon of Truth. */
function lead(state: GameState): number {
  // Early Warning (a Story Napkin) adds a round, until the next effect is announced with it.
  return ([MATCH_RELICS.almanac, MATCH_RELICS.pocketWatch, MATCH_RELICS.crayonOfTruth].some(id => hasRelic(state, VIKTOR, id)) ? 2 : 1) + earlyWarningRounds(state);
}

// ── Squares ─────────────────────────────────────────────────────────────────

const sq = (f: number, r: number): Square => `${FILES[f]}${r}` as Square;

/** Every row of `n` side-by-side squares in one rank or file, ranks 3 to 6, files b to g. */
function rowsOf(n: number): Square[][] {
  const rows: Square[][] = [];
  for (let r = 3; r <= 6; r++) for (let f = 1; f + n - 1 <= 6; f++) rows.push(Array.from({ length: n }, (_, i) => sq(f + i, r)));
  for (let f = 1; f <= 6; f++) for (let r = 3; r + n - 1 <= 6; r++) rows.push(Array.from({ length: n }, (_, i) => sq(f, r + i)));
  return rows;
}

/** Every 3x3 block inside ranks 3 to 6 (Crop Circles' blocks). */
const RING_BLOCKS: Square[][] = (() => {
  const blocks: Square[][] = [];
  for (let f = 0; f <= 5; f++) for (let r = 3; r <= 4; r++) {
    const block: Square[] = [];
    for (let df = 0; df < 3; df++) for (let dr = 0; dr < 3; dr++) block.push(sq(f + df, r + dr));
    blocks.push(block);
  }
  return blocks;
})();

function kingSquares(state: GameState): Square[] {
  return [...state.pieces.values()].filter(p => p.type === 'king').map(p => p.square);
}

function nearKing(state: GameState, square: Square): boolean {
  const f = square.charCodeAt(0);
  const r = Number(square[1]);
  return kingSquares(state).some(k => Math.abs(k.charCodeAt(0) - f) <= 1 && Math.abs(Number(k[1]) - r) <= 1);
}

/** A square no other card uses: no tile flag, no effect, no piece. */
function freeSquare(state: GameState, square: Square): boolean {
  if (state.pieces.has(square)) return false;
  const tile = state.tiles.get(square);
  if (!tile) return true;
  const { square: _s, effects, ...flags } = tile;
  return effects.length === 0 && !Object.values(flags).some(Boolean);
}

/** A square a seedling may go on now: free, and not on or next to a King. */
function plantable(state: GameState, square: Square): boolean {
  return freeSquare(state, square) && !nearKing(state, square);
}

function pickRow(state: GameState, n: number): Square[] | null {
  const rows = rowsOf(n).filter(row => row.every(s => plantable(state, s)));
  if (!rows.length) return null;
  const [idx, prng] = prngPickIndex(state.prngState, rows.length);
  state.prngState = prng;
  return rows[idx];
}

function pickRing(state: GameState): Square[] | null {
  const blocks = RING_BLOCKS.filter(block => block.every(s => {
    const tile = state.tiles.get(s);
    return !tile?.isVoid && !tile?.cropCircle && !tile?.barrier;
  }));
  if (!blocks.length) return null;
  const [idx, prng] = prngPickIndex(state.prngState, blocks.length);
  state.prngState = prng;
  return blocks[idx];
}

function setRingTiles(state: GameState, squares: readonly Square[], phase: 'warning' | 'active' | null): void {
  for (const s of squares) {
    const tile = state.tiles.get(s);
    if (phase) {
      state.tiles.set(s, { ...(tile ?? { square: s, effects: [] }), cropCircle: phase });
      continue;
    }
    if (!tile?.cropCircle) continue;
    const { cropCircle: _c, ...rest } = tile;
    const { square: _s, effects, ...flags } = rest;
    if (effects.length === 0 && !Object.values(flags).some(Boolean)) state.tiles.delete(s);
    else state.tiles.set(s, rest);
  }
}

/** Squares strictly between two squares on one line, or none. */
function between(from: Square, to: Square): Square[] {
  const df = to.charCodeAt(0) - from.charCodeAt(0);
  const dr = Number(to[1]) - Number(from[1]);
  if (!(df === 0 || dr === 0 || Math.abs(df) === Math.abs(dr))) return [];
  const steps = Math.max(Math.abs(df), Math.abs(dr));
  const out: Square[] = [];
  for (let i = 1; i < steps; i++) out.push(sq(from.charCodeAt(0) - 97 + Math.sign(df) * i, Number(from[1]) + Math.sign(dr) * i));
  return out;
}

export function isCompostSquare(state: GameState, square: Square): boolean {
  const row = getGroundskeeperState(state)?.row;
  return row?.stage === 'compost' && row.squares.includes(square);
}

/** Why compost stops this move, or null. Kings are never slowed. */
function compostBlock(state: GameState, s: GroundskeeperState, move: Move): string | null {
  const piece = state.pieces.get(move.from);
  if (!piece || piece.type === 'king') return null;
  if (s.stuck.some(k => k.id === piece.id && k.color === state.turn)) return 'This knight is stuck in compost this turn.';
  if (s.row?.stage !== 'compost' || move.ability) return null;
  if (between(move.from, move.to).some(x => s.row!.squares.includes(x))) return 'Compost: a piece that enters must stop there.';
  return null;
}

// ── Seasons ─────────────────────────────────────────────────────────────────

function targetSeason(state: GameState, s: GroundskeeperState): { season: Season; reason: SeasonReason } {
  const lost = keeperMaterialLost(state);
  const round = roundOf(state);
  const trampled = s.trampledInSeason >= GROUNDSKEEPER_TUNING.trample;
  if (s.season < 3 && (lost >= SEASONS[3].lost || (s.season === 2 && trampled) || round >= SEASONS[3].round)) {
    return { season: 3, reason: lost >= SEASONS[3].lost ? 'material' : s.season === 2 && trampled ? 'trample' : 'round' };
  }
  if (s.season < 2 && (lost >= SEASONS[2].lost || trampled || round >= SEASONS[2].round)) {
    return { season: 2, reason: lost >= SEASONS[2].lost ? 'material' : trampled ? 'trample' : 'round' };
  }
  return { season: s.season, reason: s.seasonReason };
}

// ── Turn start ──────────────────────────────────────────────────────────────

/** Grows the seedlings left: each becomes a hedge, unless it is next to a King or would leave a side with no move. */
function grow(next: GameState, s: GroundskeeperState, row: Row): { state: GameState; grown: Square[]; wilted: Square[] } {
  const grown: Square[] = [];
  const wilted: Square[] = [];
  for (const square of row.squares) {
    if (!plantable(next, square)) {
      wilted.push(square);
      continue;
    }
    const trial = cloneState(next);
    placeBarriers(trial, [square], { kind: 'hedge', until: Infinity });
    const blackTurn = { ...trial, turn: KEEPER };
    // Rule 06 safety net: a hedge never leaves a side without a legal move.
    if (!hasAnyValidMove(trial) || !hasAnyValidMove(blackTurn)) {
      wilted.push(square);
      continue;
    }
    next = trial;
    grown.push(square);
  }
  s.stats = { ...s.stats, hedges: s.stats.hedges + grown.length };
  return { state: next, grown, wilted };
}

/**
 * Takes the hedges out. One whose going would leave her King in check (off her turn),
 * or would check Viktor by happening, stays a round more.
 */
function wilt(next: GameState, squares: readonly Square[]): { state: GameState; gone: Square[]; kept: Square[] } {
  const gone: Square[] = [];
  const kept: Square[] = [];
  const viktorChecked = isInCheck(next, VIKTOR);
  for (const square of squares) {
    const tile = next.tiles.get(square);
    clearBarrier(next, square);
    if (tile && (isInCheck(next, KEEPER) || (!viktorChecked && isInCheck(next, VIKTOR)))) {
      next.tiles.set(square, tile);
      kept.push(square);
    } else gone.push(square);
  }
  return { state: next, gone, kept };
}

/** Tramples: any seedling a piece now stands on is gone. Returns the squares. */
function trample(state: GameState, s: GroundskeeperState): Square[] {
  if (s.row?.stage !== 'seedling') return [];
  const flat = s.row.squares.filter(x => state.pieces.has(x));
  if (!flat.length) return [];
  const left = s.row.squares.filter(x => !flat.includes(x));
  s.row = left.length ? { ...s.row, squares: left } : null;
  s.stats = { ...s.stats, trampledAll: s.stats.trampledAll + flat.length };
  return flat;
}

function plantRow(next: GameState, s: GroundskeeperState, round: number, stage: 'planned' | 'seedling', plantRound: number): GameState {
  const size = SEASONS[s.season].rowSize;
  const squares = pickRow(next, size);
  if (!squares) {
    s.stats = { ...s.stats, nowhere: s.stats.nowhere + 1 };
    s.nextAt = round + 1;
    return event(next, 'Nowhere to plant', 'Groundskeeper: "Hm. Full up." Nothing is planted this round.');
  }
  const t = GROUNDSKEEPER_TUNING;
  s.row = {
    stage,
    squares,
    plantRound,
    growRound: plantRound + 1,
    wiltRound: plantRound + 1 + t.hedgeRounds,
    endRound: plantRound + 1 + t.hedgeRounds + (SEASONS[s.season].compost ? t.compostRounds : 0),
    compost: SEASONS[s.season].compost,
  };
  s.nextAt = plantRound + t.every;
  if (SEASONS[s.season].rings) s.nextKind = 'ring';
  if (stage === 'planned') return event(next, 'Planting plan', `She will plant seedlings on ${squares.join(', ')} next round.`, squares);
  s.stats = { ...s.stats, planted: s.stats.planted + squares.length };
  return event(next, 'Seedlings', `Seedlings on ${squares.join(', ')}. They grow into hedges next round. Land on one to trample it.`, squares);
}

function turnStart(state: GameState): GameState {
  const prev = getGroundskeeperState(state);
  if (!prev || state.status !== 'active' || state.turn !== VIKTOR || prev.tick === state.turnNumber) return state;
  let next = cloneState(state);
  const s: GroundskeeperState = { ...prev, tick: state.turnNumber };
  const round = roundOf(state);
  const t = GROUNDSKEEPER_TUNING;

  // The mower or a push may have put a piece on a seedling: that tramples it (not Viktor's).
  const pushed = trample(next, s);
  if (pushed.length) next = event(next, 'Trampled', `The seedling on ${pushed.join(' and ')} is flattened.`, pushed);

  // Seasons only move forward. On a Season round nothing new is planted; seedlings still grow on time.
  const target = targetSeason(next, s);
  const seasonRound = target.season > s.season;
  if (seasonRound) {
    s.season = target.season;
    s.seasonReason = target.reason;
    s.trampledInSeason = 0;
    // Mushroom Season starts with a Fairy Ring (once the board is clear).
    if (SEASONS[s.season].rings) s.nextKind = 'ring';
    const how = s.season === 2 ? 'Rows of 3 seedlings now, and wilted rows leave compost.' : 'Now a Fairy Ring, then a row, in turn.';
    next = event(next, SEASONS[s.season].name, how);
  }

  // The row.
  const row = s.row;
  if (row?.stage === 'planned' && round >= row.plantRound && !seasonRound) {
    const left = row.squares.filter(x => plantable(next, x));
    if (left.length) {
      s.row = { ...row, stage: 'seedling', squares: left };
      s.stats = { ...s.stats, planted: s.stats.planted + left.length };
      next = event(next, 'Seedlings', `Seedlings on ${left.join(', ')}. They grow into hedges next round. Land on one to trample it.`, left);
    } else {
      s.row = null;
      s.nextAt = round + 1;
      s.stats = { ...s.stats, nowhere: s.stats.nowhere + 1 };
      next = event(next, 'Nowhere to plant', 'Groundskeeper: "Hm. Full up." She tries again next round.');
    }
  } else if (row?.stage === 'seedling' && round >= row.growRound) {
    const result = grow(next, s, row);
    next = result.state;
    s.row = result.grown.length ? { ...row, stage: 'hedge', squares: result.grown, grown: result.grown, wiltRound: round + t.hedgeRounds, endRound: round + t.hedgeRounds + (row.compost ? t.compostRounds : 0) } : null;
    if (result.grown.length) next = event(next, 'Hedges', `Hedges grow on ${result.grown.join(', ')}. Nothing can land on or cross them for ${t.hedgeRounds} rounds.`, result.grown);
    if (result.wilted.length) next = event(next, 'Wilted', `The seedling on ${result.wilted.join(' and ')} wilts: no hedge grows next to a King or leaves a side without a move.`, result.wilted);
  } else if (row?.stage === 'hedge' && round >= row.wiltRound) {
    const result = wilt(next, row.squares);
    next = result.state;
    if (result.kept.length) {
      s.row = { ...row, squares: result.kept, wiltRound: round + 1, endRound: row.endRound + 1 };
    } else if (row.compost) {
      const squares = [...(row.grown ?? row.squares)];
      s.row = { ...row, stage: 'compost', squares, endRound: round + t.compostRounds };
      next = event(next, 'Compost', `The hedges wilt into compost on ${squares.join(', ')} for ${t.compostRounds} rounds: a piece that enters must stop there, and a knight on it misses its next move. Kings are never slowed.`, row.squares);
    } else {
      s.row = null;
    }
    if (result.gone.length) next = event(next, 'Wilted', `The hedges on ${result.gone.join(', ')} wilt. "Out you come. Good job."`, result.gone);
  } else if (row?.stage === 'compost' && round >= row.endRound) {
    s.row = null;
    next = event(next, 'Compost', 'The compost settles.', row.squares);
  }

  // The Fairy Ring.
  const ring = s.ring;
  if (ring?.stage === 'warning' && round >= ring.startRound) {
    setRingTiles(next, ring.squares, 'active');
    s.ring = { ...ring, stage: 'active' };
    next = event(next, 'Fairy Ring', `A Fairy Ring covers ${ring.squares[0]} to ${ring.squares[8]}. Pieces inside cannot be captured for ${t.ringRounds} rounds.`, ring.squares);
  } else if (ring?.stage === 'active' && round >= ring.endRound) {
    setRingTiles(next, ring.squares, null);
    s.ring = null;
    next = event(next, 'Fairy Ring', 'The Fairy Ring fades.', ring.squares);
  }

  // Something new: one effect at a time, never on a Season round.
  const ahead = lead(next);
  const quiet = !s.row && !s.ring;
  if (!seasonRound && !s.row && !s.ring && round >= s.nextAt - (ahead - 1) && !houseRuleBusy(next)) {
    if (s.nextKind === 'ring') {
      const squares = pickRing(next);
      if (!squares) {
        s.stats = { ...s.stats, nowhere: s.stats.nowhere + 1 };
        s.nextAt = round + 1;
        next = event(next, 'Nowhere to plant', 'Groundskeeper: "Hm. Full up." No room for a Fairy Ring; she tries again next round.');
      } else {
        const start = Math.max(round + 1, s.nextAt + 1);
        setRingTiles(next, squares, 'warning');
        s.ring = { stage: 'warning', squares, startRound: start, endRound: start + t.ringRounds };
        s.stats = { ...s.stats, rings: s.stats.rings + 1 };
        next = event(next, 'Fairy Ring', `A ring of mushrooms is coming up on ${squares[0]} to ${squares[8]}. It appears in ${start - round} round${start - round === 1 ? '' : 's'}.`, squares);
        s.nextAt = Math.max(round, s.nextAt) + t.every;
        s.nextKind = 'row';
      }
    } else if (round >= s.nextAt) {
      next = plantRow(next, s, round, 'seedling', round);
    } else {
      next = plantRow(next, s, round, 'planned', s.nextAt);
    }
  }
  if (quiet && (s.row || s.ring)) spendEarlyWarning(next);
  save(next, s);
  return next;
}

// ── After a move ────────────────────────────────────────────────────────────

function postMove(state: GameState, move: Move): GameState {
  const prev = getGroundskeeperState(state);
  if (!prev) return state;
  let next = cloneState(state);
  // A side that moved has served its stuck knight's missed move.
  const s: GroundskeeperState = { ...prev, stuck: prev.stuck.filter(k => k.color !== move.playerColor) };
  const flat = trample(next, s);
  if (flat.length) {
    if (move.playerColor === VIKTOR) {
      s.trampledInSeason += flat.length;
      s.stats = { ...s.stats, trampled: s.stats.trampled + flat.length };
    }
    next = event(next, 'Trampled', `The seedling on ${flat.join(' and ')} is trampled. Groundskeeper: "Oh."`, flat);
  }
  const piece = next.pieces.get(move.to);
  if (piece && s.row?.stage === 'compost' && piece.type !== 'king') {
    // A move through compost only happens with Wellington Boots: use them up.
    if (!move.ability && between(move.from, move.to).some(x => s.row!.squares.includes(x)) && bootsReady(next, piece.color)) {
      next = useBoots(next, piece.color, move.to, 'compost');
    } else if (piece.type === 'knight' && s.row.squares.includes(move.to)) {
      if (bootsReady(next, piece.color)) next = useBoots(next, piece.color, move.to, 'compost');
      else {
        s.stuck = [...s.stuck.filter(k => k.id !== piece.id), { id: piece.id, color: piece.color }];
        next = event(next, 'Compost', `The knight on ${move.to} is stuck in compost: it cannot move on its next turn.`, [move.to]);
      }
    }
  }
  save(next, s);
  return next;
}

// ── Move rules: compost ─────────────────────────────────────────────────────

registerMoveRule(GROUNDSKEEPER_ID, (state, color) => {
  const s = getGroundskeeperState(state);
  if (!s || (s.row?.stage !== 'compost' && !s.stuck.length)) return null;
  // Wellington Boots: Viktor's first move through compost goes through (used up after the move).
  if (bootsReady(state, color)) return null;
  return { allows: (st, move) => compostBlock(st, s, move) === null, reason: 'Compost: a piece that enters must stop there, and a knight on it misses a move.', demand: false };
});

const rules = moveRuleHooks(GROUNDSKEEPER_ID);

export const groundskeeperDef: ModifierDefinition = {
  id: GROUNDSKEEPER_ID,
  name: 'Pruning Season',
  category: 'A',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const next = cloneState(state);
    const s: GroundskeeperState = {
      season: 1,
      seasonReason: 'start',
      trampledInSeason: 0,
      row: null,
      ring: null,
      nextAt: GROUNDSKEEPER_TUNING.firstPlantRound,
      nextKind: 'row',
      stuck: [],
      tick: 0,
      stats: { planted: 0, trampled: 0, trampledAll: 0, hedges: 0, rings: 0, nowhere: 0 },
    };
    // Read her plans (the Notebook): the first row shows from the start.
    let out = next;
    if (affectsColor(next, GROUNDSKEEPER_NOTEBOOK_ID, KEEPER)) out = plantRow(next, s, roundOf(next), 'planned', s.nextAt);
    save(out, s);
    return out;
  },

  onTurnStart: turnStart,

  onPreMoveValidate(state, move) {
    const ruled = rules.onPreMoveValidate!(state, move);
    if (ruled.blocked) return ruled;
    const s = getGroundskeeperState(state);
    if (s?.ring?.stage !== 'active') return { blocked: false };
    // The Fairy Ring: pieces inside cannot be captured (Crop Circles' ruling; check is never changed).
    const inside = new Set<string>();
    for (const x of s.ring.squares) {
      const piece = state.pieces.get(x);
      if (piece && piece.color !== move.playerColor) inside.add(piece.id);
    }
    if (inside.size && capturedIds(state, move).some(id => inside.has(id))) {
      return { blocked: true, reason: 'Fairy Ring: pieces inside the ring cannot be captured.' };
    }
    return { blocked: false };
  },

  blocksPass: rules.blocksPass,

  onPostMove: postMove,
};

const notebookDef: ModifierDefinition = {
  id: GROUNDSKEEPER_NOTEBOOK_ID,
  name: 'Her Plans',
  category: 'A',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',
};

modifierRegistry.registerHidden(notebookDef);
modifierRegistry.registerHidden(groundskeeperDef);
// The shared one-at-a-time slot: a House Rule waits while a row or ring is out.
registerEffectSlot(GROUNDSKEEPER_ID, state => { const s = getGroundskeeperState(state); return !!(s?.row || s?.ring); });

/** The Groundskeeper's fixed cards, in activation order: her mower, then Pruning Season. */
export function groundskeeperCards(options: { notebook?: boolean } = {}): DraftModifierPick[] {
  return [
    { id: MODIFIER_IDS.theRoomba, sourceColor: KEEPER },
    ...(options.notebook ? [{ id: GROUNDSKEEPER_NOTEBOOK_ID, sourceColor: KEEPER }] : []),
    { id: GROUNDSKEEPER_ID, sourceColor: KEEPER },
  ];
}

/** Viktor may not bring these (tower-3.md section 9, setup). */
export const GROUNDSKEEPER_DRAFT_BLOCKS = {
  ids: [MODIFIER_IDS.cropCircles, MODIFIER_IDS.thisIsMySwamp, MODIFIER_IDS.theRoomba],
  reason: 'The Groundskeeper is using these.',
} as const;

/** What the boss strip shows. */
export interface GroundskeeperView {
  round: number;
  season: Season;
  seasonName: string;
  seasonReason: SeasonReason;
  trampledInSeason: number;
  trampleGoal: number;
  row: (Row & { roundsLeft: number }) | null;
  ring: (Ring & { roundsLeft: number }) | null;
  stats: GroundskeeperStats;
}

export function getGroundskeeperView(state: GameState): GroundskeeperView | null {
  const s = getGroundskeeperState(state);
  if (!s) return null;
  const round = roundOf(state);
  const rowLeft = (r: Row) => Math.max(0, (r.stage === 'planned' ? r.plantRound : r.stage === 'seedling' ? r.growRound : r.stage === 'hedge' ? r.wiltRound : r.endRound) - round);
  return {
    round,
    season: s.season,
    seasonName: SEASONS[s.season].name,
    seasonReason: s.seasonReason,
    trampledInSeason: s.trampledInSeason,
    trampleGoal: GROUNDSKEEPER_TUNING.trample,
    row: s.row ? { ...s.row, roundsLeft: rowLeft(s.row) } : null,
    ring: s.ring ? { ...s.ring, roundsLeft: Math.max(0, (s.ring.stage === 'warning' ? s.ring.startRound : s.ring.endRound) - round) } : null,
    stats: s.stats,
  };
}
