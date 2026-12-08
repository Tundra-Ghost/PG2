import { useEffect, useState } from 'react';
import pigeonPeck from '../../assets/park/pigeon-peck.webp';
import styles from './LoadingScreen.module.css';

interface LoadingScreenProps {
  /** The wood sign: the screen's name. */
  title?: string;
  /** One short line under the sign, e.g. "Finding that replay…". */
  line: string;
  /** Shows nothing for this long, so a quick load does not flash. */
  delay?: number;
}

/**
 * The branded wait: dusk sky, a strip of lawn, the capped pigeon pecking, a sign and a line.
 * The pigeon stands still with Reduce Motion (the game's setting or the system's).
 * The app's first paint uses a plain HTML copy of this in index.html.
 */
export default function LoadingScreen({ title = 'Pigeon Chess', line, delay = 300 }: LoadingScreenProps) {
  const [shown, setShown] = useState(delay <= 0);
  useEffect(() => {
    if (delay <= 0) return;
    const timer = window.setTimeout(() => setShown(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);
  return (
    <div className={styles.root} role="status" aria-live="polite">
      {shown && (
        <div className={styles.inner}>
          <span className={styles.bird} style={{ backgroundImage: `url(${pigeonPeck})` }} aria-hidden="true" />
          <p className={styles.title}>{title}</p>
          <p className={styles.line}>{line}</p>
        </div>
      )}
    </div>
  );
}
