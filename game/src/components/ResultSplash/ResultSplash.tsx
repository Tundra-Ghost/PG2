import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { prefersCalm } from '../../settings';
import { playSplashSting } from '../../sound';
import styles from './ResultSplash.module.css';

export type SplashOutcome = 'win' | 'lose' | 'draw' | 'neutral';

/** How long the splash stays before the result card, in ms. A tap skips it. */
export const SPLASH_MS = 1700;

/** Feathers on a win: left edge (%), delay and fall time (ms). Fixed, so every win looks the same. */
const FEATHERS: [number, number, number][] = [
  [9, 120, 1400], [22, 0, 1550], [34, 260, 1300], [47, 80, 1500],
  [58, 330, 1350], [69, 40, 1450], [81, 200, 1550], [91, 110, 1300],
];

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

interface ResultSplashProps {
  outcome: SplashOutcome;
  /** The line under the big word, e.g. "You win by checkmate". */
  line: string;
  /** Called once, when the splash ends by itself or by a tap. */
  onDone: () => void;
}

/**
 * The end-of-match splash: one big wooden sign (Victory, Defeat or Draw) over the board for under two
 * seconds, then the result card. A tap, a click or any key skips it. With Reduce Motion it is a still
 * picture that still steps aside on its own.
 */
export default function ResultSplash({ outcome, line, onDone }: ResultSplashProps) {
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
    buttonRef.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(close, SPLASH_MS);
    const key = () => close();
    window.addEventListener('keydown', key);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`${styles.splash} ${styles[outcome]} ${calm ? styles.calm : ''}`}
      onClick={close}
      aria-label={`${WORDS[outcome]}. ${line}. Tap to continue.`}
      data-result-splash={outcome}
    >
      <span className={styles.burst} aria-hidden="true" />
      {outcome === 'win' && (
        <span className={styles.feathers} aria-hidden="true">
          {FEATHERS.map(([x, wait, fall], i) => (
            <span key={i} className={styles.feather} style={{ '--f': i, '--x': `${x}%`, '--w': `${wait}ms`, '--d': `${fall}ms` } as CSSProperties} />
          ))}
        </span>
      )}
      <span className={styles.stack} aria-hidden="true">
        <span className={styles.sign}>{WORDS[outcome]}</span>
        <span className={styles.line}>{line}</span>
      </span>
      <span className={styles.skip} aria-hidden="true">Tap to continue</span>
    </button>
  );
}
