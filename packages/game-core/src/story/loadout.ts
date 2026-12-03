import { ALL_MODIFIERS, type ModifierCard } from '../modifiers/data';
import { cardCost, type CardCosts } from './costs';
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
  /** The run's card costs (costs.ts). Unset means today's costs. */
  costs?: CardCosts;
  /**
   * A boss's effects that use card squares (Wren's Lava and birds). Viktor may
   * not bring these cards, or any card that clashes with them.
   */
  bossBlocks?: { ids: readonly string[]; reason: string };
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
 * Lunchbox, the first non-curse card that costs points costs 1 less.
 */
export function loadoutPointsLeft(picks: readonly string[], limits: Readonly<DraftLimits>, relics: readonly string[] = [], costs?: CardCosts): number {
  const cost = (id: string) => (card(id) ? cardCost(id, costs) ?? 0 : 0);
  const spent = picks.reduce((sum, id) => sum + cost(id), 0);
  // The first card brought that costs anything: a 0-point card never wastes it.
  const first = picks.find(id => !isCurse(id) && cost(id) > 0);
  const lunch = relics.includes(RELIC_IDS.lunchbox) && first ? Math.min(1, Math.max(0, cost(first))) : 0;
  return limits.budget - spent + lunch;
}

/**
 * Rule checks only (ownership, shared cards, conflicts, partners), against
 * `others`: every other card Viktor brings. Order never matters.
 */
function rulesBlocker(cardId: string, others: readonly string[], input: LoadoutDraftInput): string | null {
  const { loadout, opponentIds, implementedIds, opponentName = 'Your opponent' } = input;
  const c = card(cardId);
  if (!c || !loadout.includes(cardId)) return 'Not in your loadout.';
  if (isSharedDraftModifier(cardId) && opponentIds.includes(cardId)) return 'Already in play.';
  const boss = input.bossBlocks;
  if (boss && (boss.ids.includes(cardId) || pickBlocker(c, [], [...boss.ids], new Set(implementedIds), opponentName, { unlimited: true }))) return boss.reason;
  return pickBlocker(c, [...others], [...opponentIds], new Set(implementedIds), opponentName, { unlimited: true });
}

/** Cap checks for adding `cardId` to `picks`: card count, budget, category. Curses use no slot. */
function capBlocker(cardId: string, picks: readonly string[], limits: Readonly<DraftLimits>, relics: readonly string[] = [], costs?: CardCosts): string | null {
  const c = card(cardId);
  if (!c) return 'Not in your loadout.';
  const chosen = picks.filter(id => !isCurse(id));
  if (chosen.length >= limits.count) return `You can bring ${limits.count} cards.`;
  const left = loadoutPointsLeft(picks, limits, relics, costs);
  if (loadoutPointsLeft([...picks, cardId], limits, relics, costs) < 0) return `Over budget: ${left} pts left.`;
  if (chosen.filter(id => card(id)?.category === c.category).length >= limits.perCategory) {
    return `You already bring ${limits.perCategory} from this category.`;
  }
  return null;
}

/** Why Viktor cannot bring this card right now, or null when he can. */
export function loadoutBlocker(cardId: string, picks: readonly string[], input: LoadoutDraftInput): string | null {
  if (!input.loadout.includes(cardId) || !card(cardId)) return 'Not in your loadout.';
  if (isCurse(cardId)) return 'Curses always come along.';
  if (picks.includes(cardId)) return 'Already chosen.';
  return rulesBlocker(cardId, picks, input) ?? capBlocker(cardId, picks, input.limits, input.relics, input.costs);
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
    // A picked card is re-checked against the others, so removing its partner marks it.
    blocker: picks.includes(id) ? rulesBlocker(id, picks.filter(p => p !== id), input) : loadoutBlocker(id, picks, input),
  }));
}

/**
 * Checks a finished loadout pick (built and run on the server too). Returns
 * the problems in plain words; empty means the picks may start the match.
 */
export function validateLoadoutPicks(picks: readonly string[], input: LoadoutDraftInput): string[] {
  const problems: string[] = [];
  const name = (id: string) => card(id)?.name ?? id;
  for (const curse of lockedPicks(input.loadout)) if (!picks.includes(curse)) problems.push(`Missing curse ${name(curse)}.`);
  if (new Set(picks).size !== picks.length) problems.push('A card is picked twice.');
  const unique = [...new Set(picks)];
  // Rules: each card against all the others, curses included.
  for (const id of unique) {
    const blocker = rulesBlocker(id, unique.filter(other => other !== id), input);
    if (blocker) problems.push(`${name(id)}: ${blocker}`);
  }
  // Caps: curses first (they use no slot), then each card in turn.
  let sofar = unique.filter(isCurse);
  for (const id of unique.filter(id => !isCurse(id))) {
    const blocker = capBlocker(id, sofar, input.limits, input.relics, input.costs);
    if (blocker) problems.push(`${name(id)}: ${blocker}`);
    sofar = [...sofar, id];
  }
  return problems;
}
