import type { Seat } from '../engine/types';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { SEAT_TEAMS, TWO_VS_ONE_ORDER } from '../engine/seats';
import { getValidOptions, pickBlocker, pickTwoVsOneBotCard, type DraftRuleOptions } from './rules';

/**
 * The 2v1 draft (#256, docs/modes/2v1.md, Drafting). Three seats pick in turn
 * order: A, Bot, B, Bot, until all are done. Friends use the normal caps; the
 * bot has a bigger budget. A shared card goes to one seat only; match
 * conflicts are checked across all three seats; own conflicts per seat.
 * Only cards on the 2v1-ready list are offered, never banned ones.
 */
export interface TeamDraft {
  picks: Record<Seat, string[]>;
  done: Record<Seat, boolean>;
  /** Index in the 2v1 order of the seat to pick, or null once every seat is done. */
  turn: number | null;
}

export type TeamDraftResult = { ok: true; draft: TeamDraft } | { ok: false; error: string };

const ORDER = TWO_VS_ONE_ORDER;
const SEATS: readonly Seat[] = ['A', 'B', 'bot'];

function implementedIds(): Set<string> {
  return new Set(modifierRegistry.getAll().map(def => def.id));
}

/** Every other seat's picks: the partner's count for shared cards and match conflicts too. */
function othersPicks(draft: TeamDraft, seat: Seat): string[] {
  return SEATS.filter(s => s !== seat).flatMap(s => draft.picks[s]);
}

/** The other team's picks: the partner never counts as an opponent. */
function opponentsPicks(draft: TeamDraft, seat: Seat): string[] {
  return SEATS.filter(s => SEAT_TEAMS[s] !== SEAT_TEAMS[seat]).flatMap(s => draft.picks[s]);
}

function rulesFor(draft: TeamDraft, seat: Seat, ready?: readonly string[]): DraftRuleOptions {
  return {
    online: true,
    forBot: seat === 'bot',
    twoVsOneSeat: seat,
    opponentIds: opponentsPicks(draft, seat),
    ...(ready ? { twoVsOneReady: ready } : {}),
  };
}

/** The cards a seat may pick now. */
export function teamDraftOptions(draft: TeamDraft, seat: Seat, ready?: readonly string[]) {
  return getValidOptions(draft.picks[seat], othersPicks(draft, seat), implementedIds(), rulesFor(draft, seat, ready));
}

/** The seat whose pick it is, or null when the draft is over. */
export function teamDraftSeat(draft: TeamDraft): Seat | null {
  return draft.turn === null ? null : ORDER[draft.turn];
}

/** Marks seats with no legal pick as done and moves the turn to the next seat in order that is not. */
function settle(draft: TeamDraft, from: number, ready?: readonly string[]): TeamDraft {
  const done = { ...draft.done };
  for (const seat of SEATS) {
    if (!done[seat] && teamDraftOptions(draft, seat, ready).length === 0) done[seat] = true;
  }
  let turn: number | null = null;
  for (let step = 0; step < ORDER.length; step++) {
    const index = (from + step) % ORDER.length;
    if (!done[ORDER[index]]) {
      turn = index;
      break;
    }
  }
  return { ...draft, done, turn };
}

export function createTeamDraft(ready?: readonly string[]): TeamDraft {
  return settle({ picks: { A: [], B: [], bot: [] }, done: { A: false, B: false, bot: false }, turn: 0 }, 0, ready);
}

export function teamDraftPick(draft: TeamDraft, seat: Seat, modifierId: string, ready?: readonly string[]): TeamDraftResult {
  if (teamDraftSeat(draft) !== seat) return { ok: false, error: 'Not your pick.' };
  const card = ALL_MODIFIERS.find(c => c.id === modifierId);
  if (!card) return { ok: false, error: 'Unknown modifier.' };
  const blocker = pickBlocker(card, draft.picks[seat], othersPicks(draft, seat), implementedIds(), 'Another seat', rulesFor(draft, seat, ready));
  if (blocker) return { ok: false, error: blocker };
  const picks = { ...draft.picks, [seat]: [...draft.picks[seat], modifierId] };
  return { ok: true, draft: settle({ ...draft, picks }, draft.turn! + 1, ready) };
}

/** A seat stops picking. The others go on until they are done too. */
export function teamDraftFinish(draft: TeamDraft, seat: Seat, ready?: readonly string[]): TeamDraftResult {
  if (draft.done[seat]) return { ok: false, error: 'Your draft is already done.' };
  const done = { ...draft.done, [seat]: true };
  const from = teamDraftSeat(draft) === seat ? draft.turn! + 1 : draft.turn ?? 0;
  return { ok: true, draft: settle({ ...draft, done }, from, ready) };
}

/** The bot's picks: a seeded random legal card on each of its turns (weighted by TWO_VS_ONE_BOT_PICK_WEIGHTS), until a friend is to pick or the draft ends. */
export function playBotDraftTurns(draft: TeamDraft, random: () => number, ready?: readonly string[]): TeamDraft {
  let current = draft;
  while (teamDraftSeat(current) === 'bot') {
    const card = pickTwoVsOneBotCard(getValidOptions(current.picks.bot, othersPicks(current, 'bot'), implementedIds(), rulesFor(current, 'bot', ready)), random);
    if (!card) {
      current = settle({ ...current, done: { ...current.done, bot: true } }, current.turn! + 1, ready);
      continue;
    }
    current = settle({ ...current, picks: { ...current.picks, bot: [...current.picks.bot, card.id] } }, current.turn! + 1, ready);
  }
  return current;
}

export function isTeamDraftComplete(draft: TeamDraft): boolean {
  return draft.turn === null;
}
