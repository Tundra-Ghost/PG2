import { useState, useRef, type CSSProperties } from 'react';
import {
  ACHIEVEMENT_CATEGORIES,
  achievementGoal,
  getItem,
  scopeLabel,
  visibleAchievements,
  type AchievementDefinition,
  type AchievementProgress,
} from '../../gameCoreLite';
import { MAX_PINS } from '../../achievementPins';
import AchievementIcon from './AchievementIcon';
import { prefersCalm } from '../../settings';
import styles from './Achievements.module.css';
import { NewTag } from '../NewHere/NewHere';
import { useNewMoments } from '../NewHere/newMoment';

/** Scrolls to a section and moves focus to its heading. A button, not a #link: the URL hash carries sign-in. */
function jumpTo(id: string) {
  const heading = document.getElementById(`ach-${id}`);
  if (!heading) return;
  heading.scrollIntoView?.({ block: 'start', behavior: prefersCalm() ? 'auto' : 'smooth' });
  heading.focus({ preventScroll: true });
}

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

/** One entry per section that has cards: its name and how many are unlocked, for the jump row. */
export function achievementSections(
  progress: AchievementProgress,
  visible: AchievementDefinition[] = visibleAchievements(),
) {
  return ACHIEVEMENT_CATEGORIES.flatMap((category) => {
    const items = visible.filter((def) => def.category === category.id);
    if (items.length === 0) return [];
    const done = items.filter((def) => progress.unlocked[def.id]).length;
    return [{ id: category.id, name: category.name, items, done, total: items.length }];
  });
}

interface AchievementListProps {
  progress: AchievementProgress;
  pins?: string[];
  onTogglePin?: (id: string) => void;
  /** Unlocked since the last visit: they stamp in as they come into view, with a "New" tag (newMoment.ts). */
  newIds?: ReadonlySet<string>;
}

/** Every achievement a player can see, by section, with progress bars and pins (#275). */
export default function AchievementList({ progress, pins = [], onTogglePin, newIds }: AchievementListProps) {
  const filters = ['All', 'Locked', 'Unlocked', 'Trackable', ...(onTogglePin ? ['Pinned'] : [])];
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const search = query.toLowerCase().trim();
  const visible = visibleAchievements().filter((def) => {
    const card = achievementCard(def, progress);
    if (search && ![card.name, card.description, card.where].some((line) => line?.toLowerCase().includes(search)))
      return false;
    switch (filter) {
      case 'Locked':
        return !card.unlockedAt;
      case 'Unlocked':
        return Boolean(card.unlockedAt);
      case 'Trackable':
        return card.pinnable;
      case 'Pinned':
        return pins.includes(def.id);
      default:
        return true;
    }
  });
  const rootRef = useRef<HTMLDivElement>(null);
  useNewMoments(rootRef, newIds ? [...newIds].sort().join(',') : '');
  // The new ones stamp in one after another, in page order.
  let newIndex = 0;
  const full = pins.length >= MAX_PINS;
  const sections = achievementSections(progress, visible);
  return (
    <div className={styles.sections} ref={rootRef}>
      <div className={styles.toolbar}>
        <input
          type="search"
          aria-label="Search achievements"
          placeholder="Search achievements…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div role="group" aria-label="Filter achievements">
          {filters.map((value) => (
            <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {value}
            </button>
          ))}
        </div>
      </div>
      {!visible.length && (
        <p role="status" className={styles.noResult}>
          No matches.{' '}
          <button
            type="button"
            onClick={() => {
              setFilter('All');
              setQuery('');
            }}
          >
            Show all achievements
          </button>
        </p>
      )}
      {/* Over 100 cards make a very long page on a phone: a row of links jumps to each section. */}
      <nav className={styles.jump} aria-label="Achievement sections">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            className={styles.jumpLink}
            onClick={() => jumpTo(section.id)}
            // On a phone the row scrolls: a chip reached by Tab scrolls clear of the edge fade.
            onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
          >
            {section.name}{' '}
            <span className={styles.jumpCount}>
              {section.done}/{section.total}
            </span>
          </button>
        ))}
      </nav>
      {sections.map(({ id, name, items, done }) => {
        const category = { id, name };
        return (
          <section key={category.id} className={styles.section} aria-labelledby={`ach-${category.id}`}>
            <h2 id={`ach-${category.id}`} className={styles.sectionTitle} tabIndex={-1}>
              <AchievementIcon category={category.id} size={18} />
              {category.name}{' '}
              <span className={styles.sectionCount}>
                {done}/{items.length}
              </span>
            </h2>
            <ul className={styles.grid}>
              {items.map((def) => {
                const card = achievementCard(def, progress);
                const rewards =
                  card.name === '???' || !def.reward
                    ? []
                    : (typeof def.reward === 'string' ? [def.reward] : def.reward)
                        .map((id) => getItem(id))
                        .filter((item) => item && !item.planned && (!item.secret || card.unlockedAt))
                        .map((item) => item?.name);
                const pinned = pins.includes(def.id);
                const isNew = Boolean(card.unlockedAt && newIds?.has(def.id));
                return (
                  <li
                    key={def.id}
                    className={`${styles.card} ${card.unlockedAt ? styles.unlocked : ''} ${def.rare && card.unlockedAt ? styles.rareCard : ''}`}
                    {...(isNew
                      ? {
                          'data-new-moment': 'stamp',
                          'data-new-id': `ach:${def.id}`,
                          style: { '--new-i': newIndex++ % 4 } as CSSProperties,
                        }
                      : {})}
                  >
                    <span className={styles.badge}>
                      <AchievementIcon category={def.category} size={18} />
                    </span>
                    <div className={styles.cardText}>
                      <span className={styles.name}>
                        {card.name}
                        {(def.rare || def.megaRare) && card.name !== '???' && (
                          <span className={styles.rareTag}>{def.megaRare ? 'Mega-rare' : 'Rare'}</span>
                        )}
                        {isNew && <NewTag />}
                      </span>
                      <span className={styles.description}>{card.description}</span>
                      {card.where && <span className={styles.where}>Counts in: {card.where}</span>}
                      {rewards.length > 0 && <span className={styles.reward}>Reward · {rewards.join(', ')}</span>}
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
                            <span
                              className={styles.fill}
                              style={{ width: `${(card.goal.current / card.goal.goal) * 100}%` }}
                            />
                          </span>
                          <span className={styles.count}>
                            {card.goal.current}/{card.goal.goal}
                          </span>
                        </span>
                      )}
                      <span className={styles.cardFoot}>
                        <span className={styles.meta}>
                          {card.unlockedAt
                            ? `Unlocked ${new Date(card.unlockedAt).toLocaleDateString()}`
                            : 'Locked'}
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
