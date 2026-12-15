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
  /** Waits on the game server, which may be asleep: after a few seconds, say so on screen. */
  server?: boolean;
}

/** Widths for text lines, so a block looks like text, not a ladder. */
const LINE_WIDTHS = ['92%', '78%', '85%', '64%', '88%', '70%'];

/** How long a server wait runs before the screen says the server may be waking. */
export const WAKING_NOTE_DELAY_MS = 3000;

export const WAKING_NOTE_TEXT = 'Waking the game server. This can take up to a minute.';

/** How much of the delay is left, given when the wait began. */
export function wakingDelayLeft(now: number, since: number, delayMs: number): number {
  return Math.max(0, delayMs - (now - since));
}

/**
 * When the current server wait began. Shared by every WakingNote, so a skeleton that hands over
 * to another (Friends: the account check, then the list) keeps counting instead of starting again.
 * It clears a moment after the last note goes away.
 */
let waitSince: number | null = null;
let notesShown = 0;
let clearWait: ReturnType<typeof setTimeout> | undefined;

/**
 * The visible line under a wait on the game server. A sleeping server can take up to a minute
 * to wake, and bars alone look stuck. It appears after a few seconds, so a quick load never
 * shows it, and says the same words on every screen.
 */
export function WakingNote({
  delayMs = WAKING_NOTE_DELAY_MS,
  className,
  textClassName,
}: {
  delayMs?: number;
  /** Extra class for the status line. */
  className?: string;
  /** Class for the words inside it, e.g. a backing that should not show while it is empty. */
  textClassName?: string;
}) {
  const [shown, setShown] = useState(
    () => delayMs <= 0 || (waitSince !== null && wakingDelayLeft(Date.now(), waitSince, delayMs) === 0),
  );
  useEffect(() => {
    notesShown += 1;
    clearTimeout(clearWait);
    if (waitSince === null) waitSince = Date.now();
    const timer = shown ? undefined : setTimeout(() => setShown(true), wakingDelayLeft(Date.now(), waitSince, delayMs));
    return () => {
      clearTimeout(timer);
      notesShown -= 1;
      if (notesShown === 0) clearWait = setTimeout(() => { if (notesShown === 0) waitSince = null; }, 1000);
    };
    // Starts once per note: `shown` only goes from false to true, which needs no new timer.
  }, [delayMs]);
  // The status region stays in the page (never display: none) and gets its words once,
  // so a screen reader reads them once.
  return (
    <p className={`${styles.waking} load-waking${className ? ` ${className}` : ''}`} role="status">
      {shown && <span className={textClassName}>{WAKING_NOTE_TEXT}</span>}
    </p>
  );
}

export function Skeleton({ label, shape = 'lines', count = 3, server = false }: SkeletonProps) {
  const items = Array.from({ length: count }, (_, i) => i);
  const bars = (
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
  if (!server) return bars;
  return (
    <div className={styles.serverWait}>
      {bars}
      <WakingNote />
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
export type SkeletonLayout = 'panel' | 'roadmap' | 'vault' | 'puzzles' | 'profile' | 'coach' | 'page';

export function ScreenSkeleton({ label = 'Loading', layout = 'panel' }: { label?: string; layout?: SkeletonLayout }) {
  // Each layout copies one screen's padding and width, so its gear lands in the same spot (#1156).
  // 'panel' is Story's list card; 'page' is Scrapbook and Skins; the rest are named for their screen.
  const shape = layout === 'panel' ? '' : styles[layout];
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
