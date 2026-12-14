import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import { screenChanging, screenSettled } from '../../screenTransition';

/**
 * Story map motion after a floor is cleared (all five map looks):
 * - the "You are here" marker hops from the node Viktor left to the one he cleared (HOP_MS);
 * - the cleared node's tick lands with a small stamp as the marker lands (STAMP_MS);
 * - the newly open paths ink in after the landing, one after another (INK_MS, INK_STAGGER_MS).
 * About 840 ms at Normal with three open paths; Animation Speed scales it all. A tap or key on
 * the map skips to the end. Reduce Motion: the final state at once.
 * Opening the map without a new floor cleared only inks the open paths in.
 */
export const HOP_MS = 360;
export const STAMP_DELAY_MS = 300;
export const STAMP_MS = 240;
/** On an arrival the paths wait for the marker to land. */
export const INK_AFTER_HOP_MS = 300;
export const INK_MS = 420;
export const INK_STAGGER_MS = 60;

/** The map's starting point, as TowerMap's START. */
const START = 'start';

/** The last place each run's map was shown standing on, so a new one can hop from there. Lives for the page. */
const shownAt = new Map<string, string>();

/**
 * Where the marker hops from: the spot this run's map last showed, when it differs from now.
 * Null when the map was not shown yet on this page (a reload) or nothing moved.
 */
export function hopFrom(memory: ReadonlyMap<string, string>, run: string, at: string | null): string | null {
  const last = memory.get(run);
  const now = at ?? START;
  return last !== undefined && last !== now ? last : null;
}

/** How long the whole motion runs at Normal speed, in ms. */
export function mapMotionMs(arriving: boolean, inks: number): number {
  const ink = inks > 0 ? (arriving ? INK_AFTER_HOP_MS : 0) + (inks - 1) * INK_STAGGER_MS + INK_MS : 0;
  return Math.max(ink, arriving ? Math.max(HOP_MS, STAMP_DELAY_MS + STAMP_MS) : 0);
}

export interface MapMotion {
  /** Anything still moving; false once done, skipped, or with Reduce Motion. */
  live: boolean;
  /** The node (or 'start') the marker hops from while live, else null. */
  from: string | null;
  /** Inline timing for the i-th newly open path. */
  ink: (i: number) => CSSProperties;
  /** The marker's offset from where it lands to where it starts, as CSS variables. */
  hop: (dx: number, dy: number) => CSSProperties;
  /** For the tick's stamp: held at its start while the screen change still plays. */
  play: CSSProperties;
}

interface Phase {
  key: string;
  from: string | null;
  live: boolean;
  /** Held at the start pose until the screen change into the map has finished. */
  held: boolean;
}

/**
 * The map motion for one run. `run` names the run (its seed), `at` is where Viktor stands,
 * `inks` how many paths are newly open. `root` is the map, where a tap (a click, so starting
 * a scroll on a phone does not count) or a key skips.
 */
export function useMapMotion(root: RefObject<HTMLElement | null>, run: string, at: string | null, inks: number): MapMotion {
  const key = `${run}:${at ?? START}`;
  const make = (): Phase => ({ key, from: hopFrom(shownAt, run, at), live: !prefersCalm(), held: screenChanging() });
  const [phase, setPhase] = useState<Phase>(make);
  // A new step while the map stays open: start again from where it stood.
  let current = phase;
  if (phase.key !== key) {
    current = make();
    setPhase(current);
  }
  const arriving = current.from !== null;

  useEffect(() => {
    shownAt.set(run, at ?? START);
  }, [run, at]);

  const live = current.live;
  const held = current.held;
  useEffect(() => {
    if (!live || !held) return;
    let on = true;
    void screenSettled().then(() => on && setPhase(p => (p.key === key ? { ...p, held: false } : p)));
    return () => {
      on = false;
    };
  }, [key, live, held]);

  useEffect(() => {
    if (!live) return;
    const end = () => setPhase(p => (p.key === key ? { ...p, live: false } : p));
    // The clock starts once the screen change is over; a tap still skips while it plays.
    const timer = held ? 0 : window.setTimeout(end, mapMotionMs(arriving, inks) * motionScale() + 50);
    const el = root.current;
    el?.addEventListener('click', end, true);
    el?.addEventListener('keydown', end, true);
    return () => {
      window.clearTimeout(timer);
      el?.removeEventListener('click', end, true);
      el?.removeEventListener('keydown', end, true);
    };
    // inks only sets the length; a redraw with the same step must not restart the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, live, held, arriving, root]);

  const scale = motionScale();
  const play: CSSProperties = { animationPlayState: held ? 'paused' : 'running' };
  return {
    play,
    live,
    from: live ? current.from : null,
    ink: i => ({
      animationDelay: `${Math.round(((arriving ? INK_AFTER_HOP_MS : 0) + i * INK_STAGGER_MS) * scale)}ms`,
      animationDuration: `${Math.round(INK_MS * scale)}ms`,
      ...play,
    }),
    hop: (dx, dy) => ({ '--hop-x': `${Math.round(dx)}px`, '--hop-y': `${Math.round(dy)}px`, ...play }) as CSSProperties,
  };
}
