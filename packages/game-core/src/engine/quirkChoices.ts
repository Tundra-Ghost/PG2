import type { Color, GameState } from './types';
import { CLOAK_QUIRKS, tailorsChoiceOptions, withoutTailorsCloak } from '../modifiers/definitions/invisibility-cloak';
import { pendingQuirkChoices, quirkChoiceRelic, quirkOf, quirkCard } from '../collection/quirks';

/**
 * Start choices for Quirks (docs/design/modifier-upgrades.md 11). The player makes
 * them at the end of the draft, before the board is shown, so a choice never hides
 * something the opponent has already seen (Quirk rule 2.2).
 *
 * The flow, the same for bots, Story and online:
 * 1. Build the start position as usual. A Quirk waiting for its choice plays its base rule.
 * 2. Read the options from that position with `quirkChoiceOptions`.
 * 3. Add `quirkChoiceRelic(quirk, value)` to the side's relics and build the start again
 *    from the same seed. The card checks the value; the rest of the game is the same.
 *
 * The server checks the value against the options of its own start position.
 */

/** One option of a start choice: the value recorded, and the piece it names on the start board. */
export interface QuirkChoiceOption {
  value: string;
  pieceId: string;
}

/** The options `color` has for this Quirk's start choice, read from a start built without it. */
export function quirkChoiceOptions(state: GameState, color: Color, quirkId: string): QuirkChoiceOption[] {
  if (quirkOf(state, quirkCard(quirkId) ?? '', color) !== quirkId) return [];
  if (quirkId === CLOAK_QUIRKS.tailorsChoice) return tailorsChoiceOptions(state, color).map(o => ({ value: o.square, pieceId: o.pieceId }));
  return [];
}

/** Quirks `color` still has to choose for, with at least one option on this start board. */
export function quirkChoicesNeeded(state: GameState, color: Color): string[] {
  return pendingQuirkChoices(state.relics?.[color] ?? []).filter(id => quirkChoiceOptions(state, color, id).length > 0);
}

/** True when `value` is one of the options on this start board. */
export function quirkChoiceAllowed(state: GameState, color: Color, quirkId: string, value: unknown): value is string {
  return typeof value === 'string' && quirkChoiceOptions(state, color, quirkId).some(o => o.value === value);
}

/** The relics with this start choice added (a choice already there for the Quirk is replaced). */
export function withQuirkChoice(relics: readonly string[], quirkId: string, value: string): string[] {
  const entry = quirkChoiceRelic(quirkId, value);
  const prefix = quirkChoiceRelic(quirkId, '');
  return [...relics.filter(id => !id.startsWith(prefix)), entry];
}

/**
 * The start as the opponent may see it while `color` still makes its start choices:
 * without the effects the choice decides, so the rebuilt game never shows what changed.
 */
export function beforeQuirkChoice(state: GameState, color: Color): GameState {
  return withoutTailorsCloak(state, color);
}
