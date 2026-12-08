import { ALL_MODIFIERS } from '../modifiers/data';

/**
 * Card costs for a Story run. A run keeps the costs it started with (in its
 * record), so a balance change never breaks a run in progress: the client and
 * the server both replay it with the old costs. Records without costs (older
 * runs) use today's costs.
 */
export type CardCosts = Readonly<Record<string, number>>;

const BASE = new Map(ALL_MODIFIERS.map(card => [card.id, card.cost]));

/**
 * Runs whose record has no costs began before costs were kept. Their costs are
 * today's, except a card made dearer since: it keeps its old, lower cost, so a
 * loadout brought before the change still fits its budget (a lower cost never
 * breaks one). Freaky Friday went from 2 to 3 in #472, Hopscotch from 2 to 3 on 8 Dec. Known risk: a run begun
 * in the short window after #472 and before costs were kept played Freaky
 * Friday at 3, so a cost-matched offer or a Roost price for it can differ on
 * replay. Budgets, the common case, never do. Shell Game went from 3 to 5 on
 * 8 Dec 2026 (balance), long after costs were kept; it is listed too, so a
 * very old run that still holds it fits its budget. Slay Queen went from 5 to 6
 * and Holy Knight from 4 to 5 the same day (docs/balance-report.md, "Phase 1
 * rechecks").
 */
const LEGACY_LOWER: Readonly<Record<string, number>> = {
  'MOD-C012': 2,
  'MOD-D014': 3,
  'MOD-E009': 5,
  'MOD-E010': 4,
  'MOD-E012': 2,
  // Balance sweep of 2026-12-08: Moneyball 4 to 6 (docs/balance-report.md, "Phase 1 rechecks: ability cards").
  'MOD-E008': 4,
};

/** The run being stepped or checked right now (set by `withCosts`). */
let scoped: CardCosts | undefined;

/** Today's costs of these cards, to keep in a new run's record. */
export function snapshotCosts(ids: Iterable<string>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of ids) {
    const cost = BASE.get(id);
    if (cost !== undefined) out[id] = cost;
  }
  return out;
}

/** The costs a run plays with: its own, or for an older record today's with the legacy lower costs. */
export function runCosts(record: { costs?: CardCosts }): CardCosts {
  if (record.costs) return record.costs;
  const out: Record<string, number> = {};
  for (const [id, cost] of BASE) out[id] = id in LEGACY_LOWER ? Math.min(cost, LEGACY_LOWER[id]) : cost;
  return out;
}

/** A card's cost: from `costs`, else the run being stepped, else today's. */
export function cardCost(id: string, costs?: CardCosts): number | undefined {
  const own = costs ?? scoped;
  if (own && Object.prototype.hasOwnProperty.call(own, id)) return own[id];
  return BASE.get(id);
}

/** Runs `fn` with a run's costs in force. Without costs, nothing changes. */
export function withCosts<T>(costs: CardCosts | undefined, fn: () => T): T {
  if (!costs) return fn();
  const before = scoped;
  scoped = costs;
  try {
    return fn();
  } finally {
    scoped = before;
  }
}

/** A cost table a record may carry: at most `max` cards, whole numbers in a sane range. */
export function isCostTable(value: unknown, max: number): value is CardCosts {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length <= max && entries.every(([id, cost]) => id.length <= 64 && Number.isInteger(cost) && (cost as number) >= -10 && (cost as number) <= 10);
}
