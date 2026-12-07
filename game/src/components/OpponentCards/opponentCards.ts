import {
  ALL_MODIFIERS,
  getModifierSummary,
  HOUSE_RULE_INFO,
  modifierName,
  type Color,
  type GameState,
  type HouseRuleId,
} from '@pigeon-chess/game-core';
import { getModifierDisplayBucket } from '../../modifiers/presentation';

export interface OpponentCardRow {
  id: string;
  name: string;
  /** One line on what it does. */
  line: string;
  /** The full rules, shown when the row is opened. */
  rules: string;
  /** A Story House Rule: an enemy-only power, never a card. */
  house: boolean;
}

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

/**
 * The cards (and Story House Rules) the opponent brought, as the Modifiers
 * drawer lists them under their name. Only what this player's state holds:
 * online, the server already sent a state cut down for this player.
 * Shared cards belong to both sides and stay in the drawer.
 */
export function opponentCardRows(state: GameState, opponent: Color): OpponentCardRow[] {
  return state.activeModifiers
    .filter(mod => getModifierDisplayBucket(mod) === opponent)
    .map(mod => {
      const house = HOUSE_RULE_INFO[mod.id as HouseRuleId];
      if (house) return { id: mod.id, name: house.name, line: house.hold[0], rules: house.rule, house: true };
      const card = CARDS.get(mod.id);
      const rules = card?.prototypeRules ?? card?.description ?? '';
      return { id: mod.id, name: modifierName(mod.id, mod.name), line: getModifierSummary(mod.id) ?? card?.description ?? '', rules, house: false };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
