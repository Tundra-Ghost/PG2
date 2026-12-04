import { useEffect, useState } from 'react';
import { fetchAchievementFeed, saveAchievementFeed, type AchievementFeedState } from '../../online/account';
import { playClick } from '../../sound';
import styles from './Settings.module.css';

/**
 * The Discord achievements feed switch, for a signed-in player. Off by default,
 * because a post shows the player's game name. Hidden until the server has a feed.
 */
export default function AchievementFeedRow({ username }: { username: string }) {
  const [state, setState] = useState<AchievementFeedState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    void fetchAchievementFeed().then(next => {
      if (!stale) setState(next);
    });
    return () => {
      stale = true;
    };
  }, [username]);

  if (!state?.live) return null;
  return (
    <label className={styles.row}>
      <div className={styles.rowBody}>
        <span className={styles.rowLabel}>Share big wins on Discord</span>
        <span className={styles.rowSub}>
          Posts your game name in our Discord when you unlock a mega-rare achievement or reach 1400, 1600, 1800 or 2000 ELO. Off unless you turn it on.
        </span>
        {failed && (
          <span className={styles.rowSub} role="alert">
            Could not save. Check your connection and try again.
          </span>
        )}
      </div>
      <button
        role="switch"
        aria-checked={state.on}
        aria-label="Share big wins on Discord"
        className={`${styles.toggle} ${state.on ? styles.toggleOn : ''}`}
        disabled={busy}
        onClick={() => {
          playClick();
          setBusy(true);
          void saveAchievementFeed(!state.on).then(next => {
            setBusy(false);
            setFailed(!next);
            if (next) setState(next);
          });
        }}
        type="button"
      >
        <span className={styles.toggleThumb} />
      </button>
    </label>
  );
}
