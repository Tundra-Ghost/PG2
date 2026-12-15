import { useEffect, useState, type CSSProperties } from 'react';
import pigeonPeck from '../../assets/park/pigeon-peck.webp';
import styles from './LoadingScreen.module.css';
import { BackButton } from '../ParkUI/ParkUI';
import { playClick } from '../../sound';
import { WakingNote } from '../LoadState/LoadState';

interface LoadingScreenProps {
  /** The wood sign: the screen's name. */
  title?: string;
  /** One short line under the sign, e.g. "Finding that replay…". */
  line: string;
  /** Shows nothing for this long, so a quick load does not flash. */
  delay?: number;
  /** A way out when the wait depends on the server. */
  onBack?: () => void;
  /** Waits on the game server: after a few seconds, says it may be waking. */
  server?: boolean;
}

/**
 * The branded wait: dusk sky, a strip of lawn, the capped pigeon pecking, a sign and a line.
 * The pigeon stands still with Reduce Motion (the game's setting or the system's).
 * The app's first paint uses a plain HTML copy of this in index.html.
 */
export default function LoadingScreen({ title = 'Pigeon Chess', line, delay = 300, onBack, server = false }: LoadingScreenProps) {
  const [shown, setShown] = useState(delay <= 0);
  useEffect(() => {
    if (delay <= 0) return;
    const timer = window.setTimeout(() => setShown(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);
  return (
    <div className={styles.root} data-hidden={shown ? undefined : ''} data-loading-screen="">
      {shown && onBack && (
        <BackButton className={styles.back} onClick={() => { playClick(); onBack(); }} />
      )}
      <div className={styles.inner}>
        {/* The live region is always there, and holds only the sign and line (not Back), so a
            screen reader reads just those when they appear. */}
        <div className={styles.sign} role="status">
          {shown && (
            <>
              <span className={styles.bird} style={{ '--peck': `url(${pigeonPeck})` } as CSSProperties} aria-hidden="true" />
              <p className={styles.title}>{title}</p>
              <p className={styles.line}>{line}</p>
            </>
          )}
        </div>
        {/* Its own status region, beside the sign's, so it is read once when it appears. */}
        {server && <WakingNote className={styles.waking} textClassName={styles.line} />}
      </div>
    </div>
  );
}
