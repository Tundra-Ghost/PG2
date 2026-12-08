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
 * Runs whose record has no costs began before costs were kept. They play each
 * card at the cost it had then: today's, except the cards listed here, which
 * keep the cost they had before a change, so a loadout brought then still fits
 * its budget and replays as played. Freaky Friday went from 2 to 3 in #472
 * (known risk: a run begun in the short window after #472 and before costs were
 * kept played it at 3, so a cost-matched offer or a Roost price for it can
 * differ on replay; budgets never do). The balance changes of 8 Dec 2026
 * (docs/balance-report.md, "Full 1v1 sweep" and "Phase 1 rechecks") are listed
 * too. A run takes the lower of today's and the old cost, so it always fits
 * the budget it was built under. Curses made cheaper (Imposter Syndrome -1 to
 * -2, Rubber Banding and Peer Pressure -2 to -3) are not listed: today's lower cost already fits
 * every old loadout, and curses never appear in cost-matched offers or at a
 * Roost price below 1. The Phase 2 cards made cheaper (Overseas Hire 3 to 1,
 * Hatoful Gambit 5 to 4) are not listed either: a record without costs plays
 * them at today's lower cost, so no old loadout breaks its budget. Unlike
 * curses they do appear in Roost prices and cost-matched offers (Trade-In,
 * Seed Swap), so this is a known risk, like Freaky Friday's: an old run that
 * bought, was offered or traded either card before the change can replay with
 * a different price or offer. Budgets never break.
 */
const LEGACY_COSTS: Readonly<Record<string, number>> = {
  'MOD-C012': 2, // Freaky Friday 2 to 3
  'MOD-D014': 3, // Shell Game 3 to 5
  'MOD-E008': 4, // Moneyball 4 to 6
  'MOD-E009': 5, // Slay Queen 5 to 6
  'MOD-E010': 4, // Holy Knight 4 to 5
  'MOD-E012': 2, // Hopscotch 2 to 3
  // Phase 2 costs, 8 Dec 2026 (docs/balance-report.md, "Phase 2 rechecks: costs").
  'MOD-C013': 2, // Wonderbread 2 to 3
  'MOD-E006': 4, // BOY. 4 to 5
  'MOD-C020': 2, // Gotta Go Fast 2 to 4
  'MOD-E018': 3, // Zerg Rush 3 to 4
  'MOD-C004': 2, // Retaliatory Swipe 2 to 3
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

/** The costs a run plays with: its own, or for an older record today's with the legacy costs. */
export function runCosts(record: { costs?: CardCosts }): CardCosts {
  if (record.costs) return record.costs;
  const out: Record<string, number> = {};
  for (const [id, cost] of BASE) out[id] = id in LEGACY_COSTS ? Math.min(cost, LEGACY_COSTS[id]) : cost;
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
