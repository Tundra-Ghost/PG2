import { useState } from 'react';
import { houseRuleViews, type GameState, type HouseRuleView } from '@pigeon-chess/game-core';
import styles from './HouseRuleChips.module.css';

/**
 * The enemy's House Rules in a match (docs/design/story-run-shop.md section
 * 2.3): a chip each with a padlock, the name, "Enemy only" and a countdown.
 * Tap (or hover on desktop) to read the rule in two short lines.
 * Placeholder padlock glyph until the artist's icons (task 20).
 */

export function houseStatusText(view: Pick<HouseRuleView, 'status' | 'inRounds'>): string {
  switch (view.status) {
    case 'announced':
      return view.inRounds && view.inRounds > 1 ? `In ${view.inRounds} rounds` : 'In 1 round';
    case 'active':
      return 'Now';
    case 'used':
      return 'Used';
    case 'passive':
      return view.inRounds ? `${view.inRounds} round${view.inRounds === 1 ? '' : 's'} left` : 'Always on';
    default:
      return 'Ready';
  }
}

export default function HouseRuleChips({ state }: { state: GameState }) {
  const views = houseRuleViews(state);
  const [open, setOpen] = useState<string | null>(null);
  if (!views.length) return null;
  return (
    <section className={styles.strip} aria-label="Enemy House Rules">
      <ul className={styles.chips}>
        {views.map(v => (
          <li key={v.id}>
            <button
              type="button"
              className={`${styles.chip} ${v.status === 'announced' || v.status === 'active' ? styles.hot : ''} ${v.status === 'used' ? styles.used : ''}`}
              aria-expanded={open === v.id}
              onClick={() => setOpen(o => (o === v.id ? null : v.id))}
              onMouseEnter={() => setOpen(v.id)}
              onMouseLeave={() => setOpen(o => (o === v.id ? null : o))}
            >
              <span className={styles.lock} aria-hidden="true">🔒</span>
              <span className={styles.name}>{v.name}</span>
              <span className={styles.status}>{houseStatusText(v)}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && (() => {
        const v = views.find(x => x.id === open);
        return v ? (
          <p className={styles.hold} role="note">
            <strong>{v.name}</strong> ({v.label}): {v.hold[0]} {v.hold[1]}
          </p>
        ) : null;
      })()}
    </section>
  );
}
