import { useMemo, useState } from 'react';
import { CATEGORY_NAMES, type CoachSave, type ModifierCard, type ModifierCategory } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import styles from './Coach.module.css';

const CATEGORIES = Object.keys(CATEGORY_NAMES) as ModifierCategory[];

/** Cards whose name, type line or rules match the search. */
export function matchCards(cards: readonly ModifierCard[], query: string, category: ModifierCategory | 'all'): ModifierCard[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return cards.filter(card => {
    if (category !== 'all' && card.category !== category) return false;
    const text = `${card.name} ${card.typeLine} ${card.categoryName} ${card.prototypeRules ?? ''}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
}

/**
 * The Coach's Modifiers section: one short lesson per card, grouped by card
 * type, with a search and the player's ticks.
 */
export default function CardLessons({ cards, save, waiting, onOpen }: {
  /** Cards that have a lesson, most drafted first. */
  cards: readonly ModifierCard[];
  save: CoachSave;
  /** Built cards without a lesson yet. */
  waiting: number;
  onOpen: (cardId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ModifierCategory | 'all'>('all');
  const shown = useMemo(() => matchCards(cards, query, category), [cards, query, category]);
  const done = cards.filter(card => save.lessons[card.id]?.state === 'done').length;
  const next = cards.find(card => save.lessons[card.id]?.state !== 'done');
  const present = CATEGORIES.filter(id => cards.some(card => card.category === id));

  return (
    <>
      <div className={styles.continueRow}>
        {next ? (
          <button type="button" className={styles.primary} onClick={() => { playClick(); onOpen(next.id); }}>
            Continue: {next.name}
          </button>
        ) : (
          <p className={styles.trackDone}>Every card lesson is done. Replay any of them below.</p>
        )}
        <span className={styles.progress}>{done} of {cards.length} done</span>
      </div>

      <div className={styles.cardTools}>
        <input
          type="search"
          className={styles.cardSearch}
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Search cards"
          aria-label="Search card lessons"
        />
        <div className={styles.cardFilters} role="radiogroup" aria-label="Card type">
          {(['all', ...present] as const).map(id => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={category === id}
              className={category === id ? styles.chipOn : styles.chip}
              onClick={() => { playClick(); setCategory(id); }}
            >
              {id === 'all' ? 'All' : CATEGORY_NAMES[id]}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <p className={styles.empty}>No card lesson matches that. Try another word.</p>}

      {present.map(id => {
        const group = shown.filter(card => card.category === id);
        if (group.length === 0) return null;
        return (
          <section key={id} className={styles.cardGroup} aria-label={CATEGORY_NAMES[id]}>
            <h2 className={styles.cardGroupTitle}>{CATEGORY_NAMES[id]}</h2>
            <ol className={styles.lessonList}>
              {group.map(card => {
                const mark = save.lessons[card.id]?.state;
                return (
                  <li key={card.id}>
                    <button type="button" className={`${styles.lessonRow} ${styles.cardRow}`} onClick={() => { playClick(); onOpen(card.id); }}>
                      <span className={styles.rowIcon} aria-hidden="true"><ModifierIcon id={card.id} size={28} /></span>
                      <span className={styles.rowName}>{card.name}</span>
                      <span className={styles.rowMin}>Tier {card.tier}</span>
                      <span
                        className={mark === 'done' ? styles.stateDone : mark === 'skipped' ? styles.stateSkipped : styles.stateNew}
                        aria-label={mark === 'done' ? 'done' : mark === 'skipped' ? 'skipped' : 'new'}
                      >
                        {mark === 'done' ? '✓' : mark === 'skipped' ? '–' : 'New'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      {waiting > 0 && <p className={styles.cardsComing}>{waiting} more cards are on the chalkboard. Their lessons come soon.</p>}
    </>
  );
}
