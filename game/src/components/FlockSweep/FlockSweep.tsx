import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { isMatchScreen, type Screen } from '../../routes';
import { motionScale, prefersCalm } from '../../settings';
import styles from './FlockSweep.module.css';

/** Matches (online included), drafts and replays get no flock (art direction 15.5). */
const noFlock = (s: Screen) => isMatchScreen(s) || s === 'replay';

/**
 * Where each bird starts (vertical %, delay ms, size scale). Seven birds, under the phone cap of 8.
 * All in the sky: the park's lawn draws over the flock, from about 42% down on phones.
 */
const BIRDS: ReadonlyArray<readonly [number, number, number]> = [
  [12, 0, 1], [19, 40, 0.8], [26, 15, 1.1], [33, 70, 0.9], [16, 95, 0.7], [37, 30, 1], [23, 110, 0.75],
];

/** How long the sweep stays mounted: the slowest bird's delay plus its flight. */
const SWEEP_MS = 400;

export interface Sweep {
  id: number;
  /** When the screen changed (performance.now()). */
  at: number;
}

/**
 * Notes a screen change during render (no extra render of the app) and returns the sweep to
 * play, if any. Since the menu panels lift in and sink out (screen changes), the flock only
 * flies going Back to the park, where it crosses the sky under the signs and buttons. Matches,
 * closing Settings and Reduce Motion get none.
 */
export function useFlockSweep(screen: Screen): Sweep | null {
  const prev = useRef(screen);
  const sweep = useRef<Sweep | null>(null);
  if (prev.current !== screen) {
    const from = prev.current;
    prev.current = screen;
    if (flockFor(from, screen) && !prefersCalm()) {
      sweep.current = { id: (sweep.current?.id ?? 0) + 1, at: performance.now() };
    }
  }
  return screen === 'menu' ? sweep.current : null;
}

/** Whether a screen change gets the flock: only Back to the park, from a menu screen. */
export function flockFor(from: Screen, to: Screen): boolean {
  return to === 'menu' && from !== 'menu' && from !== 'settings' && !noFlock(from);
}

/**
 * A short flock of pigeons sweeps across the park's sky when the player comes back to it.
 * The park draws it under its signs and buttons (ParkMenu). It is decoration only: it never takes pointer input and never delays the new
 * screen, which renders underneath at once.
 */
export default function FlockSweep({ sweep }: { sweep: Sweep | null }) {
  return sweep ? <Flock key={sweep.id} sweep={sweep} /> : null;
}

function Flock({ sweep }: { sweep: Sweep }) {
  // A remount long after the change (another part of the screen loading) must not replay it.
  const [on, setOn] = useState(() => performance.now() - sweep.at < 150);
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setOn(false), SWEEP_MS * motionScale());
    return () => window.clearTimeout(t);
  }, [on]);

  if (!on) return null;
  return (
    <div className={styles.flock} aria-hidden="true">
      {BIRDS.map(([top, delay, k], i) => (
        <span
          key={i}
          className={styles.bird}
          style={{ top: `${top}%`, animationDelay: `${delay * motionScale()}ms`, '--k': k } as CSSProperties}
        >
          <svg viewBox="0 0 15 10" shapeRendering="crispEdges">
            <g className={styles.up}>
              <path fill="#1b2433" d="M6 0h1v1h-1zM7 0h1v1h-1zM5 1h1v1h-1zM8 1h1v1h-1zM4 2h1v1h-1zM8 2h1v1h-1zM3 3h1v1h-1zM8 3h1v1h-1zM11 3h1v1h-1zM12 3h1v1h-1zM2 4h1v1h-1zM8 4h1v1h-1zM10 4h1v1h-1zM13 4h1v1h-1zM0 5h1v1h-1zM1 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM12 5h1v1h-1zM13 5h1v1h-1zM0 6h1v1h-1zM13 6h1v1h-1zM1 7h1v1h-1zM2 7h1v1h-1zM12 7h1v1h-1zM3 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM7 8h1v1h-1zM8 8h1v1h-1zM9 8h1v1h-1zM10 8h1v1h-1zM11 8h1v1h-1z" />
              <path fill="#c9d0dc" d="M6 1h1v1h-1zM7 1h1v1h-1zM5 2h1v1h-1zM6 2h1v1h-1zM7 2h1v1h-1zM4 3h1v1h-1zM5 3h1v1h-1zM6 3h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1z" />
              <path fill="#8a94a6" d="M7 3h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM11 4h1v1h-1zM12 4h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM11 5h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM9 6h1v1h-1zM10 6h1v1h-1zM11 6h1v1h-1zM12 6h1v1h-1zM3 7h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1z" />
              <path fill="#e0a040" d="M14 5h1v1h-1z" />
            </g>
            <g className={styles.down}>
              <path fill="#1b2433" d="M11 2h1v1h-1zM12 2h1v1h-1zM10 3h1v1h-1zM13 3h1v1h-1zM0 4h1v1h-1zM1 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM6 4h1v1h-1zM7 4h1v1h-1zM8 4h1v1h-1zM9 4h1v1h-1zM12 4h1v1h-1zM13 4h1v1h-1zM0 5h1v1h-1zM13 5h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM12 6h1v1h-1zM2 7h1v1h-1zM7 7h1v1h-1zM8 7h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1zM3 8h1v1h-1zM6 8h1v1h-1zM4 9h1v1h-1zM5 9h1v1h-1z" />
              <path fill="#8a94a6" d="M11 3h1v1h-1zM12 3h1v1h-1zM10 4h1v1h-1zM11 4h1v1h-1zM1 5h1v1h-1zM2 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM6 5h1v1h-1zM7 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM11 5h1v1h-1zM12 5h1v1h-1zM7 6h1v1h-1zM8 6h1v1h-1zM9 6h1v1h-1zM10 6h1v1h-1zM11 6h1v1h-1z" />
              <path fill="#e0a040" d="M14 4h1v1h-1z" />
              <path fill="#c9d0dc" d="M3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM3 7h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1z" />
            </g>
          </svg>
        </span>
      ))}
    </div>
  );
}
