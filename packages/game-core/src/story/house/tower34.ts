import type { Color, GameState, Move, Piece, Square } from '../../engine/types';
import type { ModifierDefinition } from '../../modifiers/types';
import { applyMoveInternal, buildMove, cloneState, hasAnyValidMove } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isInCheck } from '../../engine/moveGenerator';
import { validateMove } from '../../engine/moveValidator';
import { canHoldBarrier, clearBarrier, cutsOffAKing, placeBarriers } from '../../engine/barriers';
import { prngPickIndex } from '../../engine/prng';
import { pieceValue } from '../../engine/pieceValue';
import { capturedIds } from '../../modifiers/captures';
import { moveRuleHooks, registerMoveRule } from '../../modifiers/move-rules';
import { getGroundskeeperState } from '../boss/groundskeeper';
import { GROUNDSKEEPER_TUNING } from '../boss/groundskeeperData';
import { getDiplomatState } from '../boss/diplomat';
import { HOUSE_RULE_IDS } from '../shopIds';
import { HOUSE_RULE_INFO } from '../houseRules';
import {
  FULL_ROUND,
  findPieceById,
  foeOf,
  getHouseState,
  houseEvent,
  houseSide,
  registerHouseRule,
  registerHouseView,
  saveHouseState,
  timedHouseRule,
  type HouseState,
} from './framework';
import { NOT_KINGS, barriersGone, fileOf, liftHouseBarriers, nextToAKing, pieces, rankOf, sq } from './tower12';

/**
 * The House Rules of Towers 3 and 4 (docs/design/story-run-shop.md section 2.4,
 * H7 to H12). As in Towers 1 and 2, the bot plays each one through these rules
 * (fixed choices from the position) or, for Mirror Step, as an enemy-only
 * ability its search weighs like any move.
 */

const H = HOUSE_RULE_IDS;
const COLORS: Color[] = ['white', 'black'];

function baseDef(id: string): Omit<ModifierDefinition, 'onActivate'> {
  return { id, name: HOUSE_RULE_INFO[id as keyof typeof HOUSE_RULE_INFO].name, category: 'A', pointCost: 0, curseRating: 0, activeFor: 'both', draftScope: 'owned' };
}

function initState(state: GameState, id: string, data: Record<string, unknown> = {}): GameState {
  const next = cloneState(state);
  saveHouseState(next, id, { uses: 0, plan: null, active: null, tick: 0, data });
  return next;
}

/** The rule's state, deep-copied, so a change never reaches the state it came from. */
function copyOf(state: GameState, id: string): HouseState {
  return JSON.parse(JSON.stringify(getHouseState(state, id))) as HouseState;
}

/** True when the new position puts a King in check that was not in check before. */
function newCheck(before: GameState, after: GameState): boolean {
  return COLORS.some(c => isInCheck(after, c) && !isInCheck(before, c));
}

// ── H7 Graft ────────────────────────────────────────────────────────────────

/** At most 3 grafts a match. A graft that never sprouts does not count. */
export const GRAFT_MAX = 3;
/** A bud sprouts only if its square empties within this many rounds of the capture; else it dries up. */
export const GRAFT_WAIT_ROUNDS = 3;

interface GraftData {
  /**
   * Captured pawns' squares. From the start of turn `at` a bud sprouts the first
   * turn its square is empty; if it is still busy at turn `until`, it dries up.
   */
  buds: { square: Square; at: number; until: number }[];
  /** Seedlings, growing into hedges at the start of turn `at` if nothing stands on them. */
  seedlings: { square: Square; at: number }[];
  /** Hedges, wilting at the start of turn `at`. */
  hedges: { square: Square; at: number }[];
  grafts: number;
}

const graftData = (s: HouseState) => s.data as unknown as GraftData;

/** Hazel's Graft is live in her phase 2 only; anywhere else, always. */
function graftLive(state: GameState): boolean {
  const hazel = getGroundskeeperState(state);
  return !hazel || hazel.season === 2;
}

function graftTurn(state: GameState): GameState {
  const prev = getHouseState(state, H.graft);
  if (!prev || state.status !== 'active' || prev.tick === state.turnNumber) return state;
  let next = cloneState(state);
  const s = { ...copyOf(state, H.graft), tick: state.turnNumber };
  const d = graftData(s);
  const lines: { text: string; squares: Square[] }[] = [];
  // Hedges wilt; one whose going would check a King stays a turn more.
  d.hedges = d.hedges.filter(h => {
    if (state.turnNumber < h.at) return true;
    const tile = next.tiles.get(h.square);
    const before = cloneState(next);
    clearBarrier(next, h.square);
    if (tile && newCheck(before, next)) {
      next.tiles.set(h.square, tile);
      return true;
    }
    lines.push({ text: `The grafted hedge on ${h.square} wilts.`, squares: [h.square] });
    return false;
  });
  // Seedlings grow, unless trampled, next to a King, or it would leave a side without a move.
  d.seedlings = d.seedlings.filter(sd => {
    if (state.turnNumber < sd.at) return true;
    if (!canHoldBarrier(next, sd.square) || next.tiles.get(sd.square)?.barrier || nextToAKing(next, sd.square) || cutsOffAKing(next, [sd.square])) {
      lines.push({ text: `The grafted seedling on ${sd.square} is gone.`, squares: [sd.square] });
      return false;
    }
    const trial = cloneState(next);
    placeBarriers(trial, [sd.square], { kind: 'hedge', until: Infinity });
    if (!hasAnyValidMove(trial) || !hasAnyValidMove({ ...trial, turn: foeOf(trial.turn) }) || newCheck(next, trial)) {
      lines.push({ text: `The grafted seedling on ${sd.square} wilts.`, squares: [sd.square] });
      return false;
    }
    next = trial;
    d.hedges.push({ square: sd.square, at: state.turnNumber + GROUNDSKEEPER_TUNING.hedgeRounds * FULL_ROUND });
    // A use is a hedge that grows (read by the balance harness; Graft has no use limit of its own).
    s.uses += 1;
    lines.push({ text: `The graft on ${sd.square} grows into a hedge for ${GROUNDSKEEPER_TUNING.hedgeRounds} rounds.`, squares: [sd.square] });
    return false;
  });
  // Buds sprout into seedlings once their square is empty (no piece, no hedge or
  // wall). The piece that took the pawn stands there, so a bud waits for it to
  // leave, up to GRAFT_WAIT_ROUNDS after the capture. The King checks come when
  // the seedling grows.
  d.buds = d.buds.filter(b => {
    if (state.turnNumber < b.at) return true;
    if (!canHoldBarrier(next, b.square) || next.tiles.get(b.square)?.barrier) {
      if (state.turnNumber < (b.until ?? b.at)) return true;
      // A graft that never sprouts does not count toward the 3.
      d.grafts = Math.max(0, d.grafts - 1);
      lines.push({ text: `The graft on ${b.square} dries up. No seedling sprouts.`, squares: [b.square] });
      return false;
    }
    d.seedlings.push({ square: b.square, at: state.turnNumber + FULL_ROUND });
    lines.push({ text: `A grafted seedling sprouts on ${b.square}. It grows into a hedge next round unless a piece stands on it.`, squares: [b.square] });
    return false;
  });
  saveHouseState(next, H.graft, s);
  for (const line of lines) next = houseEvent(next, H.graft, line.text, line.squares);
  return next;
}

export const graftDef: ModifierDefinition = {
  ...baseDef(H.graft),
  onActivate: state => initState(state, H.graft, { buds: [], seedlings: [], hedges: [], grafts: 0 }),
  onTurnStart: graftTurn,
  onCapture(state, _move, captured) {
    const prev = getHouseState(state, H.graft);
    if (!prev || captured.type !== 'pawn' || captured.color !== houseSide(state, H.graft) || !graftLive(state)) return state;
    const s = copyOf(state, H.graft);
    const d = graftData(s);
    if (d.grafts >= GRAFT_MAX) return state;
    // One graft a square: a square already waiting or sprouting takes no second one.
    if (d.buds.some(b => b.square === captured.square) || d.seedlings.some(x => x.square === captured.square)) return state;
    d.grafts += 1;
    // From next round on, it sprouts as soon as the square is empty, up to 3 rounds after the capture.
    d.buds.push({ square: captured.square, at: state.turnNumber + FULL_ROUND, until: state.turnNumber + GRAFT_WAIT_ROUNDS * FULL_ROUND });
    const next = cloneState(state);
    saveHouseState(next, H.graft, s);
    return houseEvent(next, H.graft, `The pawn on ${captured.square} leaves a graft. If the square is empty within ${GRAFT_WAIT_ROUNDS} rounds, a seedling sprouts there.`, [captured.square]);
  },
};

// ── H8 Moss Creep ───────────────────────────────────────────────────────────

/** A hedge every 6 rounds: up for 3, then 3 at rest. The first grows in round 6. */
export const MOSS_PLIES = 3 * FULL_ROUND;
export const MOSS_REST_ROUNDS = 3;
export const MOSS_FIRST_ROUND = 6;

/** Empty squares next to a Viktor pawn, the square in front of his most advanced pawn first. */
function mossSquares(state: GameState, enemy: Color): Square[] {
  const foe = foeOf(enemy);
  const dir = foe === 'white' ? 1 : -1;
  const out: { s: Square; score: number }[] = [];
  for (const pawn of pieces(state, foe).filter(p => p.type === 'pawn')) {
    const adv = (rankOf(pawn.square) - (foe === 'white' ? 2 : 7)) * dir;
    for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue;
      const f = fileOf(pawn.square) + df;
      const r = rankOf(pawn.square) + dr;
      if (f < 0 || f > 7 || r < 1 || r > 8) continue;
      const s = sq(f, r);
      // Straight in front blocks the push: that square scores most.
      out.push({ s, score: adv * 10 + (df === 0 && dr === dir ? 5 : 0) });
    }
  }
  return out
    .filter(x => canHoldBarrier(state, x.s) && !state.tiles.get(x.s)?.barrier && !nextToAKing(state, x.s))
    .sort((a, b) => b.score - a.score || a.s.localeCompare(b.s))
    .map(x => x.s)
    .filter((s, i, all) => all.indexOf(s) === i);
}

export const mossCreepDef: ModifierDefinition = timedHouseRule({
  id: H.mossCreep,
  on: 'enemy',
  maxUses: Infinity,
  lasts: MOSS_PLIES,
  // The announcement round counts as rest, so the next hedge grows 6 rounds after the last.
  cooldown: MOSS_REST_ROUNDS - 1,
  eachTurn: state => liftHouseBarriers(state, 'hedge'),
  canEnd: barriersGone('hedge'),
  ready: state => Math.ceil(state.turnNumber / 2) >= MOSS_FIRST_ROUND - 1,
  plan(state, _s, enemy) {
    const s = mossSquares(state, enemy).find(x => !cutsOffAKing(state, [x]));
    return s ? { squares: [s], pieceIds: [] } : null;
  },
  announceLine: (_s, plan) => `Moss creeps toward ${plan.squares[0]}. A hedge grows there next round, for 3 rounds.`,
  start(next, plan) {
    const s = plan.squares[0];
    if (!canHoldBarrier(next, s) || nextToAKing(next, s) || cutsOffAKing(next, [s])) return { line: `Something stands on ${s}. The moss dries up.`, fizzle: true };
    placeBarriers(next, [s], { kind: 'hedge', until: next.turnNumber + MOSS_PLIES });
    return { line: `A mossy hedge grows on ${s} for 3 rounds.` };
  },
  endLine: 'The mossy hedge dies back.',
});

// ── H9 Perennial ────────────────────────────────────────────────────────────

/** The sapling grows 5 rounds after the capture (owner, 6 Dec; was 3), and cannot move for 2 rounds. */
export const SAPLING_GROW_PLIES = 5 * FULL_ROUND;
export const SAPLING_HOLD_PLIES = 2 * FULL_ROUND;

interface PerennialData {
  /** Home squares of the enemy's knights and bishops at the start, by piece id. */
  homes: Record<string, Square>;
  /** Set once the first knight or bishop is captured. */
  sprout: { home: Square; at: number } | null;
  /** The sapling once grown: it cannot move before turn `until`. */
  sapling: { id: string; until: number } | null;
  done: boolean;
}

const perennialData = (s: HouseState) => s.data as unknown as PerennialData;

function perennialTurn(state: GameState): GameState {
  const prev = getHouseState(state, H.perennial);
  if (!prev || state.status !== 'active' || prev.tick === state.turnNumber) return state;
  const s = { ...copyOf(state, H.perennial), tick: state.turnNumber };
  const d = perennialData(s);
  let next = cloneState(state);
  if (d.sapling && state.turnNumber >= d.sapling.until) d.sapling = null;
  if (d.sprout && state.turnNumber >= d.sprout.at) {
    const enemy = houseSide(state, H.perennial);
    const home = d.sprout.home;
    const free = !next.pieces.has(home) && !next.tiles.get(home)?.isVoid;
    if (free) {
      const id = `${H.perennial}:sapling`;
      const trial = cloneState(next);
      trial.pieces.set(home, { id, type: 'pawn', color: enemy, square: home, cooldowns: {} });
      // Never a check by growing, and never a side left without a move: it tries again next round.
      if (newCheck(next, trial) || !hasAnyValidMove(trial) || !hasAnyValidMove({ ...trial, turn: foeOf(trial.turn) })) {
        d.sprout = { home, at: state.turnNumber + FULL_ROUND };
      } else {
        next = trial;
        d.sprout = null;
        d.done = true;
        d.sapling = { id, until: state.turnNumber + SAPLING_HOLD_PLIES };
        // A use is a sapling that grows (read by the balance harness).
        s.uses += 1;
        saveHouseState(next, H.perennial, s);
        return houseEvent(next, H.perennial, `A sapling pawn grows on ${home}. It cannot move for 2 rounds.`, [home]);
      }
    } else {
      // The home square is taken: the sapling does not grow (design: "if empty").
      d.sprout = null;
      d.done = true;
      saveHouseState(next, H.perennial, s);
      return houseEvent(next, H.perennial, `No room on ${home}. The sapling does not grow.`, [home]);
    }
  }
  saveHouseState(next, H.perennial, s);
  return next;
}

registerMoveRule(H.perennial, (state, color) => {
  const s = getHouseState(state, H.perennial);
  const sapling = s ? perennialData(s).sapling : null;
  if (!sapling || color !== houseSide(state, H.perennial)) return null;
  return { allows: (st, move) => st.pieces.get(move.from)?.id !== sapling.id, reason: 'Perennial: the sapling cannot move yet.', demand: false };
});

export const perennialDef: ModifierDefinition = {
  ...baseDef(H.perennial),
  onActivate(state) {
    const enemy = houseSide(state, H.perennial);
    const homes: Record<string, Square> = {};
    for (const p of pieces(state, enemy)) if (p.type === 'knight' || p.type === 'bishop') homes[p.id] = p.square;
    return initState(state, H.perennial, { homes, sprout: null, sapling: null, done: false });
  },
  onTurnStart: perennialTurn,
  onCapture(state, _move, captured) {
    const prev = getHouseState(state, H.perennial);
    if (!prev) return state;
    const d = perennialData(prev);
    const home = d.homes[captured.id];
    if (!home || d.done || d.sprout || captured.color !== houseSide(state, H.perennial)) return state;
    const s = copyOf(state, H.perennial);
    perennialData(s).sprout = { home, at: state.turnNumber + SAPLING_GROW_PLIES };
    const next = cloneState(state);
    saveHouseState(next, H.perennial, s);
    return houseEvent(next, H.perennial, `A bud on ${home}: a sapling pawn grows there in ${SAPLING_GROW_PLIES / FULL_ROUND} rounds, if the square is empty.`, [home]);
  },
  ...moveRuleHooks(H.perennial),
};

// ── H10 Diplomatic Immunity ─────────────────────────────────────────────────

const points = (p: Piece) => Math.round(pieceValue(p) / 100);

const centrality = (s: Square) => Math.abs(fileOf(s) - 3.5) + Math.abs(rankOf(s) - 4.5);

/** The marked piece: the enemy's most central knight or bishop, a seeded pick between equals. */
function pickEnvoy(state: GameState, enemy: Color): Piece | null {
  const minors = pieces(state, enemy).filter(p => p.type === 'knight' || p.type === 'bishop');
  if (!minors.length) return null;
  const best = Math.min(...minors.map(p => centrality(p.square)));
  const tied = minors.filter(p => centrality(p.square) === best).sort((a, b) => a.square.localeCompare(b.square));
  const [i, prng] = prngPickIndex(state.prngState, tied.length);
  state.prngState = prng;
  return tied[i];
}

const envoyId = (state: GameState) => (getHouseState(state, H.diplomaticImmunity)?.data.envoy as string | undefined) ?? null;

registerMoveRule(H.diplomaticImmunity, (state, color) => {
  const id = envoyId(state);
  if (!id || color === houseSide(state, H.diplomaticImmunity)) return null;
  return {
    allows: (st, move) => {
      const envoy = findPieceById(st, id);
      const mover = st.pieces.get(move.from);
      // Whole points, as players count them: a knight and a bishop are equal (3).
      if (!envoy || !mover || points(mover) <= points(envoy)) return true;
      return !capturedIds(st, move).includes(id);
    },
    reason: 'Diplomatic Immunity: only a pawn or a piece worth no more than it may take that piece.',
    demand: false,
  };
});

export const diplomaticImmunityDef: ModifierDefinition = {
  ...baseDef(H.diplomaticImmunity),
  onActivate(state) {
    const next = initState(state, H.diplomaticImmunity);
    const envoy = pickEnvoy(next, houseSide(next, H.diplomaticImmunity));
    const s = getHouseState(next, H.diplomaticImmunity)!;
    saveHouseState(next, H.diplomaticImmunity, { ...s, data: { envoy: envoy?.id ?? null } });
    return next;
  },
  ...moveRuleHooks(H.diplomaticImmunity),
};

// ── H11 Mirror Step ─────────────────────────────────────────────────────────

const mirror = (s: Square) => sq(fileOf(s), 9 - rankOf(s));

/** The square `piece` may mirror Viktor's last move to, or null. */
export function mirrorStepSquare(state: GameState, piece: Piece): Square | null {
  const s = getHouseState(state, H.mirrorStep);
  const enemy = houseSide(state, H.mirrorStep);
  if (!s || s.uses > 0 || piece.type === 'king' || piece.color !== enemy) return null;
  const last = state.moveHistory[state.moveHistory.length - 1];
  if (!last || last.move.playerColor === enemy) return null;
  const m = last.move;
  if (m.ability || m.isCastle || m.isEnPassant || m.promotion || m.dropType) return null;
  if (mirror(m.from) !== piece.square) return null;
  const to = mirror(m.to);
  const target = state.pieces.get(to);
  if (target && (target.type === 'king' || target.color === enemy)) return null;
  // Legal for it: one of its own moves, with no promotion.
  if (!getLegalMovesForPiece(state, piece).includes(to)) return null;
  if (piece.type === 'pawn' && (rankOf(to) === 1 || rankOf(to) === 8)) return null;
  if (!validateMove(state, { from: piece.square, to, playerColor: enemy }).valid) return null;
  return to;
}

export const mirrorStepDef: ModifierDefinition = {
  ...baseDef(H.mirrorStep),
  category: 'C',
  onActivate: state => initState(state, H.mirrorStep),
  ability: {
    label: 'Mirror Step',
    hint: 'Copy your opponent\'s last move, mirrored. Once a match.',
    pieceTypes: NOT_KINGS,
    cooldown: 0,
    startsCooldown: () => false,
    getTargets(state, piece) {
      const to = mirrorStepSquare(state, piece);
      return to ? [to] : [];
    },
    apply(state, move) {
      const captured = state.pieces.get(move.to);
      const next = applyMoveInternal(state, { from: move.from, to: move.to, playerColor: move.playerColor });
      const s = getHouseState(next, H.mirrorStep)!;
      saveHouseState(next, H.mirrorStep, { ...s, uses: s.uses + 1 });
      return { state: next, ...(captured ? { captured } : {}) };
    },
    notation: (_state, move: Move) => `Mirror Step ${move.from}-${move.to}`,
  },
};

// ── H12 Point of Order ──────────────────────────────────────────────────────

/** Two rounds without Queen captures. */
export const ORDER_PLIES = 2 * FULL_ROUND;

/** Viktor's Queen with a capture worth 3 or more now, or null. */
function orderTarget(state: GameState, foe: Color): Piece | null {
  for (const q of pieces(state, foe).filter(p => p.type === 'queen')) {
    // Raw moves first; only a capture worth 3 or more is validated (this runs inside the bot search).
    for (const to of getLegalMovesForPiece(state, q)) {
      const victim = state.pieces.get(to);
      if (!victim || victim.color === foe || pieceValue(victim) < 300) continue;
      if (validateMove(state, { ...buildMove(state, q.square, to), playerColor: foe }).valid) return q;
    }
  }
  return null;
}

export const pointOfOrderDef: ModifierDefinition = timedHouseRule({
  id: H.pointOfOrder,
  on: 'viktor',
  maxUses: 1,
  lasts: ORDER_PLIES,
  fizzleKeepsUse: true,
  // The Diplomat calls it in Session 2 only.
  ready: state => {
    const envoy = getDiplomatState(state);
    return !envoy || envoy.session === 2;
  },
  plan(state, _s, enemy) {
    const queen = orderTarget(state, foeOf(enemy));
    return queen ? { squares: [queen.square], pieceIds: [queen.id] } : null;
  },
  announceLine: (_s, plan) => `Point of Order! From next round, your Queen on ${plan.squares[0]} cannot capture for 2 rounds.`,
  start(next, plan, enemy) {
    const queen = findPieceById(next, plan.pieceIds[0]);
    if (!queen || queen.color !== foeOf(enemy)) return { line: 'The Queen is gone. The point is withdrawn.', fizzle: true };
    return { line: `Point of Order: your Queen on ${queen.square} cannot capture for 2 rounds. It can still move and give check.`, squares: [queen.square], pieceIds: [queen.id] };
  },
  moveRule: (_state, active, enemy, color) => (color !== foeOf(enemy) ? null : {
    allows: (s, move) => s.pieces.get(move.from)?.id !== active.pieceIds[0] || capturedIds(s, move).length === 0,
    reason: 'Point of Order: your Queen cannot capture this round.',
    demand: false,
  }),
  endLine: 'Point of Order is over. Your Queen may capture again.',
});

// ── What the screens show for the passive rules ─────────────────────────────

registerHouseView(H.graft, (state, s) => {
  if (!s) return {};
  const d = graftData(s);
  const enemy = houseSide(state, H.graft);
  const live = d.grafts < GRAFT_MAX && graftLive(state);
  // Before Hazel's phase 2 it has not started: "Not used yet", never "Used".
  const notYet = d.grafts < GRAFT_MAX && (getGroundskeeperState(state)?.season ?? 2) < 2;
  return {
    status: live ? 'passive' : d.seedlings.length || d.hedges.length || d.buds.length ? 'active' : notYet ? 'ready' : 'used',
    // A bud badge on each enemy pawn while Graft is live; the seedlings and hedges marked.
    pieceIds: live ? pieces(state, enemy).filter(p => p.type === 'pawn').map(p => p.id) : [],
    squares: [...d.buds, ...d.seedlings, ...d.hedges].map(x => x.square),
  };
});

registerHouseView(H.perennial, (state, s) => {
  if (!s) return {};
  const d = perennialData(s);
  if (d.sprout) return { status: 'announced', inRounds: Math.max(1, Math.ceil((d.sprout.at - state.turnNumber) / FULL_ROUND)), squares: [d.sprout.home] };
  if (d.sapling) return { status: 'active', pieceIds: [d.sapling.id] };
  return { status: d.done ? 'used' : 'passive' };
});

registerHouseView(H.diplomaticImmunity, state => {
  const id = envoyId(state);
  return { status: 'passive', pieceIds: id && findPieceById(state, id) ? [id] : [] };
});

/** Mirror Step: the enemy piece that could mirror Viktor's last move right now, marked. */
registerHouseView(H.mirrorStep, (state, s) => {
  if (s && s.uses > 0) return { status: 'used' };
  const piece = pieces(state, houseSide(state, H.mirrorStep)).find(p => mirrorStepSquare(state, p) !== null);
  return { status: 'passive', pieceIds: piece ? [piece.id] : [] };
});

for (const def of [graftDef, mossCreepDef, perennialDef, diplomaticImmunityDef, mirrorStepDef, pointOfOrderDef]) registerHouseRule(def);
