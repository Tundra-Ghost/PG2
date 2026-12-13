import { useEffect, useRef, useState } from 'react';
import { masteryLevel } from '@pigeon-chess/game-core';
import { motionScale, prefersCalm } from '../../settings';

/** How long one row's bar takes to fill at Normal speed. */
export const FILL_MS = 600;
/** Each row starts this much after the one above. */
export const STAGGER_MS = 100;
/** How long the bar flashes when it passes a level. */
export const FLASH_MS = 250;

/**
 * The total XP shown (fractional, so the bar glides) `t` (0 to 1) of the way through a fill: it eases out, so it races up
 * and settles, and passes each level boundary on its way (the bar then wraps and refills).
 */
export function fillXp(fromXp: number, toXp: number, t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return fromXp + (toXp - fromXp) * (1 - (1 - k) ** 3);
}

/** Did the shown XP cross into a new Mastery level between two frames? */
export function crossedLevel(prevXp: number, xp: number): boolean {
  return masteryLevel(xp) > masteryLevel(prevXp);
}

/** Fills already shown, so coming back from "See board" does not replay a level-up. */
const played = new Set<string>();

/**
 * The win/lose splash's Card Mastery bar: the total XP to show now, counting from `fromXp` to
 * `toXp` over FILL_MS (Animation Speed scales it), starting `index` rows' stagger after the
 * splash opens; `flash` is true for FLASH_MS after it passes a level. With a `key`, a
 * fill already played shows its final value. Reduce Motion: the final
 * value at once, no flash. On the result card it starts with its row (`delayMs`, reveal.tsx) and
 * `skip` (a tap on the card) shows the final value.
 */
export function useMasteryFill(fromXp: number, toXp: number, index: number, key?: string, opts: { delayMs?: number; skip?: boolean } = {}): { xp: number; flash: boolean } {
  const { delayMs = 0, skip: skipped = false } = opts;
  const done = prefersCalm() || skipped || (key !== undefined && played.has(key));
  const [state, setState] = useState(() => ({ xp: done ? toXp : fromXp, flash: false }));
  const frame = useRef(0);
  useEffect(() => {
    const skip = prefersCalm() || skipped || fromXp >= toXp || (key !== undefined && played.has(key));
    if (key !== undefined) played.add(key);
    if (skip) {
      setState({ xp: toXp, flash: false });
      return;
    }
    const scale = motionScale();
    const delay = (delayMs + index * STAGGER_MS) * scale;
    const duration = FILL_MS * scale;
    const start = performance.now();
    let last = fromXp;
    let flashUntil = 0;
    const tick = (now: number) => {
      const t = (now - start - delay) / duration;
      const xp = t <= 0 ? fromXp : fillXp(fromXp, toXp, t);
      if (crossedLevel(last, xp)) flashUntil = now + FLASH_MS * scale;
      last = xp;
      setState({ xp, flash: now < flashUntil });
      if (t < 1 || now < flashUntil) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [fromXp, toXp, index, key, delayMs, skipped]);
  return state;
}
