import type { CSSProperties } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import styles from './PuzzlePlay.module.css';

/** How many feathers burst when a puzzle is solved. */
export const FEATHER_COUNT = 12;
/** One feather's flight at Normal speed. With the stagger the burst ends inside 900 ms. */
export const FEATHER_MS = 780;
/** Each feather leaves this much after the one before. */
export const FEATHER_STAGGER_MS = 8;

/**
 * Where feather `i` of `n` flies: a fan over the "Solved" kicker, from up-left to up-right, the
 * middle ones highest. Fixed, not random, so every solve looks the same and tests can check it.
 */
export function featherPath(i: number, n: number): { dx: number; dy: number; spin: number } {
  const t = n <= 1 ? 0.5 : i / (n - 1);
  const angle = (-155 + t * 130) * (Math.PI / 180);
  const reach = 38 + (i % 3) * 12;
  return {
    dx: Math.round(Math.cos(angle) * reach),
    dy: Math.round(Math.sin(angle) * reach),
    spin: (i % 2 === 0 ? 1 : -1) * (120 + (i % 4) * 40),
  };
}

/**
 * The solved celebration (#970): a burst of pigeon feathers from the "Solved" kicker that drift
 * down and fade. Decoration only. Reduce Motion: nothing.
 */
export default function SolvedFeathers() {
  if (prefersCalm()) return null;
  const scale = motionScale();
  return (
    <span className={styles.featherBurst} aria-hidden="true" style={{ '--feather-ms': `${Math.round(FEATHER_MS * scale)}ms` } as CSSProperties}>
      {Array.from({ length: FEATHER_COUNT }, (_, i) => {
        const { dx, dy, spin } = featherPath(i, FEATHER_COUNT);
        return (
          <i
            key={i}
            className={styles.solvedFeather}
            style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--spin': `${spin}deg`, animationDelay: `${Math.round(i * FEATHER_STAGGER_MS * scale)}ms` } as CSSProperties}
          />
        );
      })}
    </span>
  );
}
