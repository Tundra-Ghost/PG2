import { ALL_MODIFIERS, type ModifierCard } from '../modifiers/data';
import { isSharedDraftModifier } from '../modifiers/scope';
import { pickBlocker, type DraftLimits } from '../draft/rules';
import { isCurse, loadoutCurses } from './run';
import { RELIC_IDS } from './relicIds';

/**
 * The Story loadout draft (docs/story/README.md section 4). Before each match
 * Viktor picks which owned cards to bring. Only Viktor picks; the opponent's
 * cards are fixed. Curses in the loadout are always brought: they are locked
 * in, add their points to the budget, and do not use a card slot or a
 * category slot (so a cursed run can still bring cards).
 */

export interface LoadoutDraftInput {
  /** Every card Viktor owns this run. */
  loadout: readonly string[];
  /** The opponent's fixed cards (an NPC's loadout or a boss's cards). */
  opponentIds: readonly string[];
  limits: Readonly<DraftLimits>;
  /** Built cards. A loadout card that is not built is never brought. */
  implementedIds: ReadonlySet<string>;
  /** Shown in blockers, e.g. "Toby". */
  opponentName?: string;
  /** Viktor's relics (the Lunchbox makes a card cheaper). */
  relics?: readonly string[];
}

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

function card(id: string): ModifierCard | undefined {
  return CARDS.get(id);
}

/** The picks a loadout draft starts with: every curse in the loadout. */
export function lockedPicks(loadout: readonly string[]): string[] {
  return loadoutCurses(loadout);
}

/**
 * Points left in the budget. Curses add to it (negative cost). With the
 * Lunchbox, the first non-curse card costs 1 less (never below 0).
 */
export function loadoutPointsLeft(picks: readonly string[], limits: Readonly<DraftLimits>, relics: readonly string[] = []): number {
  const spent = picks.reduce((sum, id) => sum + (card(id)?.cost ?? 0), 0);
  const first = picks.find(id => !isCurse(id));
  const lunch = relics.includes(RELIC_IDS.lunchbox) && first ? Math.min(1, Math.max(0, card(first)?.cost ?? 0)) : 0;
  return limits.budget - spent + lunch;
}

/** Why Viktor cannot bring this card right now, or null when he can. */
export function loadoutBlocker(cardId: string, picks: readonly string[], input: LoadoutDraftInput): string | null {
  const { loadout, opponentIds, limits, implementedIds, opponentName = 'Your opponent' } = input;
  const c = card(cardId);
  if (!c || !loadout.includes(cardId)) return 'Not in your loadout.';
  if (isCurse(cardId)) return 'Curses always come along.';
  if (picks.includes(cardId)) return 'Already chosen.';
  if (isSharedDraftModifier(cardId) && opponentIds.includes(cardId)) return 'Already in play.';
  const rules = pickBlocker(c, [...picks], [...opponentIds], new Set(implementedIds), opponentName, { unlimited: true });
  if (rules) return rules;
  const chosen = picks.filter(id => !isCurse(id));
  if (chosen.length >= limits.count) return `You can bring ${limits.count} cards.`;
  const left = loadoutPointsLeft(picks, limits, input.relics);
  if (loadoutPointsLeft([...picks, cardId], limits, input.relics) < 0) return `Over budget: ${left} pts left.`;
  if (chosen.filter(id => card(id)?.category === c.category).length >= limits.perCategory) {
    return `You already bring ${limits.perCategory} from this category.`;
  }
  return null;
}

export interface LoadoutOption {
  id: string;
  locked: boolean;
  blocker: string | null;
}

/** Every loadout card with whether it is locked in or why it is greyed out. */
export function loadoutOptions(picks: readonly string[], input: LoadoutDraftInput): LoadoutOption[] {
  return input.loadout.map(id => ({
    id,
    locked: isCurse(id),
    blocker: picks.includes(id) ? null : loadoutBlocker(id, picks, input),
  }));
}

/**
 * Checks a finished loadout pick (built and run on the server too). Returns
 * the problems in plain words; empty means the picks may start the match.
 */
export function validateLoadoutPicks(picks: readonly string[], input: LoadoutDraftInput): string[] {
  const problems: string[] = [];
  for (const curse of lockedPicks(input.loadout)) if (!picks.includes(curse)) problems.push(`Missing curse ${curse}.`);
  if (new Set(picks).size !== picks.length) problems.push('A card is picked twice.');
  let sofar: string[] = lockedPicks(input.loadout).filter(id => picks.includes(id));
  for (const id of picks) {
    if (isCurse(id)) continue;
    const blocker = loadoutBlocker(id, sofar, input);
    if (blocker) problems.push(`${card(id)?.name ?? id}: ${blocker}`);
    sofar = [...sofar, id];
  }
  if (loadoutPointsLeft(picks, input.limits, input.relics) < 0) problems.push('Over budget.');
  return problems;
}
