import { useEffect, useRef, useState } from 'react';
import { motionScale, prefersCalm } from '../../settings';

/**
 * The draft screen's small beats (manager spec, 2026-12-13): a picked card presses and lifts, the
 * points meter fills, the picks count ticks, and Start match pulses once when the draft is full.
 * Each beat is under 250 ms at Normal speed (CSS reads --motion-scale); Reduce Motion: none.
 * These hooks only say *when*; DraftScreen.module.css and PointsMeter.module.css draw it.
 */

/** How long a beat's class stays on, at Normal speed (a little longer than the longest beat). */
export const BEAT_MS = 300;

/**
 * Which way a number last changed ('up' or 'down'), with a count that changes each time, for a
 * React key that replays the tick. Null before the first change, so nothing ticks on load.
 */
export function changeDirection(prev: number | null, next: number): 'up' | 'down' | null {
  if (prev === null || prev === next) return null;
  return next > prev ? 'up' : 'down';
}

export function useTick(value: number): { dir: 'up' | 'down' | null; n: number } {
  const prev = useRef<number | null>(null);
  const [tick, setTick] = useState<{ dir: 'up' | 'down' | null; n: number }>({ dir: null, n: 0 });
  useEffect(() => {
    const dir = changeDirection(prev.current, value);
    prev.current = value;
    if (dir && !prefersCalm()) setTick(t => ({ dir, n: t.n + 1 }));
  }, [value]);
  return tick;
}

/** Ids that were in `before` and are not in `after`. */
export function removedIds(before: readonly string[], after: readonly string[]): string[] {
  const now = new Set(after);
  return before.filter(id => !now.has(id));
}

/** Ids just removed from `ids` (this render's list), kept for one beat so their exit can play. */
export function useJustRemoved(ids: readonly string[]): ReadonlySet<string> {
  const prev = useRef<readonly string[] | null>(null);
  const [gone, setGone] = useState<ReadonlySet<string>>(() => new Set());
  const key = ids.join(',');
  useEffect(() => {
    const before = prev.current;
    prev.current = ids;
    const out = before && !prefersCalm() ? removedIds(before, ids) : [];
    // Nothing just removed (a pick, or one quickly after an unpick): clear any mark left over,
    // or a card re-picked within a beat would keep it.
    if (out.length === 0) {
      setGone(g => (g.size ? new Set() : g));
      return;
    }
    setGone(new Set(out));
    const timer = window.setTimeout(() => setGone(new Set()), BEAT_MS * motionScale());
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return gone;
}

/** True for one pulse after `flag` turns from false to true (never on load). */
export function useRisingPulse(flag: boolean, ms = 700): boolean {
  const prev = useRef<boolean | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const was = prev.current;
    prev.current = flag;
    if (!flag) {
      setOn(false);
      return;
    }
    if (was !== false || prefersCalm()) return;
    setOn(true);
    const timer = window.setTimeout(() => setOn(false), ms * motionScale());
    return () => window.clearTimeout(timer);
  }, [flag, ms]);
  return on;
}
