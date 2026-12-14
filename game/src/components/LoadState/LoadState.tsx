import { useEffect, useState } from 'react';
import { playClick } from '../../sound';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import styles from './LoadState.module.css';

/**
 * Loading and failed states for screens that wait on the server (polish round 16).
 *
 * `Skeleton` draws soft bars shaped like the content that is coming, so the screen does
 * not sit blank or jump when it arrives. The shimmer stops under Reduce Motion (the
 * device setting or Settings > Accessibility). `LoadError` says what failed, says so
 * plainly when the device is offline, and offers Retry.
 */

export type SkeletonShape = 'lines' | 'list' | 'tiles';

interface SkeletonProps {
  /** Read by screen readers, e.g. "Loading your stats". */
  label: string;
  /** lines: a block of text; list: rows with an avatar; tiles: a grid of number cards. */
  shape?: SkeletonShape;
  /** How many lines, rows or tiles. */
  count?: number;
}

/** Widths for text lines, so a block looks like text, not a ladder. */
const LINE_WIDTHS = ['92%', '78%', '85%', '64%', '88%', '70%'];

export function Skeleton({ label, shape = 'lines', count = 3 }: SkeletonProps) {
  const items = Array.from({ length: count }, (_, i) => i);
  return (
    <div className={`${styles.skeleton} load-skeleton`} role="status" aria-live="polite">
      <span className={styles.hidden}>{label}…</span>
      {shape === 'lines' &&
        items.map(i => <span key={i} aria-hidden="true" className={styles.bar} style={{ width: LINE_WIDTHS[i % LINE_WIDTHS.length] }} />)}
      {shape === 'list' &&
        items.map(i => (
          <span key={i} aria-hidden="true" className={styles.row}>
            <span className={`${styles.bar} ${styles.avatar}`} />
            <span className={styles.rowText}>
              <span className={styles.bar} style={{ width: LINE_WIDTHS[i % LINE_WIDTHS.length] }} />
              <span className={`${styles.bar} ${styles.thin}`} style={{ width: '45%' }} />
            </span>
          </span>
        ))}
      {shape === 'tiles' && (
        <span aria-hidden="true" className={styles.tiles}>
          {items.map(i => (
            <span key={i} className={`${styles.bar} ${styles.tile}`} />
          ))}
        </span>
      )}
    </div>
  );
}

/** Whether the device says it is offline, kept up to date. */
export function useOffline(): boolean {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const update = () => setOffline(navigator.onLine === false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return offline;
}

interface LoadErrorProps {
  /** What failed, as the start of a sentence: "Your stats", "Friends". */
  what: string;
  onRetry: () => void;
  /** A message from the server to show instead, e.g. "That replay was not found." */
  message?: string | null;
}

/** The text a failed load shows: offline first, then the server's own message, then a general one. */
export function loadErrorText(what: string, offline: boolean, message?: string | null): string {
  if (offline) return "You're offline. Connect to the internet, then try again.";
  return message || `${what} couldn't load. The server may be busy for a moment.`;
}

export function LoadError({ what, onRetry, message }: LoadErrorProps) {
  const offline = useOffline();
  return (
    <div className={`${styles.error} load-error`} role="alert">
      <p className={styles.errorText}>{loadErrorText(what, offline, message)}</p>
      <button
        type="button"
        className={`park-plank ${styles.retry}`}
        onClick={() => {
          playClick();
          onRetry();
        }}
      >
        Retry
      </button>
    </div>
  );
}

/**
 * A whole screen while its code loads (#1127): the park backdrop and the panel frame with
 * skeleton bars, shown at once, so a cold reload never shows an empty page.
 */
export function ScreenSkeleton({ label = 'Loading', layout = 'panel' }: { label?: string; layout?: 'panel' | 'wide' | 'wideDesktop' | 'page' }) {
  // The panel takes the loaded screen's shape, so its gear sits where theirs does (#1156).
  // 'wide': the 1080px panel (Puzzles, Roadmap). 'wideDesktop': 1080px from 1024px up (Collection, Profile).
  // 'page': wide on desktop, edge to edge on a small phone (Scrapbook, Skins).
  const shape = { panel: '', wide: styles.wide, wideDesktop: styles.wideDesktop, page: `${styles.wide} ${styles.page}` }[layout];
  return (
    <div className={`menu-theme park-screen ${styles.screen} ${shape}`} data-screen-skeleton="">
      <div className={`park-panel ${styles.screenPanel}`}>
        {/* The same top row as a loaded screen (ParkTopBar): a Back-shaped bar and the gear
            in the panel, so the gear does not jump when the screen arrives (#1156). */}
        <div className="park-topbar">
          <span aria-hidden="true" className={`${styles.bar} ${styles.backBar}`} />
          <SettingsGear inline className="park-topbar-gear" />
        </div>
        <span aria-hidden="true" className={`${styles.bar} ${styles.screenTitle}`} />
        <Skeleton label={label} shape="list" count={4} />
      </div>
    </div>
  );
}
