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

/**
 * The pinned achievements still locked, in pin order. Every pin shows, so none
 * takes a slot unseen: a card with no bar (a one-game card, or a secret one,
 * shown as ???) gets a null goal and reads "Not yet".
 */
export function trackerRows(pins: string[], progress: AchievementProgress) {
  return pins
    .map(id => ACHIEVEMENTS.find(def => def.id === id))
    .filter(def => def !== undefined)
    // Unlocked ones leave the tracker (App drops their pins too).
    .filter(def => !progress.unlocked[def.id])
    .map(def => ({
      def,
      name: nameOf(def, false),
      goal: def.secret ? null : achievementGoal(def.id, progress),
    }));
}

/** The pinned achievements still in progress, each with its bar (#275). Nothing when none are pinned. */
export default function AchievementTracker({ progress, pins, heading = 'Tracking', compact = false }: AchievementTrackerProps) {
  const rows = trackerRows(pins, progress);
  if (rows.length === 0) return null;

  return (
    <section className={`${styles.tracker} ${compact ? styles.trackerCompact : ''}`} aria-label="Pinned achievements">
      <span className={styles.trackerHeading}>{heading}</span>
      <ul className={styles.trackerList}>
        {rows.map(({ def, name, goal }) => (
          <li key={def.id} className={styles.trackerRow}>
            <span className={styles.trackerIcon}>
              <AchievementIcon category={def.category} size={18} />
            </span>
            <span className={styles.trackerName} aria-label={name === '???' ? 'Secret achievement' : undefined}>{name}</span>
            {goal ? (
              <span
                className={styles.bar}
                role="progressbar"
                aria-label={`${name} progress`}
                aria-valuemin={0}
                aria-valuemax={goal.goal}
                aria-valuenow={goal.current}
              >
                <span className={styles.fill} style={{ width: `${(goal.current / goal.goal) * 100}%` }} />
              </span>
            ) : (
              <span aria-hidden="true" />
            )}
            <span className={styles.count}>{goal ? `${goal.current}/${goal.goal}` : 'Not yet'}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
