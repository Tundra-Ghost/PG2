import type { Color, GameState, Move, Piece, Square } from '../../engine/types';
import type { ModifierDefinition, PreMoveResult } from '../../modifiers/types';
import { appendGameEvent, cloneState, hasAnyValidMove } from '../../engine/gameLoop';
import { isInCheck } from '../../engine/moveGenerator';
import { getModifierOwner } from '../../modifiers/owner';
import { modifierRegistry } from '../../modifiers/registry';
import { moveRuleHooks, registerMoveRule, type MoveRule } from '../../modifiers/move-rules';
import { HOUSE_RULE_INFO, HOUSE_RULE_LABEL, isHouseRuleId, type HouseRuleDef, type HouseRuleId } from '../houseRules';

/**
 * The House Rule framework (docs/design/story-run-shop.md section 2.2). A
 * House Rule is a hidden modifier on the enemy's side, like a boss. Its rules
 * live in this folder; its state lives on the match; every random choice uses
 * the match's seeded generator, so a replay rebuilds it from the seed.
 *
 * Rules every House Rule follows, enforced here:
 * - Telegraphed: a timed effect is announced at a turn start and happens no
 *   earlier than the same side's next turn start, a full round later.
 * - One at a time: a timed House Rule shares the boss's slot. Nothing new is
 *   announced while a boss or another House Rule has an effect announced or running.
 * - The King is sacred: an effect that would move, mark or hold a King, put a
 *   King in check, or leave the side to move without a move does not happen
 *   (section 2.2 rule 4). A plan never marks a King.
 */

/** Plies in a full round: an effect announced at turn N happens at turn N + 2 or later. */
export const FULL_ROUND = 2;

/** An announced effect that keeps having to wait gives up after this many plies (3 rounds). */
export const MAX_WAIT_PLIES = 6;

// ── The shared one-at-a-time slot ──────────────────────────────────────────

const slots = new Map<string, (state: GameState) => boolean>();

/**
 * A boss or House Rule that holds the shared slot while `busy` is true (an
 * effect announced or running). Bosses register theirs next to their rules.
 */
export function registerEffectSlot(id: string, busy: (state: GameState) => boolean): void {
  slots.set(id, busy);
}

/** True when anything in the match other than `self` holds the slot. */
export function effectSlotBusy(state: GameState, self?: string): boolean {
  for (const inst of state.activeModifiers) {
    if (inst.id === self) continue;
    if (slots.get(inst.id)?.(state)) return true;
  }
  return false;
}

/** True when a House Rule in the match holds the slot. Bosses check this before announcing. */
export function houseRuleBusy(state: GameState): boolean {
  return state.activeModifiers.some(inst => isHouseRuleId(inst.id) && slots.get(inst.id)?.(state));
}

// ── State ──────────────────────────────────────────────────────────────────

/** An announced effect, with every choice made when it was announced. */
export interface HousePlan {
  announcedAt: number;
  /** It happens at the start of the turn with this turnNumber. */
  startsAt: number;
  squares: Square[];
  pieceIds: string[];
  /** Rule-specific choices. */
  data?: Record<string, unknown>;
}

export interface HouseActive extends HousePlan {
  /** It ends at the start of the turn with this turnNumber. */
  endsAt: number;
}

export interface HouseState {
  /** Effects that happened. */
  uses: number;
  plan: HousePlan | null;
  active: HouseActive | null;
  /** The last turnNumber acted on, so a second onTurnStart is a no-op. */
  tick: number;
  /** Rule-specific state (marks, counters). */
  data: Record<string, unknown>;
}

export function getHouseState(state: GameState, id: string): HouseState | null {
  return (state.modifierState[id] as HouseState | undefined) ?? null;
}

export function saveHouseState(state: GameState, id: string, s: HouseState): void {
  state.modifierState = { ...state.modifierState, [id]: s };
}

/** The side that has this House Rule (the enemy). */
export function houseSide(state: GameState, id: string): Color {
  return getModifierOwner(state, id) ?? 'black';
}

/** Viktor's side: the side without the House Rule. */
export function foeOf(color: Color): Color {
  return color === 'white' ? 'black' : 'white';
}

export function findPieceById(state: GameState, id: string | undefined): Piece | undefined {
  if (!id) return undefined;
  for (const piece of state.pieces.values()) if (piece.id === id) return piece;
  return undefined;
}

function copyHouse(s: HouseState): HouseState {
  return JSON.parse(JSON.stringify(s)) as HouseState;
}

/** Both Kings' squares, as one string, to see whether an effect moved one. */
function kingSquares(state: GameState): string {
  return [...state.pieces.values()].filter(p => p.type === 'king').map(p => `${p.color}${p.square}`).sort().join(',');
}

/** True when a plan or effect marks a King or a King's square. */
function marksAKing(state: GameState, marks: Pick<HousePlan, 'squares' | 'pieceIds'>): boolean {
  return [...state.pieces.values()].some(p => p.type === 'king' && (marks.squares.includes(p.square) || marks.pieceIds.includes(p.id)));
}

/** Adds a feed line for a House Rule. */
export function houseEvent(state: GameState, id: string, message: string, squares: Square[] = []): GameState {
  return appendGameEvent(state, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: id,
    title: HOUSE_RULE_INFO[id as HouseRuleId]?.name ?? id,
    message,
    ...(squares.length ? { squares } : {}),
    color: houseSide(state, id),
  });
}

// ── A timed House Rule ─────────────────────────────────────────────────────

/** What a timed House Rule does; `timedHouseRule` adds the telegraph, the slot and the King's safety. */
export interface TimedHouseSpec {
  /** A `house:` id (tests may use one that is not in the catalog). */
  id: string;
  /** Whose turn start it acts on: its own side's, or Viktor's (to act on Viktor's next move). */
  on: 'enemy' | 'viktor';
  /** Effects per match. */
  maxUses: number;
  /** Turns (plies) an effect lasts once it starts. 0: it happens at once. */
  lasts: number;
  /** Rounds after an effect is over (or fizzles) before the next one may be announced. */
  cooldown?: number;
  /** A fizzle (its target gone) does not spend the use: it may be announced again later. */
  fizzleKeepsUse?: boolean;
  /** False while the effect cannot end yet (a barrier that must stay a turn): it ends a turn later. */
  canEnd?: (state: GameState, active: HouseActive) => boolean;
  /** Runs first at every turn start (lifting barriers that waited a turn). */
  eachTurn?: (state: GameState, enemy: Color) => GameState;
  /**
   * A limit on the moves of the side to move while the effect runs (a frozen
   * piece). It follows the move-rule rulings (modifiers/move-rules.ts): never in
   * check, and never when it would take away the last move. The id must be in RULE_ORDER.
   */
  moveRule?: (state: GameState, active: HouseActive, enemy: Color, color: Color) => MoveRule | null;
  /** Optional gate before planning (a boss phase, a round count). Never draws randomness. */
  ready?: (state: GameState, s: HouseState, enemy: Color) => boolean;
  /** Picks the effect's targets now, or null to wait. May draw from the match generator. */
  plan: (state: GameState, s: HouseState, enemy: Color) => Omit<HousePlan, 'announcedAt' | 'startsAt'> | null;
  /** Feed line when announced. */
  announceLine: (state: GameState, plan: HousePlan, enemy: Color) => string;
  /**
   * Makes the effect happen on `next` (already a copy). Returns the feed line,
   * a `fizzle` line if it can no longer happen (targets gone), or `wait` to try
   * again a full round later without spending it (it may not happen this turn).
   */
  start: (next: GameState, plan: HousePlan, enemy: Color) => { line: string; squares?: Square[]; pieceIds?: string[]; fizzle?: boolean; wait?: boolean };
  /** Undoes a lasting effect when it ends. */
  end?: (next: GameState, active: HouseActive, enemy: Color) => void;
  /** Feed line when a lasting effect ends. */
  endLine?: string;
  /** Moves the running effect blocks. */
  validate?: (state: GameState, move: Move, active: HouseActive, enemy: Color) => PreMoveResult;
  /** Extra hooks for the definition. */
  extra?: Partial<ModifierDefinition>;
}

/** Plans are only made while nothing else holds the slot; a plan already made keeps it. */
function busy(state: GameState, id: string): boolean {
  const s = getHouseState(state, id);
  return !!(s?.plan || s?.active);
}

/** Builds the modifier for a timed House Rule and registers its slot. */
export function timedHouseRule(spec: TimedHouseSpec): ModifierDefinition {
  const { id } = spec;
  registerEffectSlot(id, state => busy(state, id));
  usesPerMatch.set(id, spec.maxUses);

  if (spec.moveRule) {
    const rule = spec.moveRule;
    registerMoveRule(id, (state, color) => {
      const active = getHouseState(state, id)?.active;
      return active ? rule(state, active, houseSide(state, id), color) : null;
    });
  }
  const ruleHooks = spec.moveRule ? moveRuleHooks(id) : null;
  const cooled = (s: HouseState, turn: number) => turn >= ((s.data.readyAt as number | undefined) ?? 0);
  const cool = (s: HouseState, turn: number) => {
    if (spec.cooldown) s.data = { ...s.data, readyAt: turn + spec.cooldown * FULL_ROUND };
  };

  function turnStart(input: GameState): GameState {
    const first = getHouseState(input, id);
    if (!first || input.status !== 'active' || first.tick === input.turnNumber) return input;
    const enemy = houseSide(input, id);
    const state = spec.eachTurn ? spec.eachTurn(input, enemy) : input;
    const prev = getHouseState(state, id)!;
    let next = cloneState(state);
    // A deep copy: the rule's state (plans, marks) is never shared with the state it came from.
    const s: HouseState = { ...copyHouse(prev), tick: state.turnNumber };
    // A lasting effect ends at the start of a turn.
    if (s.active && state.turnNumber >= s.active.endsAt && spec.canEnd && !spec.canEnd(next, s.active)) {
      s.active = { ...s.active, endsAt: state.turnNumber + 1 };
    }
    if (s.active && state.turnNumber >= s.active.endsAt) {
      spec.end?.(next, s.active, enemy);
      const squares = s.active.squares;
      s.active = null;
      cool(s, state.turnNumber);
      saveHouseState(next, id, s);
      if (spec.endLine) next = houseEvent(next, id, spec.endLine, squares);
    }
    const actsNow = (spec.on === 'enemy' ? enemy : foeOf(enemy)) === state.turn;
    if (!actsNow) {
      saveHouseState(next, id, s);
      return next;
    }
    if (s.plan && state.turnNumber >= s.plan.startsAt) {
      const plan = s.plan;
      s.plan = null;
      const before = next;
      const tried = cloneState(next);
      const kings = kingSquares(tried);
      const started = spec.start(tried, plan, enemy);
      // Waiting is limited, so a rule never holds the shared slot for the rest of the match.
      if (started.wait && state.turnNumber - plan.announcedAt >= MAX_WAIT_PLIES) {
        if (!spec.fizzleKeepsUse) s.uses += 1;
        cool(s, state.turnNumber);
        saveHouseState(before, id, s);
        return houseEvent(before, id, 'The moment has passed. Nothing happens.', plan.squares);
      }
      if (started.wait) {
        s.plan = { ...plan, startsAt: state.turnNumber + FULL_ROUND };
        saveHouseState(before, id, s);
        return started.line ? houseEvent(before, id, started.line, plan.squares) : before;
      }
      const active: HouseActive | null = spec.lasts > 0
        ? { ...plan, ...(started.squares ? { squares: started.squares } : {}), ...(started.pieceIds ? { pieceIds: started.pieceIds } : {}), endsAt: state.turnNumber + spec.lasts }
        : null;
      // Checked with the effect in place, so a block it makes counts.
      saveHouseState(tried, id, { ...s, uses: s.uses + 1, active });
      // The King is sacred: an effect never moves, marks or holds a King, never
      // puts a King in check, and never leaves the side to move without a move.
      const kingsHeld = !started.fizzle && (kingSquares(tried) !== kings || marksAKing(tried, active ?? plan));
      const checks = !started.fizzle && !kingsHeld && (['white', 'black'] as Color[]).some(c => isInCheck(tried, c) && !isInCheck(before, c));
      // Both sides: an effect made on one side's turn must not take the other side's last move either.
      const stuck = !started.fizzle && !kingsHeld && !checks && (!hasAnyValidMove(tried) || !hasAnyValidMove({ ...tried, turn: foeOf(tried.turn) }));
      if (started.fizzle || kingsHeld || checks || stuck) {
        // A spent announcement counts as the rule's use, unless its target was simply gone and the rule says so.
        if (!(started.fizzle && spec.fizzleKeepsUse)) s.uses += 1;
        cool(s, state.turnNumber);
        saveHouseState(before, id, s);
        const line = started.fizzle ? started.line : checks ? 'It cannot happen without a check. Nothing happens.' : stuck ? 'It would leave a side with no move. Nothing happens.' : 'It never touches a King. Nothing happens.';
        return houseEvent(before, id, line, plan.squares);
      }
      next = tried;
      s.uses += 1;
      s.active = active;
      if (!active) cool(s, state.turnNumber);
      saveHouseState(next, id, s);
      return houseEvent(next, id, started.line, started.squares ?? plan.squares);
    }
    if (!s.plan && !s.active && s.uses < spec.maxUses && cooled(s, state.turnNumber) && !effectSlotBusy(next, id) && (spec.ready?.(next, s, enemy) ?? true)) {
      const picked = spec.plan(next, s, enemy);
      if (picked && !marksAKing(next, picked)) {
        const plan: HousePlan = { ...picked, announcedAt: state.turnNumber, startsAt: state.turnNumber + FULL_ROUND };
        s.plan = plan;
        saveHouseState(next, id, s);
        return houseEvent(next, id, spec.announceLine(next, plan, enemy), plan.squares);
      }
    }
    saveHouseState(next, id, s);
    return next;
  }

  return {
    id,
    name: HOUSE_RULE_INFO[id as HouseRuleId]?.name ?? id,
    category: 'A',
    pointCost: 0,
    curseRating: 0,
    activeFor: 'both',
    draftScope: 'owned',
    onActivate(state) {
      const next = cloneState(state);
      saveHouseState(next, id, { uses: 0, plan: null, active: null, tick: 0, data: {} });
      return next;
    },
    onTurnStart: turnStart,
    onPreMoveValidate(state, move) {
      const active = getHouseState(state, id)?.active;
      if (!active) return { blocked: false };
      const own = spec.validate?.(state, move, active, houseSide(state, id));
      if (own?.blocked) return own;
      return ruleHooks?.onPreMoveValidate?.(state, move) ?? { blocked: false };
    },
    ...(ruleHooks?.blocksPass ? { blocksPass: ruleHooks.blocksPass } : {}),
    ...spec.extra,
  };
}

/** Registers a House Rule's modifier. Hidden: it is never in a draft, a pool or a list a player picks from. */
export function registerHouseRule(def: ModifierDefinition): void {
  modifierRegistry.registerHidden(def);
}

// ── Match Napkins ────────────────────────────────────────────────────────────

const napkinBlockers: ((state: GameState, color: Color) => string | null)[] = [];

/** A House Rule that can stop match Napkins (No Tricks). */
export function registerMatchNapkinBlocker(blocker: (state: GameState, color: Color) => string | null): void {
  napkinBlockers.push(blocker);
}

/**
 * Why `color` may not play a match Napkin now, or null (story-run-shop.md
 * section 3.3). The match Napkin action asks this in the engine before a
 * Napkin is played, so replays and the server refuse it too.
 */
export function matchNapkinBlocker(state: GameState, color: Color): string | null {
  for (const blocker of napkinBlockers) {
    const reason = blocker(state, color);
    if (reason) return reason;
  }
  return null;
}

// ── What the screens show ──────────────────────────────────────────────────

/** One House Rule in a match, as the boss strip and the Draft screen show it (section 2.3). */
export interface HouseRuleView {
  id: HouseRuleId;
  name: string;
  icon: string;
  /** "Enemy only", next to the padlock. */
  label: string;
  hold: readonly [string, string];
  /** ready: may still happen. announced: coming (see `inRounds`). active: happening now. used: spent. passive: always on. */
  status: 'ready' | 'announced' | 'active' | 'used' | 'passive';
  /** Rounds until an announced effect happens ("in 1 round"), or, for an effect that runs from the start (No Tricks), rounds it still runs. */
  inRounds?: number;
  /** Marked squares (dashed outline in the enemy's colour). */
  squares: Square[];
  /** Marked pieces (a small badge). */
  pieceIds: string[];
}

const usesPerMatch = new Map<string, number>();
const views = new Map<string, (state: GameState, s: HouseState | null) => Partial<HouseRuleView>>();

/** A House Rule with marks that are not a plan (a sash, a bud): how it shows. */
export function registerHouseView(id: string, view: (state: GameState, s: HouseState | null) => Partial<HouseRuleView>): void {
  views.set(id, view);
}

/** The enemy's House Rules in this match, for the boss strip chips, marks and hold to read. */
export function houseRuleViews(state: GameState): HouseRuleView[] {
  const out: HouseRuleView[] = [];
  const seen = new Set<string>();
  for (const inst of state.activeModifiers) {
    if (!isHouseRuleId(inst.id) || seen.has(inst.id)) continue;
    seen.add(inst.id);
    const info: Pick<HouseRuleDef, 'name' | 'icon' | 'hold' | 'timed'> = HOUSE_RULE_INFO[inst.id as HouseRuleId] ?? { name: inst.id, icon: inst.id.replace('house:', 'house-'), hold: ['', ''], timed: true };
    const s = getHouseState(state, inst.id);
    const base: HouseRuleView = { id: inst.id as HouseRuleId, name: info.name, icon: info.icon, label: HOUSE_RULE_LABEL, hold: info.hold, status: info.timed ? 'ready' : 'passive', squares: [], pieceIds: [] };
    if (s?.active) Object.assign(base, { status: 'active', squares: s.active.squares, pieceIds: s.active.pieceIds });
    else if (s?.plan) Object.assign(base, { status: 'announced', inRounds: Math.max(1, Math.ceil((s.plan.startsAt - state.turnNumber) / FULL_ROUND)), squares: s.plan.squares, pieceIds: s.plan.pieceIds });
    else if (s && s.uses >= (usesPerMatch.get(inst.id) ?? Infinity)) base.status = 'used';
    out.push({ ...base, ...views.get(inst.id)?.(state, s) });
  }
  return out;
}
