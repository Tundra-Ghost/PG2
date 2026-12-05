import type { Color, GameState, ModifierID, Piece } from './types';
import { getActiveAbility } from './abilities';
import { affectsPiece } from '../modifiers/owner';
import { MODIFIER_IDS } from '../modifiers/ids';

/**
 * What the stronger bots know about drafted cards beyond the rules: a piece
 * that carries a card's ability is worth more than its plain value, so the
 * bot keeps its own carriers safe and goes after the other side's. The
 * search already plays every ability through the rules; this only tells it
 * what losing or keeping such a piece means for the rest of the game.
 */

/** Centipawns a piece is worth on top of its value while it carries a card ability. */
export const ABILITY_CARRIER_BONUS = 40;

/**
 * Cards whose ability is worth more or less than the default. Strong
 * abilities (the balance runs put their side above 60%) get more.
 */
const CARRIER_BONUS: Partial<Record<ModifierID, number>> = {
  [MODIFIER_IDS.bulletTime]: 70,
  [MODIFIER_IDS.leapOfFaith]: 60,
  [MODIFIER_IDS.freakyFriday]: 60,
};

interface Carrier {
  id: ModifierID;
  types: readonly string[];
  bonus: number;
}

/** The ability cards in play, once per activeModifiers list (it changes rarely during a search). */
const carriersCache = new WeakMap<object, Carrier[]>();

function carriers(state: GameState): Carrier[] {
  const cached = carriersCache.get(state.activeModifiers);
  if (cached) return cached;
  const list: Carrier[] = [];
  const seen = new Set<ModifierID>();
  for (const inst of state.activeModifiers) {
    if (seen.has(inst.id)) continue;
    seen.add(inst.id);
    const ability = getActiveAbility(state, inst.id);
    if (!ability) continue;
    list.push({ id: inst.id, types: ability.pieceTypes, bonus: CARRIER_BONUS[inst.id] ?? ABILITY_CARRIER_BONUS });
  }
  carriersCache.set(state.activeModifiers, list);
  return list;
}

function carrierBonus(state: GameState, piece: Piece, list: Carrier[]): number {
  let bonus = 0;
  for (const c of list) {
    if (!c.types.includes(piece.type)) continue;
    // Quirk abilities belong to one side; the rest follow the card's owner rules.
    if (!getActiveAbility(state, c.id, piece.color) || !affectsPiece(state, c.id, piece)) continue;
    bonus += c.bonus;
  }
  return bonus;
}

/** The card terms of a position from `color`'s side. 0 with no ability cards in play. */
export function cardScore(state: GameState, color: Color): number {
  if (!state.activeModifiers.length) return 0;
  const list = carriers(state);
  if (!list.length) return 0;
  let score = 0;
  for (const piece of state.pieces.values()) {
    const bonus = carrierBonus(state, piece, list);
    if (bonus) score += piece.color === color ? bonus : -bonus;
  }
  return score;
}
