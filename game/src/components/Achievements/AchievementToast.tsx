import { useEffect, useLayoutEffect, useState } from 'react';
import { ACHIEVEMENTS } from '../../gameCoreLite';
import { playAchievement } from '../../sound';
import { motionScale } from '../../settings';
import AchievementIcon from './AchievementIcon';
import styles from './Achievements.module.css';
import { useOnParkScreen } from './onParkScreen';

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

/** Achievements whose sound has played in this page: a popup put away for a dialog comes back quietly (#1294). */
const PLAYED = new Set<string>();

/**
 * The "Achievement unlocked" popup (#275): a pigeon badge with the card's icon,
 * its name and a quick burst of feathers. It sits at the top of the screen
 * (at the bottom on phones, above the Moves and chat bar, so it never covers the
 * result card, #318), never covers the board's middle, never takes focus and never blocks a move.
 * Rare cards get a ring and more feathers. With Reduce Motion it just appears
 * and goes, with no burst and no slide.
 */
export default function AchievementToast({ id, onDone, onOpen, bottom = false }: AchievementToastProps) {
  const [leaving, setLeaving] = useState(false);
  const def = ACHIEVEMENTS.find(item => item.id === id) ?? null;
  const rare = Boolean(def?.rare);
  // Where it goes (#1051): it shows only once its screen has settled, in its final place.
  const { park, top, corner, ready } = useOnParkScreen(id, { phoneTop: bottom });
  // On a phone, a bottom popup (puzzle screens) starts under the top row instead (#1129).
  const phoneTop = bottom && top !== null && !corner;
  const shown = Boolean(id) && ready;
  // Whether this popup hangs in (a park screen, at the top): decided once per popup when it shows,
  // so a screen change while it is up does not play the entrance again.
  const [hangIn, setHangIn] = useState(false);
  useLayoutEffect(() => {
    if (shown) setHangIn(!bottom && park);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, id, bottom]);

  // Once per popup, as it shows: the music-box twinkle for rare cards, an arpeggio for the rest.
  useEffect(() => {
    if (!id || !shown || PLAYED.has(id)) return;
    PLAYED.add(id);
    playAchievement(rare);
  }, [id, shown, rare]);

  // Its time on screen starts when it shows.
  useEffect(() => {
    setLeaving(false);
    if (!id || !shown) return;
    const stay = rare ? RARE_TOAST_MS : TOAST_MS;
    const leave = window.setTimeout(() => setLeaving(true), stay);
    // The leave plays for 200 ms at Normal speed (Achievements.module.css, toastOut).
    const done = window.setTimeout(onDone, stay + 200 * motionScale());
    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(done);
    };
  }, [id, shown, rare, onDone]);

  return (
    <div className={`${styles.toastRegion} ${bottom && !phoneTop ? styles.toastRegionBottom : ''} ${park ? `park-sheet ${styles.toastPark}` : ''} ${corner && !bottom ? styles.toastCorner : ''}`}
      // On a park screen, start below the top row (phones) or the corner's buttons (wider) so they stay tappable.
      style={(park && top !== null && !bottom) || phoneTop ? { top } : undefined}
      role="status"
      aria-live="polite"
    >
      {def && shown && (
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
