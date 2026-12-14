import type { UnlockNotice } from '../../unlocks';
import styles from './NewHere.module.css';

/**
 * The line at the top of a page that says what just arrived there (unlocks.ts):
 * "New: Playroom Board, Halo", or "New: YEET. Styles and Quirks live on Card Mastery." with a note. Shown while the page is open after a new unlock; gone next visit.
 */
export default function NewHere({ notices, note }: { notices: readonly UnlockNotice[]; note?: string }) {
  if (notices.length === 0) return null;
  return (
    <p className={styles.line}>
      <span className={styles.dot} aria-hidden="true" />
      <span>
        <strong className={styles.label}>New:</strong> {notices.map(n => n.name).join(', ')}
        {/* A note is its own sentence, so the names end with a full stop first,
            unless the last name ends a sentence already ("MINE!"). */}
        {note ? <>{/[.!?…]$/.test(notices[notices.length - 1].name) ? '' : '.'}<span className={styles.note}> {note}</span></> : null}
      </span>
    </p>
  );
}

/** The small "New" tag on an item that just arrived. */
export function NewTag() {
  return <span className={styles.tag}>New</span>;
}

/** The clipped layer a new find's shine crosses (newMoment.ts); goes inside the item, which has position: relative. */
export function NewShine() {
  return <span className={styles.shineBox} data-new-shine="" aria-hidden="true" />;
}
