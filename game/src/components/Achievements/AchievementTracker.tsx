import { ACHIEVEMENTS, achievementGoal, type AchievementProgress } from '../../gameCoreLite';
import AchievementIcon from './AchievementIcon';
import styles from './Achievements.module.css';

interface AchievementTrackerProps {
  progress: AchievementProgress;
  pins: string[];
  /** Shown above the rows. */
  heading?: string;
  compact?: boolean;
}

/** The pinned achievements still in progress, each with its bar (#275). Nothing when none are pinned. */
export default function AchievementTracker({ progress, pins, heading = 'Tracking', compact = false }: AchievementTrackerProps) {
  const rows = pins
    .map(id => ACHIEVEMENTS.find(def => def.id === id))
    .filter(def => def !== undefined)
    .map(def => ({ def, goal: achievementGoal(def.id, progress), done: Boolean(progress.unlocked[def.id]) }))
    .filter(row => row.goal !== null);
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
            <span className={styles.trackerName}>{def.secret && !done ? '???' : def.name}</span>
            <span
              className={styles.bar}
              role="progressbar"
              aria-label={`${def.name} progress`}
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
