import type { CSSProperties, ReactNode } from 'react';
import { CATEGORY_COLORS, getQuirk, type ModifierCard } from '@pigeon-chess/game-core';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import styles from './DraftSide.module.css';

export interface DraftSideProps {
  /** 'you' or 'them': sets the accent and the words read out. */
  who: 'you' | 'them';
  name: string;
  /** The pigeon (or bot portrait) as an image. None: the name's first letter. */
  avatar: string | null;
  cards: ModifierCard[];
  /** Points budget. Undefined in practice, which has none. */
  budget?: number;
  /** Most picks. Undefined in practice. */
  max?: number;
  /** A short state under the name: "Your pick", "Picking", "Ready". */
  status?: string;
  /** Marks the side as the one drafting now. */
  active?: boolean;
  /** Extra badge, such as "Random". */
  badge?: string;
  empty: string;
  /** Opens a picked card's full rules. */
  onOpen: (card: ModifierCard) => void;
  /** This side's Quirk per card (modifier-upgrades.md 6.2), shown under the card's name. */
  quirks?: Record<string, string>;
  /** Present when this side may take a pick back. */
  onRemove?: (card: ModifierCard) => void;
  /** Why a pick can't be taken back right now. The button stays, so rows don't jump. */
  removeBlocker?: (card: ModifierCard) => string | null;
  /** Buttons under the list (your side's Random and Start match). */
  children?: ReactNode;
  className?: string;
  id?: string;
}

export function costText(cost: number): string {
  if (cost > 0) return `+${cost}`;
  return String(cost);
}

/** One player's draft: who they are, their points, and their picks as compact rows. */
export function DraftSide({
  who, name, avatar, cards, budget, max, status, active, badge, empty, quirks, onOpen, onRemove, removeBlocker, children, className, id,
}: DraftSideProps) {
  const used = cards.reduce((sum, card) => sum + card.cost, 0);
  const left = budget === undefined ? undefined : budget - used;
  const pct = budget ? Math.min(100, Math.max(0, (used / budget) * 100)) : 0;
  const owner = who === 'you' ? 'your' : `${name}'s`;
  return (
    <section
      id={id}
      className={`${styles.side} ${who === 'you' ? styles.you : styles.them} ${active ? styles.active : ''} ${className ?? ''}`}
      aria-label={who === 'you' ? `Your draft, ${name}` : `${name}'s draft`}
    >
      <header className={styles.head}>
        <span className={styles.avatar} aria-hidden="true">
          {avatar ? <img src={avatar} alt="" /> : name.slice(0, 1).toUpperCase()}
        </span>
        <span className={styles.who}>
          <span className={styles.name}>{name}</span>
          {(status || badge) && (
            <span className={styles.status} aria-live="polite">
              {status}
              {badge && <span className={styles.badge}>{badge}</span>}
            </span>
          )}
        </span>
        <span className={styles.count}>
          <span aria-hidden="true">{max === undefined ? cards.length : `${cards.length}/${max}`}</span>
          <span className={styles.srOnly}>{max === undefined ? `${cards.length} picks` : `${cards.length} of ${max} picks`}</span>
        </span>
      </header>

      {budget !== undefined && left !== undefined && (
        <div className={styles.points}>
          <div className={styles.pointsLabel}>
            <span>{used} used</span>
            <span className={left < 0 ? styles.over : styles.left}>{left} left</span>
          </div>
          <div
            className={styles.track}
            role="meter"
            aria-label={`${owner} points`}
            aria-valuemin={0}
            aria-valuemax={budget}
            aria-valuenow={Math.min(budget, Math.max(0, used))}
            aria-valuetext={`${used} of ${budget} points used, ${left} left`}
          >
            <div className={styles.fill} style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {cards.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ul className={styles.rows}>
          {cards.map(card => {
            const quirk = quirks?.[card.id] ? getQuirk(quirks[card.id]) : undefined;
            return (
            <li key={card.id} className={styles.row} style={{ '--cat': CATEGORY_COLORS[card.category] } as CSSProperties}>
              <button
                type="button"
                className={styles.rowMain}
                onClick={() => onOpen(card)}
                aria-label={`Read ${card.name}, ${costText(card.cost)} points${quirk ? `. ${who === 'you' ? 'Your' : 'Their'} Quirk: ${quirk.name}` : ''}`}
              >
                <ModifierIcon id={card.id} size={20} className={styles.rowIcon} />
                <span className={styles.rowText}>
                  <span className={styles.rowName}>{card.name}</span>
                  {quirk && <span className={styles.rowQuirk}>Quirk: {quirk.name}</span>}
                </span>
                <span className={`${styles.rowCost} ${card.cost < 0 ? styles.refund : ''}`}>{costText(card.cost)}</span>
              </button>
              {onRemove && (() => {
                const blocked = removeBlocker?.(card) ?? null;
                return (
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => { if (!blocked) onRemove(card); }}
                  aria-disabled={blocked ? 'true' : undefined}
                  title={blocked ?? undefined}
                  aria-label={`Remove ${card.name} from ${owner} draft${blocked ? `. ${blocked}` : ''}`}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  </svg>
                </button>
                );
              })()}
            </li>
            );
          })}
        </ul>
      )}
      {children}
    </section>
  );
}
