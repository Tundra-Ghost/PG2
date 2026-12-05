import { ALL_MODIFIERS } from '../modifiers/data';
import { pickBlocker } from '../draft/rules';
import { towerPool } from './pools';
import { RELIC_IDS } from './relicIds';
import { BOON_IDS } from './shopIds';
import type { RunState } from './run';
import type { MapNode } from './map';

/**
 * Overgrown Paths (tower-3.md section 3): an Overgrown match adds one board
 * card from the Tower pool to the opponent's fixed cards, picked by seed. The
 * card must pass the conflict list with the opponent's cards and every card
 * Viktor owns, or the next one in the seeded order is taken. It pays extra.
 */

/** Extra Feathers for winning an Overgrown match; the Trowel makes it 20. */
export const OVERGROWN_FEATHERS = 10;
export const TROWEL_FEATHERS = 20;

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

function hash(seed: number, text: string): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x5bd1e995) >>> 0;
  return h >>> 0;
}

/** The extra board card at an Overgrown node, or null (not Overgrown, or no card fits). */
export function overgrownCard(
  node: Pick<MapNode, 'id' | 'overgrown'>,
  run: Pick<RunState, 'seed' | 'tower' | 'loadout'>,
  opponentCards: readonly string[],
  implemented: ReadonlySet<string>,
): string | null {
  if (!node.overgrown) return null;
  const board = towerPool(run.tower).cards.filter(id => CARDS.get(id)?.category === 'A' && implemented.has(id));
  const order = [...board].sort((a, b) => hash(run.seed, `${node.id}:${a}`) - hash(run.seed, `${node.id}:${b}`) || a.localeCompare(b));
  for (const id of order) {
    if (opponentCards.includes(id) || run.loadout.includes(id)) continue;
    if (pickBlocker(CARDS.get(id)!, [...opponentCards], [...run.loadout], new Set(implemented), 'Viktor', { unlimited: true })) continue;
    return id;
  }
  return null;
}

/** Feathers an Overgrown win adds. */
export function overgrownFeathers(run: Pick<RunState, 'relics'>): number {
  return run.relics.includes(RELIC_IDS.trowel) ? TROWEL_FEATHERS : OVERGROWN_FEATHERS;
}

/** Whether the map shows an Overgrown node's card before Viktor picks his path (the Trowel, or the Weather Vane Perk). */
export function overgrownCardShown(run: Pick<RunState, 'relics' | 'boons'>): boolean {
  return run.relics.includes(RELIC_IDS.trowel) || Boolean(run.boons?.some(b => b.id === BOON_IDS.weatherVane));
}
