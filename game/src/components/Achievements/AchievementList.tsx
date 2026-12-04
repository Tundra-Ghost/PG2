import {
  ACHIEVEMENT_CATEGORIES,
  achievementGoal,
  scopeLabel,
  visibleAchievements,
  type AchievementDefinition,
  type AchievementProgress,
} from '../../gameCoreLite';
import { MAX_PINS } from '../../achievementPins';
import AchievementIcon from './AchievementIcon';
import styles from './Achievements.module.css';

/** What one card shows. Secret cards stay "???" until unlocked. */
export function achievementCard(def: AchievementDefinition, progress: AchievementProgress) {
  const unlockedAt = progress.unlocked[def.id] ?? null;
  const hidden = Boolean(def.secret) && !unlockedAt;
  const goal = unlockedAt || hidden ? null : achievementGoal(def.id, progress);
  return {
    name: hidden ? '???' : def.name,
    description: hidden ? 'A secret. Keep playing to find it.' : def.description,
    where: hidden ? null : scopeLabel(def),
    unlockedAt,
    goal,
    /** Only cards with a progress bar can be tracked. */
    pinnable: goal !== null,
  };
}

interface AchievementListProps {
  progress: AchievementProgress;
  pins?: string[];
  onTogglePin?: (id: string) => void;
}

/** Every achievement a player can see, by section, with progress bars and pins (#275). */
export default function AchievementList({ progress, pins = [], onTogglePin }: AchievementListProps) {
  const visible = visibleAchievements();
  const full = pins.length >= MAX_PINS;
  return (
    <div className={styles.sections}>
      {ACHIEVEMENT_CATEGORIES.map(category => {
        const items = visible.filter(def => def.category === category.id);
        if (items.length === 0) return null;
        const done = items.filter(def => progress.unlocked[def.id]).length;
        return (
          <section key={category.id} className={styles.section} aria-labelledby={`ach-${category.id}`}>
            <h2 id={`ach-${category.id}`} className={styles.sectionTitle}>
              <AchievementIcon category={category.id} size={18} />
              {category.name} <span className={styles.sectionCount}>{done}/{items.length}</span>
            </h2>
            <ul className={styles.grid}>
              {items.map(def => {
                const card = achievementCard(def, progress);
                const pinned = pins.includes(def.id);
                return (
                  <li
                    key={def.id}
                    className={`${styles.card} ${card.unlockedAt ? styles.unlocked : ''} ${def.rare && card.unlockedAt ? styles.rareCard : ''}`}
                  >
                    <span className={styles.badge}>
                      <AchievementIcon category={def.category} size={18} />
                    </span>
                    <div className={styles.cardText}>
                      <span className={styles.name}>
                        {card.name}
                        {(def.rare || def.megaRare) && card.name !== '???' && <span className={styles.rareTag}>{def.megaRare ? 'Mega-rare' : 'Rare'}</span>}
                      </span>
                      <span className={styles.description}>{card.description}</span>
                      {card.where && <span className={styles.where}>Counts in: {card.where}</span>}
                      {card.goal && (
                        <span className={styles.progress}>
                          <span
                            className={styles.bar}
                            role="progressbar"
                            aria-label={`${card.name} progress`}
                            aria-valuemin={0}
                            aria-valuemax={card.goal.goal}
                            aria-valuenow={card.goal.current}
                          >
                            <span className={styles.fill} style={{ width: `${(card.goal.current / card.goal.goal) * 100}%` }} />
                          </span>
                          <span className={styles.count}>{card.goal.current}/{card.goal.goal}</span>
                        </span>
                      )}
                      <span className={styles.cardFoot}>
                        <span className={styles.meta}>
                          {card.unlockedAt ? `Unlocked ${new Date(card.unlockedAt).toLocaleDateString()}` : 'Locked'}
                        </span>
                        {onTogglePin && (card.pinnable || pinned) && (
                          <button
                            type="button"
                            className={`${styles.pin} ${pinned ? styles.pinOn : ''}`}
                            aria-pressed={pinned}
                            disabled={!pinned && full}
                            title={!pinned && full ? `You can track ${MAX_PINS} at a time` : undefined}
                            onClick={() => onTogglePin(def.id)}
                          >
                            {pinned ? 'Tracking' : 'Track'}
                          </button>
                        )}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
