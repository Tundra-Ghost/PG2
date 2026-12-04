import upgradesJson from '../../data/upgrades.json';
import type { Color, GameState } from '../engine/types';
import { ALL_MODIFIERS, type ModifierCategory } from '../modifiers/data';
import { COLLECTION, getItem, type CollectionItem, type TrinketColour, type TrinketEffect } from './catalog';
import { masteryLevel, type MasterySave } from './mastery';
import { quirkEffectDelta } from './quirks';

/**
 * Trinkets (docs/progression.md 1.3): small found bonuses socketed into a card.
 * Slots open with Mastery. In a match, a socketed Trinket on a drafted card rides
 * on the match relics (`state.relics`), so replays and saved games rebuild it.
 *
 * Trinkets never reach ranked: only Story and games where the player turned on
 * "Upgraded cards" pass them in, and a game with any Trinket never counts as
 * ranked or Pigeon+ for achievements.
 */

export interface TrinketSlot {
  level: number;
  colour: TrinketColour;
}

const CATEGORY_COLOUR: Record<ModifierCategory, TrinketColour> = { A: 'green', B: 'gold', C: 'blue', D: 'grey', E: 'white' };
const OVERRIDES = (upgradesJson as { slots: Record<string, TrinketSlot[]> }).slots;
const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

export const TRINKETS: readonly CollectionItem[] = COLLECTION.filter(item => item.kind === 'trinket');

/** A card's Trinket slots, by the Mastery level that opens each. */
export function slotsFor(cardId: string): TrinketSlot[] {
  if (OVERRIDES[cardId]) return OVERRIDES[cardId];
  const card = CARDS.get(cardId);
  if (!card) return [];
  return [{ level: 3, colour: CATEGORY_COLOUR[card.category] }, { level: 5, colour: 'white' }];
}

/** Whether a Trinket can go in a slot of this colour on this card. */
export function fitsSlot(trinket: CollectionItem, slot: TrinketColour, cardId: string): boolean {
  if (trinket.kind !== 'trinket' || !trinket.colour) return false;
  if (trinket.card && trinket.card !== cardId) return false;
  return slot === 'white' || trinket.colour === slot || trinket.colour === 'white';
}

/** Socketed Trinkets per card, by slot index. Null is an empty slot. */
export type Sockets = Record<string, (string | null)[]>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Reads saved sockets, keeping only known cards and Trinkets that fit their slot's colour. */
export function normalizeSockets(raw: unknown): Sockets {
  const out: Sockets = {};
  if (!isRecord(raw)) return out;
  for (const [cardId, list] of Object.entries(raw).slice(0, 200)) {
    const slots = slotsFor(cardId);
    if (!slots.length || !Array.isArray(list)) continue;
    const cleaned = slots.map((slot, index) => {
      const item = typeof list[index] === 'string' ? getItem(list[index] as string) : undefined;
      return item && fitsSlot(item, slot.colour, cardId) ? item.id : null;
    });
    // Empty lists are kept: they record that the player cleared the card, so a merge can't bring an old Trinket back.
    out[cardId] = cleaned;
  }
  return out;
}

/**
 * The Trinkets a card really carries: slots its Mastery has opened, holding a
 * Trinket the player owns that fits. A Trinket counts once, on its first card.
 */
export function activeTrinkets(cardId: string, sockets: Sockets, mastery: MasterySave, owned: Record<string, string>): string[] {
  const level = masteryLevel(mastery.cards[cardId]?.xp ?? 0);
  const slots = slotsFor(cardId);
  return (sockets[cardId] ?? []).filter((id, index): id is string => {
    const slot = slots[index];
    const item = id ? getItem(id) : undefined;
    return !!slot && !!item && slot.level <= level && id! in owned && fitsSlot(item, slot.colour, cardId);
  });
}

/** Trinket ids to bring into a match for the drafted cards. */
export function matchTrinkets(drafted: readonly string[], sockets: Sockets, mastery: MasterySave, owned: Record<string, string>): string[] {
  const ids: string[] = [];
  for (const cardId of new Set(drafted)) {
    for (const id of activeTrinkets(cardId, sockets, mastery, owned)) if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

/** True when `color` brought any Trinket into this match. */
export function hasTrinkets(state: GameState, color: Color): boolean {
  return state.relics?.[color]?.some(id => id.startsWith('trinket:')) ?? false;
}

/** The most one effect type may change a card's number: one step (docs/progression.md 1.2). */
export const MAX_STEP: Record<TrinketEffect['type'], number> = { cooldown: 1, cloakRounds: 2, uses: 1 };

/**
 * Total change Trinkets and the card's Quirk make to one card's number for `color`
 * this match. Repeats count once and the total never goes past one step, whatever
 * a save holds: a Quirk and a Trinket share the clamp (modifier-upgrades.md 2.2).
 */
export function trinketDelta(state: GameState, color: Color, cardId: string, type: TrinketEffect['type']): number {
  let delta = 0;
  for (const id of new Set(state.relics?.[color] ?? [])) {
    if (!id.startsWith('trinket:')) continue;
    const item = getItem(id);
    if (item?.card === cardId && item.effect?.type === type) delta += item.effect.delta;
  }
  delta += quirkEffectDelta(state, color, cardId, type);
  return Math.max(-MAX_STEP[type], Math.min(MAX_STEP[type], delta));
}

/** Trinkets on a card in this match, by side, so both players can read them. */
export function trinketsOnCard(state: GameState, cardId: string): { color: Color; item: CollectionItem }[] {
  const out: { color: Color; item: CollectionItem }[] = [];
  for (const color of ['white', 'black'] as const) {
    for (const id of new Set(state.relics?.[color] ?? [])) {
      const item = id.startsWith('trinket:') ? getItem(id) : undefined;
      if (item?.card === cardId) out.push({ color, item });
    }
  }
  return out;
}
