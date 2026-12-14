import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AchievementCategory } from '../../gameCoreLite';
import { playAchievement } from '../../sound';
import { motionScale } from '../../settings';
import type { UnlockKind, UnlockNotice } from '../../unlocks';
import AchievementIcon from './AchievementIcon';
import { TOAST_MS } from './AchievementToast';
import styles from './Achievements.module.css';
import own from './UnlockToast.module.css';
import { useOnParkScreen } from './onParkScreen';

/** A wrapped gift: skins, items and Rare Napkins. Same line style as the achievement icons. */
function GiftIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <path d="M3 7h18v3H3z" />
      <path d="M12 7v14" />
      <path d="M12 7c-1.5-3.5-5.5-3.5-5.5-1S10 7 12 7zM12 7c1.5-3.5 5.5-3.5 5.5-1S14 7 12 7z" strokeWidth={1.5} />
    </svg>
  );
}

/** A ribbon banner: titles. */
function RibbonIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 7h14v7H5z" />
      <path d="M5 9H2l1.5 2.5L2 14h3M19 9h3l-1.5 2.5L22 14h-3" strokeWidth={1.5} />
      <path d="M8 10.5h8" strokeWidth={1.5} />
    </svg>
  );
}

/** The badge icon for each kind of unlock. Styles and Quirks use the modifier card, lessons the knight. */
const ICON: Record<UnlockKind, (size: number) => ReactNode> = {
  title: size => <RibbonIcon size={size} />,
  skin: size => <GiftIcon size={size} />,
  item: size => <GiftIcon size={size} />,
  napkin: size => <GiftIcon size={size} />,
  style: size => <AchievementIcon category={'modifier' as AchievementCategory} size={size} />,
  quirk: size => <AchievementIcon category={'modifier' as AchievementCategory} size={size} />,
  lesson: size => <AchievementIcon category={'skill' as AchievementCategory} size={size} />,
};

/** A swipe this far (up or sideways) puts the toast away. */
const SWIPE_PX = 40;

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
  /** At the bottom of the screen, clear of the header (puzzle screens, #970). */
  bottom?: boolean;
}

/**
 * "New skin", "New title", "New Style"...: the achievement popup's look, for the other
 * unlocks (unlocks.ts). Same spot, same timing, never takes focus, never blocks a move.
 * With Reduce Motion it just appears and goes.
 */
export default function UnlockToast({ notice, onDone, onOpen, bottom = false }: UnlockToastProps) {
  const [leaving, setLeaving] = useState(false);
  const key = notice?.key ?? null;
  // Where it goes (#1051): it shows only once its screen has settled, in its final place.
  const { park, top, corner, ready } = useOnParkScreen(key, { phoneTop: bottom });
  // On a phone, a bottom popup (puzzle screens) starts under the top row instead (#1129).
  const phoneTop = bottom && top !== null && !corner;
  const shown = Boolean(key) && ready;

  // Once per unlock: a toast held back (an achievement popup, a bot line) and shown again stays quiet.
  useEffect(() => {
    if (!key || !shown || PLAYED.has(key)) return;
    PLAYED.add(key);
    playAchievement(false);
  }, [key, shown]);

  // Its time on screen starts when it shows.
  useEffect(() => {
    setLeaving(false);
    if (!key || !shown) return;
    const leave = window.setTimeout(() => setLeaving(true), TOAST_MS);
    // The leave plays for 200 ms at Normal speed (Achievements.module.css, toastOut).
    const done = window.setTimeout(onDone, TOAST_MS + 200 * motionScale());
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(done);
    };
  }, [key, shown, onDone]);

  // A swipe up or sideways puts it away (and does not open the place).
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  return (
    <div className={`${styles.toastRegion} ${bottom && !phoneTop ? styles.toastRegionBottom : ''} ${park ? `park-sheet ${styles.toastPark}` : ''} ${corner && !bottom ? styles.toastCorner : ''}`}
      // On a park screen, start below the top row (phones) or the corner's buttons (wider) so they stay tappable.
      style={(park && top !== null && !bottom) || phoneTop ? { top } : undefined}
      role="status"
      aria-live="polite"
    >
      {notice && shown && (
        <div key={notice.key} className={`${own.wrap} ${leaving ? styles.toastLeaving : ''}`}>
          <button
            type="button"
            className={`${styles.toast} ${own.toast}`}
            onPointerDown={event => {
              start.current = { x: event.clientX, y: event.clientY };
              swiped.current = false;
              // Keep the pointer while it moves off the toast, so the swipe's end is seen here.
              event.currentTarget.setPointerCapture?.(event.pointerId);
            }}
            onPointerCancel={() => {
              start.current = null;
            }}
            onPointerUp={event => {
              const from = start.current;
              start.current = null;
              if (!from) return;
              const dx = Math.abs(event.clientX - from.x);
              const dy = from.y - event.clientY;
              if (dx > SWIPE_PX || dy > SWIPE_PX) {
                swiped.current = true;
                onDone();
              }
            }}
            onClick={() => {
              if (swiped.current) return;
              onOpen();
            }}
            aria-label={`${notice.label}: ${notice.name}. ${OPENS[notice.place]}`}
          >
            <span className={styles.toastBadgeWrap} aria-hidden="true">
              <span className={styles.toastBadge}>{ICON[notice.kind](22)}</span>
            </span>
            <span className={styles.toastText}>
              <span className={styles.toastLabel}>{notice.label}</span>
              <span className={styles.toastName}>{notice.name}</span>
              <span className={styles.toastCoo}>Tap to see it.</span>
            </span>
          </button>
          <button type="button" className={own.close} onClick={onDone} aria-label="Dismiss">
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}
    </div>
  );
}
