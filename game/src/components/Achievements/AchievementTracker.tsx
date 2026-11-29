import { ACHIEVEMENTS, achievementGoal, type AchievementDefinition, type AchievementProgress } from '../../gameCoreLite';
import AchievementIcon from './AchievementIcon';
import styles from './Achievements.module.css';

interface AchievementTrackerProps {
  progress: AchievementProgress;
  pins: string[];
  /** Shown above the rows. */
  heading?: string;
  compact?: boolean;
}

const nameOf = (def: AchievementDefinition, done: boolean) => (def.secret && !done ? '???' : def.name);

/** The pinned achievements still in progress, each with its bar (#275). Nothing when none are pinned. */
export default function AchievementTracker({ progress, pins, heading = 'Tracking', compact = false }: AchievementTrackerProps) {
  const rows = pins
    .map(id => ACHIEVEMENTS.find(def => def.id === id))
    .filter(def => def !== undefined)
    .map(def => ({ def, goal: achievementGoal(def.id, progress), done: Boolean(progress.unlocked[def.id]) }))
    // Unlocked ones leave the tracker (App drops their pins too).
    .filter(row => row.goal !== null && !row.done);
  if (rows.length === 0) return null;

  return (
    <section className={`${styles.tracker} ${compact ? styles.trackerCompact : ''}`} aria-label="Pinned achievements">
      <span className={styles.trackerHeading}>{heading}</span>
      <ul className={styles.trackerList}>
        {rows.map(({ def, goal, done }) => (
          <li key={def.id} className={styles.trackerRow}>
            <span className={styles.trackerIcon}>
              <AchievementIcon category={def.category} size={18} />
            </span>
            <span className={styles.trackerName}>{nameOf(def, done)}</span>
            <span
              className={styles.bar}
              role="progressbar"
              aria-label={`${nameOf(def, done)} progress`}
              aria-valuemin={0}
              aria-valuemax={goal!.goal}
              aria-valuenow={goal!.current}
            >
              <span className={styles.fill} style={{ width: `${(goal!.current / goal!.goal) * 100}%` }} />
            </span>
            <span className={styles.count}>{done ? 'Done' : `${goal!.current}/${goal!.goal}`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
