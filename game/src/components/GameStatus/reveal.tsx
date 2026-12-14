import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import styles from './GameStatus.module.css';

/**
 * The result card's entrance (manager spec, 2026-12-13), in ms at Normal speed: the title lands,
 * the ELO change counts up, then the Card Mastery rows rise in turn and their bars fill, then the
 * rest. All of it ends by REVEAL_MS. Animation Speed scales it; a tap skips to the end; Reduce
 * Motion shows it all at once. CSS reads the same numbers (GameStatus.module.css, data-reveal).
 */
export const REVEAL = {
  /** The title (emoji, headline, line) lands. */
  titleMs: 260,
  /** The ELO line fades in, then its numbers count up. */
  eloAt: 200,
  eloCountMs: 400,
  /** The "Card Mastery" heading rises in; each row this much after the one above. Each bar fills with its row. */
  rowsAt: 300,
  rowStaggerMs: 100,
  /** Everything else (buttons, links, the review) fades in. */
  restAt: 900,
} as const;

/** When the whole entrance is over at Normal speed: the last of three rows' fills (600 ms). */
export const REVEAL_MS = 1200;

interface RevealState {
  /** True while the entrance plays (never under Reduce Motion). */
  on: boolean;
  /** The player tapped to skip, or it ended: show final values. */
  skipped: boolean;
}

const RevealContext = createContext<RevealState>({ on: false, skipped: true });

export const RevealProvider = RevealContext.Provider;

/** The entrance's state, for counters and bar fills inside the card. */
export function useRevealState(): RevealState {
  return useContext(RevealContext);
}

/** Games whose card has already made its entrance: coming back from See board shows it at once. */
const shown = new Set<string>();

/**
 * The card's entrance: on until REVEAL_MS (scaled) or a tap. `skip` ends it at once. Under
 * Reduce Motion, or for a game (`key`) whose card already played it, it never starts.
 */
export function useReveal(key?: string): RevealState & { skip: () => void } {
  const [off] = useState(() => prefersCalm() || (key !== undefined && shown.has(key)));
  const [skipped, setSkipped] = useState(off);
  useEffect(() => {
    if (key !== undefined) shown.add(key);
    if (off) return;
    const timer = window.setTimeout(() => setSkipped(true), REVEAL_MS * motionScale());
    return () => window.clearTimeout(timer);
  }, [off, key]);
  return { on: !off, skipped, skip: () => setSkipped(true) };
}

/**
 * The tap that skips the entrance must not also press what it reveals (Graphic artist 2,
 * 2026-12-14): pointerdown skips and shows the buttons, then the same tap's click would land on
 * "New game". This eats that one click before anything sees it. Call it from that pointerdown.
 * A held press keeps the guard until it lifts; then the click gets `maxMs` to arrive. A cancelled
 * press (a scroll) sends no click, so the guard ends there, as it does at the next pointerdown, and
 * a later, real click is never eaten. Returns a function that removes it early.
 */
export function swallowNextClick(target: EventTarget = window, maxMs = 500): () => void {
  // Capture on window: runs before React and every element's own handler.
  const capture = { capture: true };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const eat = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    end();
  };
  const lifted = () => {
    clearTimeout(timer);
    timer = setTimeout(end, maxMs);
  };
  function end() {
    clearTimeout(timer);
    target.removeEventListener('click', eat, capture);
    target.removeEventListener('pointerup', lifted, capture);
    target.removeEventListener('pointercancel', end, capture);
    target.removeEventListener('pointerdown', end, capture);
  }
  target.addEventListener('click', eat, capture);
  target.addEventListener('pointerup', lifted, capture);
  target.addEventListener('pointercancel', end, capture);
  // Called from React's handler, so this pointerdown has already passed window: only the next tap's ends it.
  target.addEventListener('pointerdown', end, capture);
  return end;
}

/** The numbers in an ELO line ("Ranked game: +12 ELO. Now 1512."), each shown `k` (0 to 1) of the way from where it started. */
export function countedText(text: string, k: number): string {
  // "ELO" or "Elo": the word is kept as written.
  const change = text.match(/([+-]?\d+) (elo)\b/i);
  if (!change) return text;
  const delta = Number(change[1]);
  const ease = 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
  const shown = Math.round(delta * ease);
  let out = text.replace(change[0], `${delta > 0 ? '+' : ''}${shown} ${change[2]}`);
  const now = text.match(/Now (\d+)/);
  if (now) out = out.replace(now[0], `Now ${Math.round(Number(now[1]) - delta + delta * ease)}`);
  return out;
}

/**
 * The ELO line on the result card: its change counts up from 0 (and the new rating with it)
 * during the entrance. Screen readers hear the final text once; the counting copy is hidden from them.
 */
export function EloLine({ text }: { text: string }) {
  const { on, skipped } = useRevealState();
  const counts = on && !skipped && /\d+ elo\b/i.test(text);
  const [k, setK] = useState(counts ? 0 : 1);
  const frame = useRef(0);
  useEffect(() => {
    if (!counts) {
      setK(1);
      return;
    }
    const scale = motionScale();
    const start = performance.now() + REVEAL.eloAt * scale;
    const tick = (now: number) => {
      const t = (now - start) / (REVEAL.eloCountMs * scale);
      setK(Math.max(0, Math.min(1, t)));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [counts, text]);
  return (
    <div className={`${styles.overlaySub} ${styles.revealElo}`} role="status">
      <span className={styles.srOnly}>{text}</span>
      <span aria-hidden="true">{k >= 1 ? text : countedText(text, k)}</span>
    </div>
  );
}
