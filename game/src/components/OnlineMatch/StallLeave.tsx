import { useEffect, useState } from 'react';
import type { Color } from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import { stallLeaveIn } from '../../online/stallLeave';
import styles from './StallLeave.module.css';

interface StallLeaveProps {
  stall: { stalling: Color[]; waitedMs: number } | null;
  myColor: Color | null;
  /** Local time the stall arrived (the snapshot's clockAt). */
  receivedAt: number;
  opponentName: string;
  /** 'pick': a draft pick. 'choice': a Quirk's start choice (Tailor's Choice). */
  what: 'pick' | 'choice';
  onLeave: () => void;
  /** 'dock': full width above the draft's bottom bar. 'inline': inside a panel. */
  placement: 'dock' | 'inline';
}

/**
 * Shown to the waiting player once the opponent has held up the draft or a start choice for
 * 90 seconds: leave, and the game ends with no rating change and no loss for either side.
 */
export default function StallLeave({ stall, myColor, receivedAt, opponentName, what, onLeave, placement }: StallLeaveProps) {
  const [now, setNow] = useState(() => Date.now());
  const leftMs = stallLeaveIn(stall, myColor, receivedAt, now);
  // Wake once, when the button is due. A new snapshot (a pick) resets the wait.
  useEffect(() => {
    if (leftMs === null || leftMs === 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), leftMs + 50);
    return () => window.clearTimeout(timer);
  }, [leftMs]);
  const text = `${opponentName} has not made a ${what} for 90 seconds. Wait, or leave: the game ends and nobody's rating changes.`;
  if (leftMs === null) return null;
  const due = leftMs === 0;
  // One status element stays mounted for the whole wait, so screen readers announce the text when it appears.
  return (
    <div className={due ? `${styles.bar} ${styles[placement]}` : styles.srOnly}>
      <p className={styles.text} role="status">
        {due ? text : ''}
      </p>
      {due && (
        <button
          type="button"
          className={styles.leave}
          onClick={() => {
            playClick();
            onLeave();
          }}
        >
          Leave unrated
        </button>
      )}
    </div>
  );
}
