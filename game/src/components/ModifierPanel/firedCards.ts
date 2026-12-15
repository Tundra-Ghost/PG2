import type { Color } from '@pigeon-chess/game-core';
import { motionScale, prefersCalm } from '../../settings';

/** A card that just made an event, and the side it belongs to (null or unset: either side's copy). */
export interface FiredCard {
  id: string;
  color: Color | null;
}

/**
 * The cards that made the events after the first `seen` ones, each card once, in order. Two
 * triggers on the same turn blip the card once. Fewer events than `seen` (a new game, a replay
 * stepped back) fires nothing.
 */
export function firedCards(events: ReadonlyArray<{ modifierId: string; color?: Color | null }>, seen: number): FiredCard[] {
  if (events.length <= seen) return [];
  const out: FiredCard[] = [];
  const keys = new Set<string>();
  for (const event of events.slice(Math.max(0, seen))) {
    const color = event.color ?? null;
    const key = `${event.modifierId}:${color ?? ''}`;
    if (keys.has(key)) continue;
    keys.add(key);
    out.push({ id: event.modifierId, color });
  }
  return out;
}

/** Does this panel card (id and drafting side) match a fired card? */
export function cardFired(fired: readonly FiredCard[], id: string, sourceColor: Color | null | undefined): boolean {
  return fired.some(f => f.id === id && (f.color === null || !sourceColor || f.color === sourceColor));
}

/** The blip: a quick swell and glow, then back. Under 300 ms at Normal. */
export const BLIP_MS = 240;

/**
 * Plays the blip on an element, once. Nothing with Reduce Motion. Scales with Animation Speed.
 * Transform and shadow only, so nothing around it moves.
 */
export function blip(el: Element | null, glow: string, grow = 1.04): void {
  if (!el || typeof (el as HTMLElement).animate !== 'function' || prefersCalm()) return;
  (el as HTMLElement).animate(
    [
      { transform: 'scale(1)', boxShadow: `0 0 0 0 ${glow}` },
      { transform: `scale(${grow})`, boxShadow: `0 0 0 3px ${glow}`, offset: 0.35 },
      { transform: 'scale(1)', boxShadow: `0 0 0 0 transparent` },
    ],
    { duration: BLIP_MS * motionScale(), easing: 'ease-out' },
  );
}
