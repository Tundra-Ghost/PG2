import { useEffect, useLayoutEffect, useState } from 'react';
import { ACHIEVEMENTS } from '../../gameCoreLite';
import { playAchievement } from '../../sound';
import { motionScale } from '../../settings';
import AchievementIcon from './AchievementIcon';
import styles from './Achievements.module.css';
import { parkScreenShowing, useOnParkScreen } from './onParkScreen';

/** How long a popup stays up. Rare ones stay a little longer. */
export const TOAST_MS = 3500;
export const RARE_TOAST_MS = 4500;

interface AchievementToastProps {
  /** The achievement to announce, or null for none. */
  id: string | null;
  /** The popup has gone: show the next one. */
  onDone: () => void;
  /** Opens the Achievements screen. */
  onOpen: () => void;
  /** At the bottom of the screen, clear of the header (puzzle screens, #970). */
  bottom?: boolean;
}

/** Feathers that burst out behind the badge. Rare unlocks get more. */
const FEATHERS = [0, 1, 2, 3, 4, 5];

/**
 * The "Achievement unlocked" popup (#275): a pigeon badge with the card's icon,
 * its name and a quick burst of feathers. It sits at the top of the screen
 * (at the bottom on phones, above the Moves & Chat bar, so it never covers the
 * result card, #318), never covers the board's middle, never takes focus and never blocks a move.
 * Rare cards get a ring and more feathers. With Reduce Motion it just appears
 * and goes, with no burst and no slide.
 */
export default function AchievementToast({ id, onDone, onOpen, bottom = false }: AchievementToastProps) {
  const [leaving, setLeaving] = useState(false);
  const def = ACHIEVEMENTS.find(item => item.id === id) ?? null;
  const rare = Boolean(def?.rare);
  const { park, top } = useOnParkScreen(id);
  // Whether this popup hangs in (a park screen, at the top): decided once per popup, before it is
  // painted, so a screen change while it is up does not play the entrance again.
  const [hangIn, setHangIn] = useState(false);
  useLayoutEffect(() => {
    if (id) setHangIn(!bottom && parkScreenShowing());
  }, [id, bottom]);

  // Once per popup: the music-box twinkle for rare cards, an arpeggio for the rest.
  useEffect(() => {
    if (id) playAchievement(rare);
  }, [id, rare]);

  useEffect(() => {
    setLeaving(false);
    if (!id) return;
    const stay = rare ? RARE_TOAST_MS : TOAST_MS;
    const leave = window.setTimeout(() => setLeaving(true), stay);
    // The leave plays for 200 ms at Normal speed (Achievements.module.css, toastOut).
    const done = window.setTimeout(onDone, stay + 200 * motionScale());
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(done);
    };
  }, [id, rare, onDone]);

  return (
    <div className={`${styles.toastRegion} ${bottom ? styles.toastRegionBottom : ''} ${park ? `park-sheet ${styles.toastPark}` : ''}`}
      // On a phone's park screen, start below Back and the gear so they stay tappable.
      style={park && top !== null && !bottom ? { top } : undefined}
      role="status"
      aria-live="polite"
    >
      {def && (
        <button
          key={def.id}
          type="button"
          className={`${styles.toast} ${rare ? styles.toastRare : ''} ${hangIn ? styles.toastHangIn : ''} ${leaving ? styles.toastLeaving : ''}`}
          onClick={onOpen}
        >
          <span className={styles.toastBadgeWrap} aria-hidden="true">
            {FEATHERS.slice(0, rare ? 6 : 3).map(n => (
              <span key={n} className={styles.feather} style={{ ['--i' as string]: n, ['--n' as string]: rare ? 6 : 3 }} />
            ))}
            <span className={styles.toastBadge}>
              <AchievementIcon category={def.category} size={22} />
            </span>
          </span>
          <span className={styles.toastText}>
            <span className={styles.toastLabel}>{rare ? 'Rare achievement!' : 'Achievement unlocked'}</span>
            <span className={styles.toastName}>{def.name}</span>
            <span className={styles.toastCoo}>{rare ? 'The whole flock is cooing.' : 'Coo coo!'}</span>
          </span>
        </button>
      )}
    </div>
  );
}
