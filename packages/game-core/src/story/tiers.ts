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
const OVERSEAS_HIRE = 'MOD-E013';

/**
 * Runs whose record has no Tiers began before Tiers were kept (8 Dec 2026). They
 * play each card at the Tier it had then: today's, except these.
 * - Overseas Hire was Tier A until Tiers were kept (A to B on 8 Dec 2026), so every such run has it at A.
 * - Hopscotch went from B to A in the same change that raised its cost from 2 to 3
 *   (#854). A record's costs tell which side of that change it started on: no
 *   costs (kept since 5 Dec, before #854) or Hopscotch at 2 means B; at 3 means A.
 */
function legacyTier(id: string, costs: CardCosts | undefined): ModifierTier | undefined {
  if (id === OVERSEAS_HIRE) return 'A';
  if (id === HOPSCOTCH && (!costs || costs[HOPSCOTCH] === 2)) return 'B';
  return undefined;
}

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
