import type { Color } from '@pigeon-chess/game-core';
import { motionScale, prefersCalm } from '../../settings';

/** The parts of a game state the blips read. */
export interface EventsView {
  id: string;
  eventHistory: ReadonlyArray<{ id: string; modifierId: string; color?: Color | null; seat?: string }>;
  activeModifiers: ReadonlyArray<{ id: string }>;
}

/** A card that just made an event: its id, side and 2v1 seat (null: not known, matches either). */
export interface FiredCard {
  id: string;
  color: Color | null;
  seat: string | null;
}

/** Where the viewer last looked: the game, and its newest event (null: none yet). */
export interface EventMark {
  game: string;
  event: string | null;
}

export function eventMark(state: EventsView): EventMark {
  return { game: state.id, event: state.eventHistory[state.eventHistory.length - 1]?.id ?? null };
}

/**
 * The cards in play that made events since `mark`, each card once, in order. Two triggers on one
 * turn blip a card once. Events with no card in play (Gerald, Boons, Napkins, the engine's own
 * turn skips) fire nothing. A different game (new, loaded, a lesson board) or a mark that is gone
 * (an undo) fires nothing either.
 */
export function firedSince(state: EventsView, mark: EventMark): FiredCard[] {
  if (state.id !== mark.game) return [];
  const events = state.eventHistory;
  let start = 0;
  if (mark.event !== null) {
    let at = -1;
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i].id === mark.event) {
        at = i;
        break;
      }
    }
    if (at < 0) return [];
    start = at + 1;
  }
  const inPlay = new Set(state.activeModifiers.map(m => m.id));
  const out: FiredCard[] = [];
  const keys = new Set<string>();
  for (const event of events.slice(start)) {
    if (!inPlay.has(event.modifierId)) continue;
    const color = event.color ?? null;
    const seat = event.seat ?? null;
    const key = `${event.modifierId}:${color ?? ''}:${seat ?? ''}`;
    if (keys.has(key)) continue;
    keys.add(key);
    out.push({ id: event.modifierId, color, seat });
  }
  return out;
}

/**
 * The newest event made by a card in play, as a mark with its place in the history, for the phone
 * Modifiers tab: it blips when this moves forward in the same game.
 */
export function latestCardEvent(state: EventsView): { game: string; event: string | null; index: number } {
  const inPlay = new Set(state.activeModifiers.map(m => m.id));
  for (let i = state.eventHistory.length - 1; i >= 0; i--) {
    if (inPlay.has(state.eventHistory[i].modifierId)) return { game: state.id, event: state.eventHistory[i].id, index: i };
  }
  return { game: state.id, event: null, index: -1 };
}

/** Does this panel card (id, drafting side and seat) match a fired card? */
export function cardFired(fired: readonly FiredCard[], card: { id: string; sourceColor?: Color | null; sourceSeat?: string }): boolean {
  return fired.some(
    f => f.id === card.id
      && (f.color === null || !card.sourceColor || f.color === card.sourceColor)
      && (f.seat === null || !card.sourceSeat || f.seat === card.sourceSeat),
  );
}

/** The blip: a quick swell and glow, then back. Under 300 ms at Normal. */
export const BLIP_MS = 240;

/**
 * Plays the blip on an element, once. Nothing with Reduce Motion. Scales with Animation Speed.
 * Transform and shadow only, so nothing around it moves. `inset` keeps the glow inside the
 * element, for rows in a scrolling list that would clip it.
 */
export function blip(el: Element | null, glow: string, grow = 1.04, inset = false): void {
  if (!el || typeof (el as HTMLElement).animate !== 'function' || prefersCalm()) return;
  const ring = (px: number, color: string) => `${inset ? 'inset ' : ''}0 0 0 ${px}px ${color}`;
  (el as HTMLElement).animate(
    [
      { transform: 'scale(1)', boxShadow: ring(0, glow) },
      { transform: `scale(${grow})`, boxShadow: ring(inset ? 2 : 3, glow), offset: 0.35 },
      { transform: 'scale(1)', boxShadow: ring(0, 'transparent') },
    ],
    { duration: BLIP_MS * motionScale(), easing: 'ease-out' },
  );
}
