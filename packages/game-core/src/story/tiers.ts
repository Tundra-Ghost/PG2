import { ALL_MODIFIERS, type ModifierTier } from '../modifiers/data';
import type { CardCosts } from './costs';

/**
 * Card Tiers for a Story run. Tower 5 draws Roost and reward offers by Tier
 * weight, and some events give a card of a Tier, so a Tier change would change
 * the offers of a run in progress and break its replay. A run keeps the Tiers it
 * started with (in its record), like its costs (costs.ts): the client and the
 * server both replay it with them.
 */
export type CardTiers = Readonly<Record<string, ModifierTier>>;

/** The cards themselves: today's Tier is read from the card each time, so a test can change one. */
const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

const HOPSCOTCH = 'MOD-E012';

/**
 * The Tiers every card had in the game before Tiers were kept (8 Dec 2026), frozen.
 * A run without its own Tiers is one of two kinds, and both play these:
 * - a record from before Tiers were kept;
 * - a run the server starts for an old cached client that does not know Tiers are
 *   kept (it reads these from its own code). The server freezes this table into
 *   such a run, so new runs are never without Tiers (`clientTiers`).
 * Never edit this table for a Tier change: it is what those clients know. Today's
 * Tiers live in data.ts. Since this table was frozen: Overseas Hire A to B.
 */
const BEFORE_KEPT: Readonly<Record<string, ModifierTier>> = {
  'MOD-A001': 'S', 'MOD-A002': 'A', 'MOD-A003': 'B', 'MOD-A004': 'B', 'MOD-A005': 'A', 'MOD-A006': 'B', 'MOD-A007': 'S', 'MOD-A008': 'A',
  'MOD-A009': 'B', 'MOD-A010': 'A', 'MOD-A011': 'B', 'MOD-A012': 'A', 'MOD-A013': 'B', 'MOD-A014': 'A', 'MOD-A015': 'B', 'MOD-A016': 'B',
  'MOD-A017': 'A', 'MOD-A018': 'S', 'MOD-A019': 'B', 'MOD-A020': 'B', 'MOD-B001': 'S', 'MOD-B002': 'A', 'MOD-B003': 'B', 'MOD-B004': 'A',
  'MOD-B005': 'A', 'MOD-B006': 'S', 'MOD-B007': 'B', 'MOD-B008': 'B', 'MOD-B009': 'A', 'MOD-B010': 'B', 'MOD-B011': 'B', 'MOD-B012': 'B',
  'MOD-B013': 'S', 'MOD-B014': 'B', 'MOD-B015': 'B', 'MOD-B016': 'A', 'MOD-B017': 'A', 'MOD-B018': 'A', 'MOD-B019': 'A', 'MOD-B020': 'A',
  'MOD-B021': 'A', 'MOD-C001': 'S', 'MOD-C002': 'A', 'MOD-C003': 'A', 'MOD-C004': 'B', 'MOD-C005': 'S', 'MOD-C006': 'A', 'MOD-C007': 'A',
  'MOD-C008': 'B', 'MOD-C009': 'A', 'MOD-C010': 'A', 'MOD-C011': 'S', 'MOD-C012': 'B', 'MOD-C013': 'B', 'MOD-C014': 'B', 'MOD-C015': 'S',
  'MOD-C016': 'A', 'MOD-C017': 'B', 'MOD-C018': 'A', 'MOD-C019': 'S', 'MOD-C020': 'B', 'MOD-D001': 'S', 'MOD-D002': 'A', 'MOD-D003': 'B',
  'MOD-D004': 'B', 'MOD-D005': 'A', 'MOD-D006': 'B', 'MOD-D007': 'A', 'MOD-D008': 'B', 'MOD-D009': 'A', 'MOD-D010': 'A', 'MOD-D011': 'B',
  'MOD-D012': 'B', 'MOD-D013': 'B', 'MOD-D014': 'A', 'MOD-D015': 'A', 'MOD-D016': 'B', 'MOD-D017': 'B', 'MOD-D018': 'B', 'MOD-D019': 'A',
  'MOD-D020': 'S', 'MOD-E001': 'S', 'MOD-E002': 'A', 'MOD-E003': 'A', 'MOD-E004': 'S', 'MOD-E005': 'B', 'MOD-E006': 'A', 'MOD-E007': 'B',
  'MOD-E008': 'A', 'MOD-E009': 'S', 'MOD-E010': 'A', 'MOD-E011': 'B', 'MOD-E012': 'A', 'MOD-E013': 'A', 'MOD-E014': 'A', 'MOD-E015': 'B',
  'MOD-E016': 'A', 'MOD-E017': 'A', 'MOD-E018': 'A', 'MOD-E019': 'A', 'MOD-E020': 'B', 'MOD-E021': 'B',
};

/**
 * The Tier a run without its own Tiers plays a card at. Hopscotch went from B to A
 * in the same change that raised its cost from 2 to 3 (#854), so a record's costs
 * tell which side of that change it started on: no costs (kept since 5 Dec, before
 * #854) or Hopscotch at 2 means B; at 3 means A. A card newer than the table: today's.
 */
function legacyTier(id: string, costs: CardCosts | undefined): ModifierTier | undefined {
  if (id === HOPSCOTCH && (!costs || costs[HOPSCOTCH] === 2)) return 'B';
  return BEFORE_KEPT[id];
}

/**
 * The Tiers the server freezes into a new run: today's for a client that replays with
 * the run's own Tiers, else the Tiers an old cached client knows (`BEFORE_KEPT`), so
 * the server replays the run as that client played it.
 */
export function clientTiers(ids: Iterable<string>, knowsTiers: boolean, costs?: CardCosts): Record<string, ModifierTier> {
  const today = snapshotTiers(ids);
  if (knowsTiers) return today;
  const out: Record<string, ModifierTier> = {};
  for (const id of Object.keys(today)) out[id] = legacyTier(id, costs ?? {}) ?? today[id];
  return out;
}

/** The Tiers before they were kept, for tests. */
export const TIERS_BEFORE_KEPT = BEFORE_KEPT;

/** The run being stepped or checked right now (set by `withTiers`). */
let scoped: CardTiers | undefined;

/** Today's Tiers of these cards, to keep in a new run's record. */
export function snapshotTiers(ids: Iterable<string>): Record<string, ModifierTier> {
  const out: Record<string, ModifierTier> = {};
  for (const id of ids) {
    const card = CARDS.get(id);
    if (card) out[id] = card.tier;
  }
  return out;
}

/** The Tiers a run plays with: its own, or for an older record the Tiers it started with (`legacyTier`). */
export function runTiers(record: { tiers?: CardTiers; costs?: CardCosts }): CardTiers {
  if (record.tiers) return record.tiers;
  const out: Record<string, ModifierTier> = {};
  for (const [id, card] of CARDS) out[id] = legacyTier(id, record.costs) ?? card.tier;
  return out;
}

/** A card's Tier: from `tiers`, else the run being stepped, else today's. */
export function cardTier(id: string, tiers?: CardTiers): ModifierTier | undefined {
  const own = tiers ?? scoped;
  if (own && Object.prototype.hasOwnProperty.call(own, id)) return own[id];
  return CARDS.get(id)?.tier;
}

/** Runs `fn` with a run's Tiers in force. Without Tiers, nothing changes. */
export function withTiers<T>(tiers: CardTiers | undefined, fn: () => T): T {
  if (!tiers) return fn();
  const before = scoped;
  scoped = tiers;
  try {
    return fn();
  } finally {
    scoped = before;
  }
}

/** A Tier table a record may carry: at most `max` cards, each S, A or B. */
export function isTierTable(value: unknown, max: number): value is CardTiers {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length <= max && entries.every(([id, tier]) => id.length <= 64 && (tier === 'S' || tier === 'A' || tier === 'B'));
}
