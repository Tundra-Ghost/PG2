import { useEffect, useState } from 'react';
import portrait from '../../assets/menu/pigeon.webp';
import { prefersCalm } from '../../settings';
import { playSynth } from '../../sfx';
import styles from './Coach.module.css';

/** True on touch screens, where "hold" replaces "hover". */
export function useTouch(): boolean {
  const [touch, setTouch] = useState(() => window.matchMedia?.('(hover: none)').matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.('(hover: none)');
    if (!query) return;
    const update = () => setTouch(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return touch;
}

/** The Pigeon coos once for each new line. The words always show as text (design section 2). */
export function useCoo(line: string | null): void {
  useEffect(() => {
    if (line) playSynth('coo');
  }, [line]);
}

/**
 * The coach's portrait: Pigeon, Street Theory Grandmaster. A small idle bob,
 * a hop on praise. Still with Reduce Motion.
 */
export function CoachPortrait({ hop = false, size = 48 }: { hop?: boolean; size?: number }) {
  const calm = prefersCalm();
  return (
    <span className={`${styles.portrait} ${calm ? '' : hop ? styles.hop : styles.bob}`} style={{ width: size, height: size }} aria-hidden="true">
      <img src={portrait} alt="" width={size} height={size} />
    </span>
  );
}

/**
 * One coach line: "Coo." then the words. Every line is real text, so screen
 * readers read it (section 7.3). The text fades in, or shows at once with
 * Reduce Motion.
 */
export function CoachLine({ text, id }: { text: string; id?: string }) {
  return (
    <p className={`${styles.line} ${prefersCalm() ? '' : styles.fadeIn}`} key={text} id={id}>
      <span className={styles.coo}>Coo.</span> {text}
    </p>
  );
}
