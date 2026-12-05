import { useEffect, useRef, useState } from 'react';
import { liftClearOf } from './clearOfButtons';
import styles from './UpdateToast.module.css';

/** Things a player taps. The pill must never sit on one. */
/** The most the pill climbs: over a bottom button bar, not into the page. */
const MAX_LIFT = 140;
const TAPPABLE = 'button, a[href], select, input, textarea, [role="button"], [role="tab"], [role="radio"]';

/** A dismissed pop-up comes back after this long. */
export const DISMISS_MS = 10 * 60_000;

interface UpdateToastProps {
  /** A newer build is live. */
  ready: boolean;
  /** 'match' while a match without a save is on: wait until it ends. App shows the pop-up on the main menu only, so this is a fallback. */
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

  // Steps up above a button bar under its corner (New Game on a phone match), checked as the
  // screen changes. Where that would mean climbing into the page, it stays in its corner.
  const regionRef = useRef<HTMLDivElement>(null);
  const [lift, setLift] = useState(0);
  useEffect(() => {
    if (!shown) return;
    const place = () => {
      const region = regionRef.current;
      if (!region) return;
      const pill = region.querySelector('[data-update-toast]');
      if (!pill) return;
      const current = Number(region.dataset.lift ?? 0);
      const box = pill.getBoundingClientRect();
      const base = { x: box.x, y: box.y + current, width: box.width, height: box.height };
      const buttons = [...document.querySelectorAll<HTMLElement>(TAPPABLE)]
        .filter(el => !region.contains(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
        .map(el => el.getBoundingClientRect());
      const next = liftClearOf(base, buttons, MAX_LIFT) ?? 0;
      region.dataset.lift = String(next);
      setLift(next);
    };
    place();
    const timer = window.setInterval(place, 1000);
    window.addEventListener('resize', place);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', place);
    };
  }, [shown]);

  return (
    <div
      ref={regionRef}
      className={styles.region}
      role="status"
      aria-live="polite"
      style={lift > 0 ? { transform: `translateY(${-lift}px)` } : undefined}
    >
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
