import type { Color } from '../engine/types';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { getValidOptions, pickBlocker, pickRandomLegal, type DraftRuleOptions } from './rules';

/**
 * Two-player draft for online rooms (TDD P1-03). The server owns this state
 * and runs every pick through the same rules as the local draft.
 * White picks first, then sides alternate. A side that is done (by choice,
 * or because no legal pick is left) is skipped.
 */
export interface OnlineDraft {
  picks: Record<Color, string[]>;
  done: Record<Color, boolean>;
  /** Whose pick it is, or null once both sides are done. */
  turn: Color | null;
  /** Sides that chose Random: the server picks for them on each of their turns. Missing in older saves. */
  random?: Partial<Record<Color, boolean>>;
  /** A Ranked room: cards kept out of Ranked are not offered. Missing in older saves (casual rules). */
  ranked?: boolean;
}

export type DraftResult = { ok: true; draft: OnlineDraft } | { ok: false; error: string };

const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');

function implementedIds(): Set<string> {
  return new Set(modifierRegistry.getAll().map(def => def.id));
}

/** The draft rules for this room: online, and Ranked when the room is ranked. */
export function onlineRules(draft: OnlineDraft): DraftRuleOptions {
  // Casual rooms have the capture streak on; Ranked has it off.
  return draft.ranked ? { online: true, ranked: true } : { online: true, streakOn: true };
}

function canPick(draft: OnlineDraft, color: Color): boolean {
  return !draft.done[color] && getValidOptions(draft.picks[color], draft.picks[other(color)], implementedIds(), onlineRules(draft)).length > 0;
}

/** Marks sides with no legal pick left as done and works out whose turn it is. */
function settle(draft: OnlineDraft, next: Color): OnlineDraft {
  const done = {
    white: draft.done.white || !canPick(draft, 'white'),
    black: draft.done.black || !canPick(draft, 'black'),
  };
  const turn = !done[next] ? next : !done[other(next)] ? other(next) : null;
  return { ...draft, done, turn };
}

export function createOnlineDraft(opts: { ranked?: boolean } = {}): OnlineDraft {
  return settle({ picks: { white: [], black: [] }, done: { white: false, black: false }, turn: 'white', ...(opts.ranked ? { ranked: true } : {}) }, 'white');
}

export function draftPick(draft: OnlineDraft, color: Color, modifierId: string): DraftResult {
  if (draft.turn !== color) return { ok: false, error: 'Not your pick.' };
  const card = ALL_MODIFIERS.find(c => c.id === modifierId);
  if (!card) return { ok: false, error: 'Unknown modifier.' };
  const blocker = pickBlocker(card, draft.picks[color], draft.picks[other(color)], implementedIds(), 'Your opponent', onlineRules(draft));
  if (blocker) return { ok: false, error: blocker };
  const picks = { ...draft.picks, [color]: [...draft.picks[color], modifierId] };
  return { ok: true, draft: settle({ ...draft, picks }, other(color)) };
}

/** A side stops picking. The other side keeps picking until it is done too. */
export function draftFinish(draft: OnlineDraft, color: Color): DraftResult {
  if (draft.done[color]) return { ok: false, error: 'Your draft is already done.' };
  const done = { ...draft.done, [color]: true };
  return { ok: true, draft: settle({ ...draft, done }, other(color)) };
}

/**
 * A side hands its picks to chance. From now on every one of its turns is a
 * random legal pick, until no pick is left. Picks it already made stay.
 */
export function draftRandom(draft: OnlineDraft, color: Color, random: () => number): DraftResult {
  if (draft.done[color]) return { ok: false, error: 'Your draft is already done.' };
  if (draft.random?.[color]) return { ok: false, error: 'Random is already on.' };
  return { ok: true, draft: playRandomTurns({ ...draft, random: { ...draft.random, [color]: true } }, random) };
}

/** Makes the picks for every Random side whose turn it is, until a person's turn or the end. */
export function playRandomTurns(draft: OnlineDraft, random: () => number): OnlineDraft {
  let current = draft;
  while (current.turn !== null && current.random?.[current.turn]) {
    const color = current.turn;
    const card = pickRandomLegal(current.picks[color], current.picks[other(color)], implementedIds(), random, onlineRules(current));
    if (!card) {
      current = settle({ ...current, done: { ...current.done, [color]: true } }, other(color));
      continue;
    }
    const picks = { ...current.picks, [color]: [...current.picks[color], card.id] };
    current = settle({ ...current, picks }, other(color));
  }
  return current;
}

export function isDraftComplete(draft: OnlineDraft): boolean {
  return draft.turn === null;
}
