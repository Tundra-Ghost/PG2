import { Hallmark } from '../PawnShop/Hallmark';
import { Trophy } from 'lucide-react';
import { visibleAchievements, type AchievementProgress } from '../../gameCoreLite';
import { MAX_PINS } from '../../achievementPins';
import { playClick } from '../../sound';
import AchievementList from './AchievementList';
import { useNewAchievements } from '../NewHere/newMoment';
import AchievementTracker from './AchievementTracker';
import styles from './Achievements.module.css';
import { ParkTopBar } from '../ParkUI/ParkUI';
import type { SessionState } from '../../online/useAccount';
import { savedLine } from '../../online/savedLine';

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

/** Every achievement, by section, with progress bars and up to 3 tracked (#275). */
export default function AchievementsScreen({
  owner,
  progress,
  session,
  pins,
  onTogglePin,
  onBack,
}: AchievementsScreenProps) {
  const visible = visibleAchievements();
  // Unlocked since the last visit: they stamp in once (newMoment.ts).
  const newIds = useNewAchievements(owner, progress.unlocked);
  const done = visible.filter((def) => progress.unlocked[def.id]).length;
  const saved = savedLine(session, 'them');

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
        <section className={styles.tally}>
          <span className={styles.crest} aria-hidden>
            <Trophy size={26} /> {Math.round((done / Math.max(1, visible.length)) * 100)}%
          </span>
          <div>
            <p className={styles.lede}>
              <strong>
                {done} of {visible.length} unlocked.
              </strong>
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
            <p className={styles.lede}>
              <Hallmark id="cup" />
              Tap Track on up to {MAX_PINS} achievements to follow them during and after your games.
            </p>
          </div>
        </section>
        <AchievementTracker progress={progress} pins={pins} />
        <AchievementList
          newIds={newIds}
          progress={progress}
          pins={pins}
          onTogglePin={(id) => {
            playClick();
            onTogglePin(id);
          }}
        />
      </div>
    </div>
  );
}
