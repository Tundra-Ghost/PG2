import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import { playSplashSting } from '../../sound';
import styles from './ResultSplash.module.css';
import { useHoldResultMoment } from '../GameStatus/resultHold';

export type SplashOutcome = 'win' | 'lose' | 'draw' | 'neutral';

/** How long the splash stays before the result card, in ms. A tap skips it. */
export const SPLASH_MS = 1700;

/**
 * Checkmate: the board dims a little and the mated King tips over for this long before the splash,
 * so the mate reads first. Scaled by Animation Speed. None with Reduce Motion.
 */
export const MATE_HOLD_MS = 600;

/** How long to hold before the splash, in ms: only after a checkmate, and never with Reduce Motion. */
export function splashHoldMs(mate: boolean, calm: boolean, scale: number): number {
  return mate && !calm ? Math.round(MATE_HOLD_MS * scale) : 0;
}

/** Feathers on a win: left edge (%), delay and fall time (ms). Fixed, so every win looks the same. */
const FEATHERS: [number, number, number][] = [
  [9, 120, 1400], [22, 0, 1550], [34, 260, 1300], [47, 80, 1500],
  [58, 330, 1350], [69, 40, 1450], [81, 200, 1550], [91, 110, 1300],
];

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta']);

function isTyping(el: Element | null): boolean {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable);
}

const WORDS: Record<SplashOutcome, string> = {
  win: 'Victory',
  lose: 'Defeat',
  draw: 'Draw',
  neutral: 'Game over',
};

/** The splash's outcome from the winner and the player's side. No side (pass and play): neutral. */
export function splashOutcome(winner: 'white' | 'black' | 'draw' | null, you: 'white' | 'black' | undefined): SplashOutcome | null {
  if (!winner) return null;
  if (winner === 'draw') return 'draw';
  if (!you) return 'neutral';
  return winner === you ? 'win' : 'lose';
}

/**
 * Whether the splash should start: only when a game we watched being played has just ended.
 * `null` means no game state yet (still loading), so a game that arrives already over never splashes.
 */
export function splashStarts(wasOver: boolean | null, isOver: boolean | null): boolean {
  return wasOver === false && isOver === true;
}

/**
 * Whether the splash (or a checkmate's hold) counts as showing in this render. The render that ends
 * the game already counts, before the splash's own state is set: the result card must never mount
 * for that one render, or its entrance (GameStatus/reveal.tsx) would count as already shown and not
 * play when the card comes back after the splash.
 */
export function splashShowing(splash: boolean, wasOver: boolean | null, isOver: boolean | null): boolean {
  return splash || splashStarts(wasOver, isOver);
}

interface ResultSplashProps {
  outcome: SplashOutcome;
  /** The line under the big word, e.g. "You win by checkmate". */
  line: string;
  /** Called once, when the splash ends by itself or by a tap. */
  onDone: () => void;
  /** The game ended in checkmate: hold a moment on the dimmed board first (splashHoldMs). */
  mate?: boolean;
}

/**
 * The end-of-match splash, after a short hold on a checkmate: a light dim over the board while the
 * mated King tips over, then the sign. Like the sign, the dim catches taps and keys from its first
 * frame (so a quick second tap never opens something underneath); one skips straight to the sign.
 */
export default function ResultSplash({ mate = false, ...props }: ResultSplashProps) {
  // Popups from the game's end wait until the splash and the card's entrance are done (resultHold.ts).
  useHoldResultMoment();
  const [hold] = useState(() => splashHoldMs(mate, prefersCalm(), motionScale()));
  const [holding, setHolding] = useState(hold > 0);
  useEffect(() => {
    if (!holding) return;
    const timer = window.setTimeout(() => setHolding(false), hold);
    const key = (e: KeyboardEvent) => {
      if (e.repeat || MODIFIER_KEYS.has(e.key) || isTyping(e.target as Element | null)) return;
      setHolding(false);
    };
    window.addEventListener('keydown', key);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', key);
    };
  }, [holding, hold]);
  return (
    <>
      {hold > 0 && <div className={styles.mateDim} style={{ '--hold': `${hold}ms` } as CSSProperties} aria-hidden="true" data-mate-hold="" onClick={() => setHolding(false)} />}
      {!holding && <SplashSign {...props} />}
    </>
  );
}

/**
 * The end-of-match splash: one big wooden sign (Victory, Defeat or Draw) over the board for under two
 * seconds, then the result card. A tap, a click or any key skips it. With Reduce Motion it is a still
 * picture that still steps aside on its own.
 */
function SplashSign({ outcome, line, onDone }: Omit<ResultSplashProps, 'mate'>) {
  const [calm] = useState(prefersCalm);
  const done = useRef(false);
  const finish = useRef(onDone);
  finish.current = onDone;
  const close = () => {
    if (done.current) return;
    done.current = true;
    finish.current();
  };
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // The sound hook: a sting for the outcome, when one is made.
    playSplashSting(outcome);
    // Take focus only when the player is not typing or inside a popup (team chat, Settings).
    const before = document.activeElement as HTMLElement | null;
    const busy = isTyping(before) || document.querySelector('[aria-modal="true"]') !== null;
    if (!busy) buttonRef.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(close, SPLASH_MS);
    const key = (e: KeyboardEvent) => {
      if (e.repeat || MODIFIER_KEYS.has(e.key) || isTyping(e.target as Element | null)) return;
      close();
    };
    window.addEventListener('keydown', key);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', key);
      // Hand focus back where it was, so the next key lands where the player expects.
      if (!busy && before && before !== document.body && before.isConnected) before.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`${styles.splash} ${styles[outcome]} ${calm ? styles.calm : ''}`}
      onClick={close}
      aria-label={`${WORDS[outcome]}. ${line}. Continue.`}
      data-result-splash={outcome}
    >
      <span className={styles.burst} aria-hidden="true" />
      {outcome === 'win' && (
        <span className={styles.feathers} aria-hidden="true">
          {FEATHERS.map(([x, wait, fall], i) => (
            <span key={i} className={styles.feather} style={{ '--f': i, '--x': `${x}%`, '--w': `${wait * motionScale()}ms`, '--d': `${fall * motionScale()}ms` } as CSSProperties} />
          ))}
        </span>
      )}
      <span className={styles.stack} aria-hidden="true">
        <span className={styles.sign}>{WORDS[outcome]}</span>
        <span className={styles.line}>{line}</span>
        {/* Under the sign, not at the screen's foot, so it never sits on a button there. */}
        <span className={styles.skip}>Continue</span>
      </span>
    </button>
  );
}
