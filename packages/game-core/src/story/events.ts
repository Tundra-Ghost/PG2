import { ALL_MODIFIERS } from '../modifiers/data';
import {
  addCard,
  addRelic,
  canAfford,
  changeComposure,
  changeFeathers,
  isCurse,
  loadoutCurses,
  MAX_RELICS,
  removeCard,
  runRandom,
  setFlag,
  type RunState,
} from './run';
import { towerPool } from './pools';
import { cardRewardOffer } from './roost';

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
  /** Pick 1 of 3 cards, like a match reward. */
  | { t: 'pickCard' }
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

/**
 * Whether a choice is shown and why it is greyed out. A choice that would
 * give an unbuilt card is hidden, so no event ever offers one.
 */
export function choiceStatus(run: RunState, choice: EventChoice, implemented: ReadonlySet<string>): { visible: boolean; blocker: string | null } {
  if (!conditionHolds(run, choice.condition)) return { visible: false, blocker: null };
  for (const e of choice.effects) {
    if (e.t === 'gainCard' && !implemented.has(e.id)) return { visible: false, blocker: null };
  }
  if (!canAfford(run, choiceCost(choice))) return { visible: true, blocker: 'Not enough Feathers.' };
  if (choice.effects.some(e => e.t === 'gainRelic') && run.relics.length >= MAX_RELICS) {
    return { visible: true, blocker: 'Your relics are full.' };
  }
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
 * to the first curse in the loadout).
 */
export function applyChoice(
  run: RunState,
  event: StoryEvent,
  choiceId: string,
  implemented: ReadonlySet<string>,
  curseId?: string,
): ChoiceResult {
  const choice = event.choices.find(c => c.id === choiceId);
  if (!choice) return { run, cardOffer: null, error: 'No such choice.' };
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
        const pool = towerPool(state.tower);
        const options = pool.cards.filter(id => implemented.has(id) && !isCurse(id) && !state.loadout.includes(id)
          && !pool.eventsOnly.includes(id) && CARDS.get(id)?.cost === e.cost);
        if (options.length) {
          const [f, next] = runRandom(state);
          state = addCard(next, options[Math.floor(f * options.length)]);
        }
        break;
      }
      case 'pickCard':
        [cardOffer, state] = cardRewardOffer(state, implemented);
        break;
      case 'gainRelic':
        state = addRelic(state, e.id);
        break;
      case 'removeCurse': {
        const target = curseId && isCurse(curseId) && state.loadout.includes(curseId) ? curseId : loadoutCurses(state.loadout)[0];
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
  const here = events.filter(e => !e.floors || (floor >= e.floors[0] && floor <= e.floors[1]));
  // An event with a floor range is a one-off: never drawn twice in a run.
  const allowed = here.filter(e => !(e.floors && seen.includes(e.id)));
  const fresh = allowed.filter(e => !seen.includes(e.id));
  const from = fresh.length ? fresh : allowed;
  if (!from.length) return [null, run];
  const [f, next] = runRandom(run);
  return [from[Math.floor(f * from.length)], next];
}
