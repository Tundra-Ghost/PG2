import { ALL_MODIFIERS, type ModifierTier } from '../modifiers/data';
import { cardCost } from './costs';
import { TIMED_EVENT_CARDS } from '../modifiers/definitions/crystal-ball';
import {
  addCard,
  addRelic,
  canAfford,
  changeComposure,
  changeFeathers,
  isCurse,
  loadoutCurses,
  relicRoom,
  removeCard,
  runRandom,
  setFlag,
  type RunState,
} from './run';
import { towerPool } from './pools';
import { longFloor } from './towers';
import { cardRewardOffer, curseOptions } from './roost';
import { cardTier } from './tiers';
import { rewardCount, STUDY_FLAG } from './relics';

/**
 * Flock Events (docs/story/README.md section 2, tower-1.md section 5).
 * Data only: an event is text ids and choices; a choice is a list of effects.
 * Every choice shows its exact effects before it is picked.
 */

export type EventEffect =
  | { t: 'feathers'; n: number }
  | { t: 'composure'; n: number }
  | { t: 'gainCard'; id: string }
  /** A random non-curse pool card of this point cost. */
  | { t: 'gainRandomCard'; cost: number }
  /** Pick 1 of 3 cards (4 with the Library Card), like a match reward; `costs` limits the point costs, `category` the category, `tiers` the Tiers. */
  | { t: 'pickCard'; costs?: number[]; category?: string; tiers?: ModifierTier[] }
  /** A random non-curse pool card of one of these Tiers (Tower 5). */
  | { t: 'gainTierCard'; tiers: ModifierTier[] }
  /** A random built curse with one of these ratings, not owned. */
  | { t: 'gainRandomCurse'; ratings: number[] }
  /** A random relic from the Tower's Roost and Tough Match relics, not held. */
  | { t: 'gainRandomRelic' }
  /** A random built timed-event card (Crystal Ball's partners), not owned. */
  | { t: 'gainTimedCard' }
  /** Sell one card Viktor picks for `n` Feathers (The Time Capsule). `curses`: a curse may go too (Compost Day). */
  | { t: 'sellCard'; n: number; curses?: boolean }
  /** Seed Swap: lose a non-curse card Viktor picks, gain a random pool card one point dearer (the same cost if none). `same`: always the same cost (Swap tickets). */
  | { t: 'swapCard'; same?: boolean }
  | { t: 'gainRelic'; id: string }
  | { t: 'removeCurse' }
  | { t: 'flag'; id: string };

export type EventCondition = { t: 'hasCurse' };

export interface EventChoice {
  id: string;
  /** Text id of the button label. */
  text: string;
  /** Text id of the line shown after picking, if any. */
  reply?: string;
  effects: EventEffect[];
  /** Hidden unless this holds. */
  condition?: EventCondition;
}

export interface StoryEvent {
  id: string;
  /** Text id of the scene. */
  scene: string;
  choices: EventChoice[];
  /** Only drawn on these floors (inclusive). */
  floors?: readonly [number, number];
  /** Never drawn while the run has this flag. */
  unless?: string;
}

const CARDS = new Map(ALL_MODIFIERS.map(card => [card.id, card]));

/** Feathers a choice costs up front. */
export function choiceCost(choice: EventChoice): number {
  return choice.effects.reduce((sum, e) => sum + (e.t === 'feathers' && e.n < 0 ? -e.n : 0), 0);
}

function conditionHolds(run: RunState, condition: EventCondition | undefined): boolean {
  if (!condition) return true;
  if (condition.t === 'hasCurse') return loadoutCurses(run.loadout).length > 0;
  return false;
}

/** Built, unowned, non-curse pool cards of a point cost (Show and Tell's random card). */
function randomCardOptions(run: RunState, cost: number, implemented: ReadonlySet<string>): string[] {
  const pool = towerPool(run.tower);
  return pool.cards.filter(id => implemented.has(id) && !isCurse(id) && !run.loadout.includes(id)
    && !pool.eventsOnly.includes(id) && cardCost(id) === cost);
}

/** Built, unowned, non-curse pool cards of these Tiers. */
function tierCardOptions(run: RunState, tiers: readonly ModifierTier[], implemented: ReadonlySet<string>): string[] {
  const pool = towerPool(run.tower);
  return pool.cards.filter(id => implemented.has(id) && !isCurse(id) && !run.loadout.includes(id)
    && !pool.eventsOnly.includes(id) && tiers.includes(cardTier(id) as ModifierTier));
}

/** Relics a "random relic" may give: the Tower's Roost and Tough Match relics not held. */
function relicOptions(run: RunState): string[] {
  const pool = towerPool(run.tower);
  return [...new Set([...pool.roostRelics, ...pool.toughRelics])].filter(id => !run.relics.includes(id));
}

/** Built timed-event cards not owned (The Forecast gives Crystal Ball one). */
function timedOptions(run: RunState, implemented: ReadonlySet<string>): string[] {
  return TIMED_EVENT_CARDS.filter(id => implemented.has(id) && !run.loadout.includes(id) && !isCurse(id));
}

/** Seed Swap's draw for a card: pool cards one point dearer, or the same cost if there are none. */
export function swapOptions(run: RunState, cardId: string, implemented: ReadonlySet<string>, same = false): string[] {
  const cost = cardCost(cardId) ?? 0;
  const up = same ? [] : randomCardOptions(run, cost + 1, implemented);
  return up.length ? up : randomCardOptions(run, cost, implemented).filter(id => id !== cardId);
}

/**
 * Whether a choice is shown and why it is greyed out, so its shown effect is
 * always exactly what happens. A choice that would give an unbuilt card, or
 * a card from an empty pick, is hidden, so no event ever offers one.
 */
export function choiceStatus(run: RunState, choice: EventChoice, implemented: ReadonlySet<string>): { visible: boolean; blocker: string | null } {
  if (!conditionHolds(run, choice.condition)) return { visible: false, blocker: null };
  for (const e of choice.effects) {
    if (e.t === 'gainCard' && !implemented.has(e.id)) return { visible: false, blocker: null };
    if (e.t === 'gainRandomCard' && !randomCardOptions(run, e.cost, implemented).length) return { visible: false, blocker: null };
    if (e.t === 'pickCard' && !cardRewardOffer(run, implemented, 3, e.costs, e.category, e.tiers)[0].length) return { visible: false, blocker: null };
    if (e.t === 'gainTierCard' && !tierCardOptions(run, e.tiers, implemented).length) return { visible: false, blocker: null };
    if (e.t === 'gainRandomCurse' && !curseOptions(run, implemented, e.ratings).length) return { visible: false, blocker: null };
    if (e.t === 'gainTimedCard' && !timedOptions(run, implemented).length) return { visible: false, blocker: null };
  }
  if (run.status !== 'active') return { visible: true, blocker: 'The run is over.' };
  if (choice.effects.some(e => e.t === 'gainCard' && run.loadout.includes(e.id))) return { visible: true, blocker: 'Already owned.' };
  if (choice.effects.some(e => e.t === 'gainRelic' && run.relics.includes(e.id))) return { visible: true, blocker: 'Already held.' };
  if (!canAfford(run, choiceCost(choice))) return { visible: true, blocker: 'Not enough Feathers.' };
  for (const e of choice.effects) {
    if (e.t === 'sellCard' && !run.loadout.some(id => e.curses || !isCurse(id))) return { visible: true, blocker: 'No card to sell.' };
    if (e.t === 'swapCard' && !run.loadout.some(id => !isCurse(id) && swapOptions(run, id, implemented, e.same).length)) return { visible: true, blocker: 'No card to swap.' };
    if (e.t === 'composure' && e.n < 0 && run.composure + e.n < 1) return { visible: true, blocker: 'Not enough Composure.' };
  }
  if (choice.effects.some(e => e.t === 'gainRelic' && !relicRoom(run, e.id))) {
    return { visible: true, blocker: 'Your relics are full.' };
  }
  if (choice.effects.some(e => e.t === 'gainRandomRelic')) {
    const options = relicOptions(run);
    if (!options.length) return { visible: true, blocker: 'No relic left to find.' };
    if (!options.some(id => relicRoom(run, id))) return { visible: true, blocker: 'Your relics are full.' };
  }
  const onlyComposure = choice.effects.length > 0 && choice.effects.every(e => e.t === 'composure' && e.n > 0);
  if (onlyComposure && run.composure >= run.maxComposure) return { visible: true, blocker: 'Composure is full.' };
  return { visible: true, blocker: null };
}

export interface ChoiceResult {
  run: RunState;
  /** Set when the choice asks Viktor to pick 1 of these cards next. */
  cardOffer: string[] | null;
  error: string | null;
}

/**
 * Applies a choice. `curseId` picks which curse a removal takes (defaults
 * to the first curse in the loadout; one Viktor does not own is an error).
 * `cardId` picks the card a sale takes (defaults to the first non-curse card).
 */
export function applyChoice(
  run: RunState,
  event: StoryEvent,
  choiceId: string,
  implemented: ReadonlySet<string>,
  curseId?: string,
  cardId?: string,
): ChoiceResult {
  if (run.status !== 'active') return { run, cardOffer: null, error: 'The run is over.' };
  const choice = event.choices.find(c => c.id === choiceId);
  if (!choice) return { run, cardOffer: null, error: 'No such choice.' };
  const curses = loadoutCurses(run.loadout);
  if (curseId !== undefined && choice.effects.some(e => e.t === 'removeCurse') && !curses.includes(curseId)) {
    return { run, cardOffer: null, error: 'Not a curse in your loadout.' };
  }
  const sale = choice.effects.find(e => e.t === 'sellCard');
  if (cardId !== undefined && sale && (!run.loadout.includes(cardId) || (isCurse(cardId) && !sale.curses))) {
    return { run, cardOffer: null, error: 'Pick a card you own that is not a curse.' };
  }
  const swap = choice.effects.find(e => e.t === 'swapCard');
  if (cardId !== undefined && swap && (!run.loadout.includes(cardId) || isCurse(cardId) || !swapOptions(run, cardId, implemented, swap.same).length)) {
    return { run, cardOffer: null, error: 'Pick a card you own that is not a curse.' };
  }
  const status = choiceStatus(run, choice, implemented);
  if (!status.visible) return { run, cardOffer: null, error: 'That choice is not offered.' };
  if (status.blocker) return { run, cardOffer: null, error: status.blocker };
  let state = run;
  let cardOffer: string[] | null = null;
  for (const e of choice.effects) {
    switch (e.t) {
      case 'feathers':
        state = changeFeathers(state, e.n);
        break;
      case 'composure':
        state = changeComposure(state, e.n);
        break;
      case 'gainCard':
        state = addCard(state, e.id);
        break;
      case 'gainRandomCard': {
        const options = randomCardOptions(state, e.cost, implemented);
        if (options.length) {
          const [f, next] = runRandom(state);
          state = addCard(next, options[Math.floor(f * options.length)]);
        }
        break;
      }
      case 'gainTierCard':
      case 'gainRandomCurse':
      case 'gainTimedCard': {
        const options = e.t === 'gainTierCard' ? tierCardOptions(state, e.tiers, implemented) : e.t === 'gainRandomCurse' ? curseOptions(state, implemented, e.ratings) : timedOptions(state, implemented);
        if (options.length) {
          const [f, next] = runRandom(state);
          state = addCard(next, options[Math.floor(f * options.length)]);
        }
        break;
      }
      case 'gainRandomRelic': {
        const options = relicOptions(state).filter(id => relicRoom(state, id));
        if (options.length) {
          const [f, next] = runRandom(state);
          state = addRelic(next, options[Math.floor(f * options.length)]);
        }
        break;
      }
      case 'pickCard':
        [cardOffer, state] = cardRewardOffer(state, implemented, rewardCount(state), e.costs, e.category, e.tiers);
        if (state.flags.includes(STUDY_FLAG)) state = { ...state, flags: state.flags.filter(f => f !== STUDY_FLAG) };
        break;
      case 'sellCard': {
        const target = cardId ?? state.loadout.find(id => e.curses || !isCurse(id));
        if (target) state = changeFeathers(removeCard(state, target), e.n);
        break;
      }
      case 'swapCard': {
        const target = cardId ?? state.loadout.find(id => !isCurse(id) && swapOptions(state, id, implemented, e.same).length);
        const options = target ? swapOptions(state, target, implemented, e.same) : [];
        if (target && options.length) {
          const [f, next] = runRandom(removeCard(state, target));
          state = addCard(next, options[Math.floor(f * options.length)]);
        }
        break;
      }
      case 'gainRelic':
        state = addRelic(state, e.id);
        break;
      case 'removeCurse': {
        const target = curseId ?? loadoutCurses(state.loadout)[0];
        if (target) state = removeCard(state, target);
        break;
      }
      case 'flag':
        state = setFlag(state, e.id);
        break;
    }
  }
  return { run: state, cardOffer, error: null };
}

/**
 * Picks a seeded event for a floor, never one already seen this run if
 * another is left. Floor-limited events only appear on their floors, once.
 */
export function drawEvent(run: RunState, events: readonly StoryEvent[], seen: readonly string[], floor = run.floor): [StoryEvent | null, RunState] {
  if (run.status !== 'active') return [null, run];
  // On the longer map an event's floors move up with the floors around them (towers.ts longFloor).
  const span = (e: StoryEvent): readonly [number, number] | undefined =>
    e.floors && run.longMap ? [longFloor(run.tower, e.floors[0]), longFloor(run.tower, e.floors[1])] : e.floors;
  const here = events.filter(e => { const f = span(e); return (!f || (floor >= f[0] && floor <= f[1])) && !(e.unless && run.flags.includes(e.unless)); });
  // An event with a floor range is a one-off: never drawn twice in a run.
  const allowed = here.filter(e => !(e.floors && seen.includes(e.id)));
  const fresh = allowed.filter(e => !seen.includes(e.id));
  const from = fresh.length ? fresh : allowed;
  if (!from.length) return [null, run];
  const [f, next] = runRandom(run);
  return [from[Math.floor(f * from.length)], next];
}
