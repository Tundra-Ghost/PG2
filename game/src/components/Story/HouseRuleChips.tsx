import { useEffect, useRef, useState } from 'react';
import { motionScale } from '../../settings';
import { houseRuleViews, type GameState, type HouseRuleView } from '@pigeon-chess/game-core';
import { ShopIcon } from '../ModifierIcon/ModifierIcon';
import styles from './HouseRuleChips.module.css';

/**
 * The enemy's House Rules in a match (docs/design/story-run-shop.md section
 * 2.3): a chip each with a padlock, the name, "Enemy only" and a countdown.
 * Tap (or hover on desktop) to read the rule in two short lines.
 */

export function houseStatusText(view: Pick<HouseRuleView, 'status' | 'inRounds'>): string {
  switch (view.status) {
    case 'announced':
      return view.inRounds && view.inRounds > 1 ? `In ${view.inRounds} rounds` : 'In 1 round';
    case 'active':
      // An effect that runs from the start (No Tricks) counts down the rounds it still runs.
      return view.inRounds ? `${view.inRounds} round${view.inRounds === 1 ? '' : 's'} left` : 'Now';
    case 'used':
      return 'Used';
    case 'passive':
      return view.inRounds ? `${view.inRounds} round${view.inRounds === 1 ? '' : 's'} left` : 'In play';
    default:
      return 'Not used yet';
  }
}

export default function HouseRuleChips({ state }: { state: GameState }) {
  const views = houseRuleViews(state);
  const [open, setOpen] = useState<string | null>(null);
  // A rule that just fired (its status turned to active) flashes once (300 ms), then the class is cleared.
  const last = useRef(new Map<string, string>());
  const [fired, setFired] = useState<ReadonlySet<string>>(new Set());
  const statusKey = views.map(v => `${v.id}:${v.status}`).join();
  useEffect(() => {
    const now = new Set(views.filter(v => v.status === 'active' && last.current.has(v.id) && last.current.get(v.id) !== 'active').map(v => v.id));
    last.current = new Map(views.map(v => [v.id, v.status]));
    if (!now.size) return;
    setFired(now);
    const t = window.setTimeout(() => setFired(new Set()), 400 * motionScale());
    return () => window.clearTimeout(t);
    // Only a status change matters, not every new GameState.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusKey]);
  if (!views.length) return null;
  return (
    <section className={styles.strip} aria-label="Enemy House Rules">
      <ul className={styles.chips}>
        {views.map(v => (
          <li key={v.id}>
            <button
              type="button"
              className={`${styles.chip} ${v.status === 'announced' || v.status === 'active' ? styles.hot : ''} ${v.status === 'used' ? styles.used : ''} ${fired.has(v.id) ? styles.fired : ''}`}
              aria-expanded={open === v.id}
              aria-controls="house-rule-text"
              onClick={() => setOpen(o => (o === v.id ? null : v.id))}
              // Hover reads it on a desktop only: a tap's emulated mouse events would open and shut it at once.
              onPointerEnter={e => e.pointerType === 'mouse' && setOpen(v.id)}
              onPointerLeave={e => e.pointerType === 'mouse' && setOpen(o => (o === v.id ? null : o))}
            >
              <ShopIcon id={v.id} size={22} className={styles.lock} />
              <span className={styles.name}>{v.name}</span>
              <span className={styles.status}>{houseStatusText(v)}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && (() => {
        const v = views.find(x => x.id === open);
        return v ? (
          <p className={styles.hold} role="note" id="house-rule-text">
            <strong>{v.name}</strong> ({v.label}): {v.hold[0]} {v.hold[1]}
          </p>
        ) : null;
      })()}
    </section>
  );
}
