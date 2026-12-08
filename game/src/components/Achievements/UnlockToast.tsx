import { useEffect, useState } from 'react';
import type { AchievementCategory } from '../../gameCoreLite';
import { playAchievement } from '../../sound';
import type { UnlockKind, UnlockNotice } from '../../unlocks';
import AchievementIcon from './AchievementIcon';
import { TOAST_MS } from './AchievementToast';
import styles from './Achievements.module.css';

/** The badge icon for each kind of unlock, from the achievement icon set. */
const ICON: Record<UnlockKind, AchievementCategory> = {
  title: 'starter',
  skin: 'collection',
  item: 'collection',
  style: 'mastery',
  quirk: 'mastery',
  napkin: 'modifier',
  lesson: 'skill',
};

/** Where the toast's tap goes, in words, for screen readers. */
const OPENS: Record<UnlockNotice['place'], string> = {
  profile: 'Opens your profile.',
  skins: 'Opens Skins.',
  scrapbook: 'Opens the Scrapbook.',
  story: 'Opens Story.',
  coach: 'Opens the Coach.',
};

/** Unlocks whose sound has played in this page. */
const PLAYED = new Set<string>();

interface UnlockToastProps {
  /** The unlock to announce, or null for none. */
  notice: UnlockNotice | null;
  /** The popup has gone: show the next one. */
  onDone: () => void;
  /** Opens the place the unlock lives. */
  onOpen: () => void;
}

/**
 * "New skin", "New title", "New Style"...: the achievement popup's look, for the other
 * unlocks (unlocks.ts). Same spot, same timing, never takes focus, never blocks a move.
 * With Reduce Motion it just appears and goes.
 */
export default function UnlockToast({ notice, onDone, onOpen }: UnlockToastProps) {
  const [leaving, setLeaving] = useState(false);
  const key = notice?.key ?? null;

  // Once per unlock: a toast held back (an achievement popup, a bot line) and shown again stays quiet.
  useEffect(() => {
    if (!key || PLAYED.has(key)) return;
    PLAYED.add(key);
    playAchievement(false);
  }, [key]);

  useEffect(() => {
    setLeaving(false);
    if (!key) return;
    const leave = window.setTimeout(() => setLeaving(true), TOAST_MS);
    const done = window.setTimeout(onDone, TOAST_MS + 200);
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(done);
    };
  }, [key, onDone]);

  return (
    <div className={styles.toastRegion} role="status" aria-live="polite">
      {notice && (
        <button
          key={notice.key}
          type="button"
          className={`${styles.toast} ${leaving ? styles.toastLeaving : ''}`}
          onClick={onOpen}
          aria-label={`${notice.label}: ${notice.name}. ${OPENS[notice.place]}`}
        >
          <span className={styles.toastBadgeWrap} aria-hidden="true">
            <span className={styles.toastBadge}>
              <AchievementIcon category={ICON[notice.kind]} size={22} />
            </span>
          </span>
          <span className={styles.toastText}>
            <span className={styles.toastLabel}>{notice.label}</span>
            <span className={styles.toastName}>{notice.name}</span>
            <span className={styles.toastCoo}>Tap to see it.</span>
          </span>
        </button>
      )}
    </div>
  );
}
