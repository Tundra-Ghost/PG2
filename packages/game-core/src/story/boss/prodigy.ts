import type { ModifierDefinition } from '../../modifiers/types';
import type { Color, DraftModifierPick, GameState, Piece, PieceType, Square } from '../../engine/types';
import { appendGameEvent, applyMoveInternal, buildMove, cloneState, hasAnyValidMove } from '../../engine/gameLoop';
import { getLegalMovesForPiece, isInCheck } from '../../engine/moveGenerator';
import { validateMove } from '../../engine/moveValidator';
import { canHoldBarrier, cutsOffAKing, liftExpiredBarriers, placeBarriers } from '../../engine/barriers';
import { prngPickIndex } from '../../engine/prng';
import { hasRelic, markRelicUsed, MATCH_RELICS, relicReady } from '../../engine/relics';
import { affectsColor } from '../../modifiers/owner';
import { modifierRegistry } from '../../modifiers/registry';
import { MODIFIER_IDS } from '../../modifiers/ids';
import { safeHops, setHopSchedule } from '../../modifiers/definitions/hatoful-gambit';
import {
  FIRST_ANNOUNCE_ROUND,
  MARGARET_HOP_PLIES,
  PHASE_2,
  PHASE_3,
  PRETEND_RULES,
  PRODIGY_PHASES,
  RULE_END_LINE,
  type PretendRuleId,
  type ProdigyPhase,
} from './prodigyData';
import { houseRuleBusy, registerEffectSlot } from '../house/framework';
import { creditExtraCapture } from '../../modifiers/definitions/moneyball';

/**
 * The boss framework and Tower 1's boss, Wren the Prodigy (docs/story/README.md
 * section 8, tower-1.md section 8). A boss runs like a hidden card: its hooks
 * live here, its state lives on the match, and every choice uses the match's
 * seeded generator, so a replay rebuilds the fight from the seed and moves.
 *
 * Framework rules, all enforced below:
 * - Telegraphed: a rule is announced at the end of a round and starts one full
 *   round later (two with the Crayon of Truth), its squares or piece marked.
 * - One at a time: nothing is announced while a rule is announced or active.
 * - The King is sacred: no rule picks, moves, holds or burns a King.
 * - Phases only move forward, at the start of a round, and nothing else
 *   happens on that round.
 *
 * Viktor is White and Wren is Black (tower-1.md section 8, Setup).
 */

export const PRODIGY_ID = 'BOSS-prodigy';
/** Marks a fight where Viktor ignored Margaret: her first hop comes a round early. */
export const PRODIGY_MARGARET_EARLY_ID = 'BOSS-prodigy-margaret-early';

const VIKTOR: Color = 'white';
const WREN: Color = 'black';

/** An announced rule, with every choice made when it was announced. */
export interface PretendPlan {
  rule: PretendRuleId;
  /** The round it starts at. */
  startRound: number;
  /** Marked squares: Lava, the flock, or Margaret's hop square. */
  squares: Square[];
  /** The marked piece: the flying Pigeon or the frozen piece. */
  pieceId?: string;
}

export interface ActivePretend extends PretendPlan {
  /** The rule ends at the start of the turn with this turnNumber. */
  endsAt: number;
}

export type PhaseReason = 'start' | 'material' | 'margaret' | 'round';

export interface ProdigyState {
  phase: ProdigyPhase;
  phaseReason: PhaseReason;
  margaretId: string | null;
  /** Margaret's capture already moved the fight on one phase. */
  margaretCounted?: boolean;
  last: PretendRuleId | null;
  /** The next rule is announced at the end of this round. */
  nextAnnounce: number;
  plan: PretendPlan | null;
  active: ActivePretend | null;
  /** The last turnNumber the boss acted on, so a second onTurnStart is a no-op. */
  tick: number;
}

const DANCE_NAME = 'Pawns Can Dance';
const VALUES: Partial<Record<PieceType, number>> = { pawn: 1, queen: 9, rook: 5, king: 0, egg: 0 };
/** Wren's starting material: 8 pawns, 2 Pigeons, 2 bishops, 2 rooks, a queen. */
const WREN_START = 39;

export function roundOf(state: Pick<GameState, 'turnNumber'>): number {
  return Math.ceil(state.turnNumber / 2);
}

export function getProdigyState(state: GameState): ProdigyState | null {
  return (state.modifierState[PRODIGY_ID] as ProdigyState | undefined) ?? null;
}

function save(state: GameState, s: ProdigyState): void {
  state.modifierState = { ...state.modifierState, [PRODIGY_ID]: s };
}

/** Points Wren has lost (standard values; Pigeons count 3). */
export function wrenMaterialLost(state: GameState): number {
  let total = 0;
  for (const piece of state.pieces.values()) {
    if (piece.color === WREN) total += VALUES[piece.type] ?? 3;
  }
  return Math.max(0, WREN_START - total);
}

function findPiece(state: GameState, id: string | null | undefined): Piece | undefined {
  if (!id) return undefined;
  for (const piece of state.pieces.values()) if (piece.id === id) return piece;
  return undefined;
}

function targetPhase(state: GameState, s: ProdigyState): { phase: ProdigyPhase; reason: PhaseReason } {
  const lost = wrenMaterialLost(state);
  const round = roundOf(state);
  let base: { phase: ProdigyPhase; reason: PhaseReason } = { phase: 1, reason: 'start' };
  if (lost >= PHASE_3.lost) base = { phase: 3, reason: 'material' };
  else if (round >= PHASE_3.round) base = { phase: 3, reason: 'round' };
  else if (lost >= PHASE_2.lost) base = { phase: 2, reason: 'material' };
  else if (round >= PHASE_2.round) base = { phase: 2, reason: 'round' };
  // Capturing Margaret moves the fight on one phase, once (owner decision after #347).
  if (margaretTaken(state, s)) {
    const next = Math.min(3, Math.max(s.phase, base.phase) + 1) as ProdigyPhase;
    if (next > s.phase) return { phase: next, reason: 'margaret' };
  }
  return base;
}

/** Margaret was captured and her capture has not moved the phase on yet. */
function margaretTaken(state: GameState, s: ProdigyState): boolean {
  return !s.margaretCounted && s.margaretId !== null && !findPiece(state, s.margaretId);
}

// ── Choosing a rule ─────────────────────────────────────────────────────────

const MIDDLE_SQUARES: Square[] = (() => {
  const out: Square[] = [];
  for (const f of 'abcdefgh') for (let r = 3; r <= 6; r++) out.push(`${f}${r}` as Square);
  return out;
})();

const BLOCKS: Square[][] = (() => {
  const out: Square[][] = [];
  const files = 'abcdefgh';
  for (let f = 0; f < 7; f++) {
    for (let r = 3; r <= 5; r++) {
      const a = files[f];
      const b = files[f + 1];
      out.push([`${a}${r}`, `${b}${r}`, `${a}${r + 1}`, `${b}${r + 1}`] as Square[]);
    }
  }
  return out;
})();

/** An empty, real middle square that Lava or a flock may use. */
function isOpenSquare(state: GameState, sq: Square): boolean {
  return canHoldBarrier(state, sq) && !state.tiles.get(sq)?.barrier;
}

function isOpenBlock(state: GameState, block: Square[]): boolean {
  return block.every(sq => isOpenSquare(state, sq)) && !cutsOffAKing(state, block);
}

function pick<T>(state: GameState, items: readonly T[]): T {
  const [idx, prng] = prngPickIndex(state.prngState, items.length);
  state.prngState = prng;
  return items[idx];
}

function pickMany(state: GameState, items: readonly Square[], count: number, avoid: readonly Square[] = []): Square[] {
  const pool = items.filter(sq => !avoid.includes(sq));
  const out: Square[] = [];
  while (out.length < count && pool.length) {
    const [idx, prng] = prngPickIndex(state.prngState, pool.length);
    state.prngState = prng;
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

/** Viktor's pieces Freeze Tag may pick: not the King, not a pawn, with a legal move now. */
function freezeTargets(state: GameState): Piece[] {
  return [...state.pieces.values()].filter(p => p.color === VIKTOR && p.type !== 'king' && p.type !== 'pawn'
    && getLegalMovesForPiece(state, p).some(to => validateMove(state, buildMove(state, p.square, to)).valid));
}

/** Fills in a rule's choices, or returns null if the rule cannot be played now. Draws from `state`'s generator. */
function planRule(state: GameState, s: ProdigyState, rule: PretendRuleId, startRound: number): PretendPlan | null {
  const plan: PretendPlan = { rule, startRound, squares: [] };
  switch (rule) {
    case 'lava': {
      const open = MIDDLE_SQUARES.filter(sq => isOpenSquare(state, sq));
      if (open.length < 3) return null;
      plan.squares = pickMany(state, open, 3);
      return plan;
    }
    case 'birds': {
      const open = BLOCKS.filter(block => isOpenBlock(state, block));
      if (!open.length) return null;
      plan.squares = [...pick(state, open)];
      return plan;
    }
    case 'tea':
    case 'dance':
      return plan;
    case 'horse': {
      const pigeons = [...state.pieces.values()].filter(p => p.color === WREN && p.type === 'pigeon');
      if (!pigeons.length) return null;
      const pigeon = pick(state, pigeons);
      plan.pieceId = pigeon.id;
      plan.squares = [pigeon.square];
      return plan;
    }
    case 'freeze': {
      const targets = freezeTargets(state);
      if (!targets.length) return null;
      const target = pick(state, targets);
      plan.pieceId = target.id;
      plan.squares = [target.square];
      return plan;
    }
    case 'margaret': {
      const margaret = findPiece(state, s.margaretId);
      if (!margaret) return null;
      const hops = safeHops(state, margaret, VIKTOR);
      if (!hops.length) return null;
      plan.pieceId = margaret.id;
      plan.squares = [pick(state, hops)];
      return plan;
    }
  }
}

function announce(next: GameState, s: ProdigyState, round: number): PretendPlan | null {
  const lead = hasRelic(next, VIKTOR, MATCH_RELICS.crayonOfTruth) ? 2 : 1;
  const deck = PRODIGY_PHASES[s.phase].deck.filter(rule => rule !== s.last);
  while (deck.length) {
    const rule = deck.splice(prngIndex(next, deck.length), 1)[0];
    const plan = planRule(next, s, rule, round + lead);
    if (plan) return plan;
  }
  return null;
}

function prngIndex(state: GameState, length: number): number {
  const [idx, prng] = prngPickIndex(state.prngState, length);
  state.prngState = prng;
  return idx;
}

// ── Starting and ending a rule ──────────────────────────────────────────────

function durationPlies(rule: PretendRuleId): number {
  if (rule === 'horse' || rule === 'freeze') return 2;
  if (rule === 'margaret') return 0;
  return 4;
}

function setTileLava(next: GameState, sq: Square, on: boolean): void {
  const tile = next.tiles.get(sq) ?? { square: sq, effects: [] };
  const effects = tile.effects.filter(e => e.type !== 'lava');
  if (on) effects.push({ type: 'lava', turnsRemaining: -1 });
  const updated = { ...tile, effects };
  const { square: _s, effects: _e, ...flags } = updated;
  if (!effects.length && !Object.values(flags).some(Boolean)) next.tiles.delete(sq);
  else next.tiles.set(sq, updated);
}

function updatePiece(next: GameState, id: string, change: (p: Piece) => Piece): void {
  const piece = findPiece(next, id);
  if (piece) next.pieces.set(piece.square, change(piece));
}

/** Starts a planned rule on `next`. Returns the active rule, or null if it was skipped or is instant, with a message. */
function startRule(next: GameState, plan: PretendPlan): { active: ActivePretend | null; message: string; squares: Square[]; victim?: { piece: Piece; by: Color } } {
  const active: ActivePretend = { ...plan, endsAt: next.turnNumber + durationPlies(plan.rule) };
  switch (plan.rule) {
    case 'lava': {
      // A marked square a piece moved onto is swapped for another open middle square.
      const keep = plan.squares.filter(sq => isOpenSquare(next, sq));
      const extra = pickMany(next, MIDDLE_SQUARES.filter(sq => isOpenSquare(next, sq)), plan.squares.length - keep.length, keep);
      active.squares = [...keep, ...extra];
      for (const sq of active.squares) setTileLava(next, sq, true);
      return { active, message: `Lava on ${active.squares.join(', ')} for 2 rounds.`, squares: active.squares };
    }
    case 'birds': {
      let block: Square[] | undefined = plan.squares;
      if (!isOpenBlock(next, block)) {
        const open = BLOCKS.filter(b => isOpenBlock(next, b));
        block = open.length ? [...pick(next, open)] : undefined;
      }
      if (!block) return { active: null, message: `The birds find no room and fly off.`, squares: [] };
      active.squares = block;
      placeBarriers(next, block, { kind: 'flock', until: active.endsAt });
      return { active, message: `A flock lands on ${block[0]} to ${block[3]} for 2 rounds.`, squares: block };
    }
    case 'tea':
      return { active, message: `Neither Queen can capture for 2 rounds.`, squares: [] };
    case 'dance':
      next.activeModifiers = [...next.activeModifiers, { id: MODIFIER_IDS.crabRave, name: DANCE_NAME, activeFor: 'both', sourceColor: WREN }];
      return { active, message: `Wren's pawns may step sideways for 2 rounds.`, squares: [] };
    case 'horse': {
      const pigeon = findPiece(next, plan.pieceId);
      if (!pigeon) return { active: null, message: `The Pigeon is gone. Nothing happens.`, squares: [] };
      updatePiece(next, pigeon.id, p => ({ ...p, isFlying: true }));
      active.squares = [pigeon.square];
      return { active, message: `The Pigeon on ${pigeon.square} may move like a rook on Wren's next move.`, squares: [pigeon.square] };
    }
    case 'freeze': {
      const target = findPiece(next, plan.pieceId);
      if (!target || target.color !== VIKTOR) return { active: null, message: `Nobody is It. Nothing happens.`, squares: [] };
      if (relicReady(next, VIKTOR, MATCH_RELICS.bottleOfGlue)) {
        markRelicUsed(next, VIKTOR, MATCH_RELICS.bottleOfGlue);
        return { active: null, message: `Bottle of Glue: the ${target.type} on ${target.square} does not freeze. It can still move.`, squares: [target.square] };
      }
      updatePiece(next, target.id, p => ({ ...p, cooldowns: { ...p.cooldowns, [PRODIGY_ID]: 1 } }));
      active.squares = [target.square];
      return { active, message: `The ${target.type} on ${target.square} is It. It cannot move this turn.`, squares: [target.square] };
    }
    case 'margaret': {
      const margaret = findPiece(next, plan.pieceId);
      const to = plan.squares[0];
      if (!margaret || !to || !safeHops(next, margaret, VIKTOR).includes(to)) {
        return { active: null, message: `Margaret looks at ${to}. She stays put.`, squares: margaret ? [margaret.square] : [] };
      }
      const victim = next.pieces.get(to);
      next.pieces.delete(margaret.square);
      next.pieces.set(to, { ...margaret, square: to });
      return {
        active: null,
        message: victim ? `Margaret hops ${margaret.square}-${to} and takes the ${victim.type}.` : `Margaret hops ${margaret.square}-${to}.`,
        squares: [margaret.square, to],
        ...(victim ? { victim: { piece: victim, by: margaret.color } } : {}),
      };
    }
  }
}

function endRule(state: GameState, active: ActivePretend): GameState {
  let next = state;
  switch (active.rule) {
    case 'lava':
      for (const sq of active.squares) setTileLava(next, sq, false);
      break;
    case 'birds':
      next = liftExpiredBarriers(next, 'flock').state;
      break;
    case 'dance': {
      const at = next.activeModifiers.findIndex(m => m.id === MODIFIER_IDS.crabRave && m.name === DANCE_NAME);
      if (at >= 0) next.activeModifiers = next.activeModifiers.filter((_, i) => i !== at);
      break;
    }
    case 'horse':
      if (active.pieceId) updatePiece(next, active.pieceId, ({ isFlying: _f, ...p }) => p);
      break;
    case 'freeze':
      if (active.pieceId) {
        updatePiece(next, active.pieceId, p => {
          const { [PRODIGY_ID]: _c, ...cooldowns } = p.cooldowns;
          return { ...p, cooldowns };
        });
      }
      break;
    default:
      break;
  }
  return next;
}

// ── The boss definition ─────────────────────────────────────────────────────

function event(state: GameState, title: string, message: string, squares: Square[] = []): GameState {
  return appendGameEvent(state, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: PRODIGY_ID,
    title,
    message,
    ...(squares.length ? { squares } : {}),
  });
}

function hopSchedule(state: GameState, s: ProdigyState): void {
  const early = affectsColor(state, PRODIGY_MARGARET_EARLY_ID, WREN);
  setHopSchedule(state, { every: MARGARET_HOP_PLIES[s.phase], shift: early ? 2 : 0, ...(s.margaretId ? { margaret: s.margaretId } : {}) });
}

function turnStart(input: GameState): GameState {
  if (!getProdigyState(input) || input.status !== 'active') return input;
  // A flock that shielded a King stays a turn longer (engine/barriers.ts): try every turn until it lifts.
  const state = liftExpiredBarriers(input, 'flock').state;
  const prev = getProdigyState(state)!;
  if (state.turn !== VIKTOR || prev.tick === state.turnNumber) return state;
  let next = cloneState(state);
  const s: ProdigyState = { ...prev, tick: state.turnNumber };
  const round = roundOf(state);

  const target = targetPhase(next, s);
  const phaseChange = target.phase > s.phase;
  if (margaretTaken(next, s)) s.margaretCounted = true;
  // Nothing else happens on a phase-change round: a rule due to end ends next round.
  if (phaseChange && s.active && state.turnNumber >= s.active.endsAt) {
    s.active = { ...s.active, endsAt: state.turnNumber + 2 };
    if (s.active.rule === 'birds') {
      for (const sq of s.active.squares) {
        const tile = next.tiles.get(sq);
        if (tile?.barrier) next.tiles.set(sq, { ...tile, barrier: { ...tile.barrier, until: s.active.endsAt } });
      }
    }
  }
  if (s.active && state.turnNumber >= s.active.endsAt) {
    next = endRule(next, s.active);
    next = event(next, PRETEND_RULES[s.active.rule].name, `${RULE_END_LINE} The Pretend Rule is over.`, s.active.squares);
    s.active = null;
  }

  if (phaseChange) {
    s.phase = target.phase;
    s.phaseReason = target.reason;
    // Nothing else happens on a phase-change round.
    if (s.plan) s.plan = { ...s.plan, startRound: Math.max(s.plan.startRound, round + 1) };
    s.nextAnnounce = Math.max(round, Math.min(s.nextAnnounce, round - 1 + PRODIGY_PHASES[s.phase].every));
    hopSchedule(next, s);
    save(next, s);
    return event(next, `Phase ${s.phase}`, `"${PRODIGY_PHASES[s.phase].name}". Pretend Rules now come every ${PRODIGY_PHASES[s.phase].every} rounds.`);
  }

  if (s.plan && s.plan.startRound <= round) {
    const rule = s.plan.rule;
    const before = next;
    const tried = cloneState(next);
    let started = startRule(tried, s.plan);
    save(tried, { ...s, active: started.active, plan: null });
    next = tried;
    // A rule never checks or mates Viktor on its own: if it would, nothing happens.
    const wasInCheck = isInCheck(before, VIKTOR);
    if (isInCheck(next, VIKTOR) && (!wasInCheck || !hasAnyValidMove(next))) {
      next = before;
      started = { active: null, message: `Wren changes the rule. Nothing happens.`, squares: [] };
    }
    s.active = started.active;
    s.plan = null;
    next = event(next, PRETEND_RULES[rule].name, started.message, started.squares);
    // Moneyball counts a piece Margaret's hop takes as lost (rules version 3), after the hop's event.
    if (started.victim) next = creditExtraCapture(next, started.victim.piece, started.victim.by);
  } else if (!s.plan && !s.active && round - 1 >= s.nextAnnounce && !houseRuleBusy(next)) {
    const plan = announce(next, s, round);
    if (plan) {
      s.plan = plan;
      s.last = plan.rule;
      s.nextAnnounce = round - 1 + PRODIGY_PHASES[s.phase].every;
      const rule = PRETEND_RULES[plan.rule];
      const rounds = plan.startRound - round;
      next = event(next, rule.name, `Wren: "${rule.wren}" ${rule.effect} Starts in ${rounds} round${rounds === 1 ? '' : 's'}. Lasts ${rule.lasts}.`, plan.squares);
    }
  }
  save(next, s);
  return next;
}

/** Lava's squares while it is active. */
function activeLava(state: GameState): Square[] {
  const active = getProdigyState(state)?.active;
  return active?.rule === 'lava' ? active.squares : [];
}

export const prodigyDef: ModifierDefinition = {
  id: PRODIGY_ID,
  name: 'Make-Believe',
  category: 'A',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  onActivate(state) {
    const next = cloneState(state);
    const margaret = next.pieces.get('g8');
    const s: ProdigyState = {
      phase: 1,
      phaseReason: 'start',
      margaretId: margaret?.type === 'pigeon' && margaret.color === WREN ? margaret.id : null,
      last: null,
      nextAnnounce: FIRST_ANNOUNCE_ROUND,
      plan: null,
      active: null,
      tick: 0,
    };
    hopSchedule(next, s);
    save(next, s);
    return next;
  },

  onTurnStart: turnStart,

  onPreMoveValidate(state, move) {
    const active = getProdigyState(state)?.active;
    if (!active) return { blocked: false };
    const piece = state.pieces.get(move.from);
    if (!piece) return { blocked: false };
    if (active.rule === 'freeze' && (piece.cooldowns[PRODIGY_ID] ?? 0) > 0) {
      return { blocked: true, reason: 'Freeze Tag: that piece is It. It cannot move this turn.' };
    }
    if (active.rule === 'tea' && (piece.type === 'queen' || piece.isAmazon) && !move.ability) {
      const target = state.pieces.get(move.to);
      if (target && target.color !== piece.color) return { blocked: true, reason: 'The queens are having tea. No capturing at tea.' };
    }
    if (active.rule === 'lava' && piece.type !== 'king' && active.squares.includes(move.to)) {
      // Lava takes the piece. It may not leave its own King in check.
      const after = applyMoveInternal(cloneState(state), move);
      after.pieces.delete(move.to);
      if (isInCheck(after, piece.color)) return { blocked: true, reason: 'Lava would take that piece and leave your King in check.' };
    }
    return { blocked: false };
  },

  onPostMove(state) {
    const lava = activeLava(state);
    const burned = lava.filter(sq => {
      const piece = state.pieces.get(sq);
      return piece && piece.type !== 'king';
    });
    if (!burned.length) return state;
    const next = cloneState(state);
    const names = burned.map(sq => `${next.pieces.get(sq)!.color} ${next.pieces.get(sq)!.type} on ${sq}`);
    for (const sq of burned) next.pieces.delete(sq);
    return event(next, PRETEND_RULES.lava.name, `Lava takes the ${names.join(' and the ')}.`, burned);
  },
};

const margaretEarlyDef: ModifierDefinition = {
  id: PRODIGY_MARGARET_EARLY_ID,
  name: 'Margaret Remembers',
  category: 'A',
  pointCost: 0,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',
};

modifierRegistry.registerHidden(prodigyDef);
// The shared one-at-a-time slot (story-run-shop.md section 2.2): a House Rule waits while a Pretend Rule is announced or running.
registerEffectSlot(PRODIGY_ID, state => { const s = getProdigyState(state); return !!(s?.plan || s?.active); });
modifierRegistry.registerHidden(margaretEarlyDef);

/**
 * Wren's fixed cards, in activation order: Hatoful Gambit (the g8 Pigeon is
 * Margaret), then Make-Believe. Black's side of a boss match record.
 */
export function prodigyCards(options: { margaretIgnored?: boolean } = {}): DraftModifierPick[] {
  return [
    { id: MODIFIER_IDS.hatofulGambit, sourceColor: WREN },
    ...(options.margaretIgnored ? [{ id: PRODIGY_MARGARET_EARLY_ID, sourceColor: WREN }] : []),
    { id: PRODIGY_ID, sourceColor: WREN },
  ];
}

/** Viktor's draft against Wren: Lava and the birds use these cards' squares (tower-1.md section 8, Setup). */
export const PRODIGY_DRAFT_BLOCKS = {
  ids: [MODIFIER_IDS.floorIsLava, MODIFIER_IDS.theBirds],
  reason: "Wren's birds are using these squares.",
} as const;

/** What the boss screen shows. */
export interface ProdigyView {
  round: number;
  phase: ProdigyPhase;
  phaseName: string;
  phaseReason: PhaseReason;
  margaretSquare: Square | null;
  plan: (PretendPlan & { roundsLeft: number }) | null;
  active: ActivePretend | null;
}

export function getProdigyView(state: GameState): ProdigyView | null {
  const s = getProdigyState(state);
  if (!s) return null;
  const round = roundOf(state);
  return {
    round,
    phase: s.phase,
    phaseName: PRODIGY_PHASES[s.phase].name,
    phaseReason: s.phaseReason,
    margaretSquare: findPiece(state, s.margaretId)?.square ?? null,
    plan: s.plan ? { ...s.plan, roundsLeft: Math.max(0, s.plan.startRound - round) } : null,
    active: s.active,
  };
}
