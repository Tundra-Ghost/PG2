import { motionScale, prefersCalm } from '../../settings';

/** One small idle move: the Coach's sunglasses catch the light, or he bobs his head. */
export type IdleMove = 'glint' | 'bob';

/** How long each move plays at Normal speed, in ms. */
export const IDLE_MS: Record<IdleMove, number> = { glint: 600, bob: 400 };

/**
 * The next idle move: a random gap of 3 to 6 s (so it never ticks like a metronome), then a glint or a
 * bob. Gaps and moves scale with Animation Speed (Relaxed slower, Fast quicker).
 */
export function nextIdle(random: () => number, scale: number): { gap: number; move: IdleMove; ms: number } {
  const gap = (3000 + random() * 3000) * scale;
  const move: IdleMove = random() < 0.5 ? 'glint' : 'bob';
  return { gap, move, ms: IDLE_MS[move] * scale };
}

/** How long a move holds data-idle: a glint waits for its late right lens to finish. */
export function holdFor(move: IdleMove, ms: number): number {
  return move === 'glint' ? Math.round(ms * 1.15) : ms;
}

/**
 * Plays idle moves on an element: sets data-idle (the move) and --idle-ms for its CSS, then clears them.
 * Nothing plays under Reduce Motion or while the tab is hidden. Returns a stop function.
 */
export function startIdleLoop(el: HTMLElement, random: () => number = Math.random): () => void {
  let timer: number | undefined;
  const run = () => {
    const next = nextIdle(random, motionScale());
    timer = window.setTimeout(() => {
      if (document.hidden || prefersCalm()) {
        run();
        return;
      }
      el.style.setProperty('--idle-ms', `${Math.round(next.ms)}ms`);
      el.dataset.idle = next.move;
      // A glint's right lens starts 15% late (ParkMenu.module.css): hold the move until it has crossed too.
      timer = window.setTimeout(() => {
        delete el.dataset.idle;
        run();
      }, holdFor(next.move, next.ms));
    }, next.gap);
  };
  run();
  return () => {
    window.clearTimeout(timer);
    delete el.dataset.idle;
  };
}
