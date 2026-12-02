import { useEffect, useState } from 'react';
import styles from './UpdateToast.module.css';

/** A dismissed pop-up comes back after this long. */
export const DISMISS_MS = 10 * 60_000;

interface UpdateToastProps {
  /** A newer build is live. */
  ready: boolean;
  /** 'match' while a match without a save is on: wait until it ends. */
  hold: 'match' | null;
  /** Saves everything, then reloads. */
  onReload: () => void;
}

/**
 * "Update ready. Tap to reload." A small pill in a corner that never covers the board,
 * never takes focus and never blocks a move. Its x hides it for a while; it also comes
 * back as soon as a held match ends. Reduce Motion: it just appears.
 */
export default function UpdateToast({ ready, hold, onReload }: UpdateToastProps) {
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);

  // Comes back after a while, and straight away once the match it waited for is over.
  useEffect(() => {
    if (dismissedAt === null) return;
    const timer = window.setTimeout(() => setDismissedAt(null), DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [dismissedAt]);
  useEffect(() => {
    if (hold === null) setDismissedAt(null);
  }, [hold]);

  const shown = ready && dismissedAt === null;
  return (
    <div className={styles.region} role="status" aria-live="polite">
      {shown && (
        <div className={styles.pill} data-update-toast>
          {hold ? (
            <span className={styles.text}>Update ready. Update after this match.</span>
          ) : (
            <button type="button" className={styles.reload} onClick={onReload}>
              Update ready. Tap to reload.
            </button>
          )}
          <button
            type="button"
            className={styles.close}
            aria-label="Hide update message"
            onClick={() => setDismissedAt(Date.now())}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
