import { useEffect, useState } from 'react';
import pigeonPeck from '../../assets/park/pigeon-peck.webp';
import styles from './LoadingScreen.module.css';
import { playClick } from '../../sound';

interface LoadingScreenProps {
  /** The wood sign: the screen's name. */
  title?: string;
  /** One short line under the sign, e.g. "Finding that replay…". */
  line: string;
  /** Shows nothing for this long, so a quick load does not flash. */
  delay?: number;
  /** A way out when the wait depends on the server. */
  onBack?: () => void;
}

/**
 * The branded wait: dusk sky, a strip of lawn, the capped pigeon pecking, a sign and a line.
 * The pigeon stands still with Reduce Motion (the game's setting or the system's).
 * The app's first paint uses a plain HTML copy of this in index.html.
 */
export default function LoadingScreen({ title = 'Pigeon Chess', line, delay = 300, onBack }: LoadingScreenProps) {
  const [shown, setShown] = useState(delay <= 0);
  useEffect(() => {
    if (delay <= 0) return;
    const timer = window.setTimeout(() => setShown(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);
  return (
    <div className={styles.root} data-hidden={shown ? undefined : ''} data-loading-screen="">
      {shown && onBack && (
        <button type="button" className={`park-plank park-back ${styles.back}`} onClick={() => { playClick(); onBack(); }}>
          &lt;- Back
        </button>
      )}
      {/* The live region is always there, and holds only the sign and line (not Back), so a
          screen reader reads just those when they appear. */}
      <div className={styles.inner} role="status">
        {shown && (
          <>
            <span className={styles.bird} style={{ backgroundImage: `url(${pigeonPeck})` }} aria-hidden="true" />
            <p className={styles.title}>{title}</p>
            <p className={styles.line}>{line}</p>
          </>
        )}
      </div>
    </div>
  );
}
