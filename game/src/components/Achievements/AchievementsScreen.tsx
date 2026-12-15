import { visibleAchievements, type AchievementProgress } from '../../gameCoreLite';
import { MAX_PINS } from '../../achievementPins';
import { playClick } from '../../sound';
import AchievementList from './AchievementList';
import { useNewAchievements } from '../NewHere/newMoment';
import AchievementTracker from './AchievementTracker';
import styles from './Achievements.module.css';
import { ParkTopBar } from '../ParkUI/ParkUI';
import type { SessionState } from '../../online/useAccount';

interface AchievementsScreenProps {
  /** Whose "seen" list the new stamps compare with (the account, or guest). */
  owner: string;
  progress: AchievementProgress;
  /** Where the saved session stands: the sign-in line shows only once the player is known to be signed out. */
  session: SessionState;
  pins: string[];
  onTogglePin: (id: string) => void;
  onBack: () => void;
}

/**
 * Where progress is kept, as a sentence after the count. Says nothing while the session is still
 * being checked or the server can't be reached, so a signed-in player is never told to sign in.
 */
export function savedLine(session: SessionState): string {
  if (session === 'signedIn') return 'Saved on your account.';
  if (session === 'signedOut') return 'Saved on this device. Sign in to keep them on every device.';
  return '';
}

/** Every achievement, by section, with progress bars and up to 3 tracked (#275). */
export default function AchievementsScreen({ owner, progress, session, pins, onTogglePin, onBack }: AchievementsScreenProps) {
  const visible = visibleAchievements();
  // Unlocked since the last visit: they stamp in once (newMoment.ts).
  const newIds = useNewAchievements(owner, progress.unlocked);
  const done = visible.filter(def => progress.unlocked[def.id]).length;
  const saved = savedLine(session);

  return (
    <div className={`${styles.root} park-screen`}>
      <div className={`park-panel ${styles.page}`}>
        {/* Back, the title and the gear in one row (ParkTopBar puts its children between them). */}
        <ParkTopBar
          onBack={() => {
            playClick();
            onBack();
          }}
        >
          <h1 className={styles.title}>Achievements</h1>
        </ParkTopBar>
        <p className={styles.lede}>
          {done} of {visible.length} unlocked.
          {saved && ` ${saved}`}
        </p>
        <span
          className={`${styles.bar} ${styles.totalBar}`}
          role="progressbar"
          aria-label="Achievements unlocked"
          aria-valuemin={0}
          aria-valuemax={visible.length}
          aria-valuenow={done}
        >
          <span className={styles.fill} style={{ width: `${(done / Math.max(1, visible.length)) * 100}%` }} />
        </span>
        <AchievementTracker progress={progress} pins={pins} />
        <p className={styles.lede}>Tap Track on up to {MAX_PINS} achievements to follow them during and after your games.</p>
        <AchievementList
          newIds={newIds}
          progress={progress}
          pins={pins}
          onTogglePin={id => {
            playClick();
            onTogglePin(id);
          }}
        />
      </div>
    </div>
  );
}
