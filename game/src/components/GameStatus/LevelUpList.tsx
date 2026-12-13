import { playClick } from '../../sound';
import type { CSSProperties } from 'react';
import { levelUpLine, masteryBarAt, type LevelUpRow } from '../../levelUps';
import { STAGGER_MS, useMasteryFill } from './masteryFill';
import { REVEAL, useRevealState } from './reveal';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import styles from './GameStatus.module.css';

/** Rows shown before the rest are summed up in one line. */
const MAX_ROWS = 3;

interface LevelUpListProps {
  rows: LevelUpRow[];
  /** Opens the card in the Scrapbook's Card Mastery page, to pick its Style or Quirk. */
  onPick: (cardId: string) => void;
  /** Closes the list. A card with an open pick keeps its "New" mark in the Scrapbook. */
  onLater: () => void;
}

/**
 * The level-up list on the result card (docs/design/modifier-upgrades.md 6.1):
 * one row per card that gained Mastery, never a stack of popups. A row that
 * opened a Style or Quirk has a Pick button.
 */
export default function LevelUpList({ rows, onPick, onLater }: LevelUpListProps) {
  if (rows.length === 0) return null;
  const picks = rows.some(row => row.unlocked.length > 0);
  // The card must fit a short screen: new picks and level-ups come first, the rest share one line.
  const shown = rows.slice(0, MAX_ROWS);
  const more = rows.length - shown.length;
  return (
    <section className={styles.levelUps} aria-labelledby="level-ups-title" data-level-ups="">
      <h3 id="level-ups-title" className={`${styles.levelUpsTitle} ${styles.revealRow}`} style={{ '--i': 0 } as CSSProperties}>Card Mastery</h3>
      <ul className={styles.levelUpRows}>
        {shown.map((row, index) => (
          <li key={row.id} className={`${styles.levelUpRow} ${styles.revealRow}`} style={{ '--i': index + 1 } as CSSProperties}>
            <ModifierIcon id={row.id} size={32} className={styles.levelUpIcon} />
            <span className={styles.levelUpText}>
              <span className={styles.levelUpName}>{row.name}</span>
              <FillingMastery row={row} index={index} />
            </span>
            {row.unlocked.length > 0 && (
              <button
                type="button"
                className={styles.levelUpPick}
                aria-label={`Pick a ${row.unlocked.includes('quirk') ? 'Quirk' : 'Style'} for ${row.name}`}
                onClick={() => {
                  playClick();
                  onPick(row.id);
                }}
              >
                Pick
              </button>
            )}
          </li>
        ))}
      </ul>
      {more > 0 && <p className={styles.levelUpMore}>{more === 1 ? '1 more card gained XP.' : `${more} more cards gained XP.`} See them in the Scrapbook.</p>}
      {picks && (
        <button
          type="button"
          className={styles.overlayLink}
          onClick={() => {
            playClick();
            onLater();
          }}
        >
          Later
        </button>
      )}
    </section>
  );
}

/**
 * The row's line and bar, filling from the card's old XP to its new (useMasteryFill): on a
 * level-up the bar flashes, starts again from empty and the level in the line ticks up. Until the
 * fill reaches the final level the line shows no pick and is hidden from screen readers (the bar
 * carries the values). Reduce Motion: the final row at once.
 */
function FillingMastery({ row, index }: { row: LevelUpRow; index: number }) {
  // On the result card's entrance the bar fills as its row rises in; a tap shows the end.
  const reveal = useRevealState();
  const fill = useMasteryFill(Math.max(0, row.xp - row.gained), row.xp, index, `${row.id}:${row.xp}`, {
    // Row `index` rises at rowsAt + (index + 1) steps (the heading goes first); its fill starts then.
    delayMs: reveal.on ? REVEAL.rowsAt + STAGGER_MS : 0,
    skip: reveal.on && reveal.skipped,
  });
  const shownLevel = Math.min(masteryBarAt(row, fill.xp)?.level ?? row.level, row.level);
  const filling = shownLevel < row.level;
  return (
    <>
      <span className={styles.levelUpLine} aria-hidden={filling || undefined}>
        {filling ? `+${row.gained} XP · Mastery ${shownLevel}` : levelUpLine(row)}
      </span>
      <MasteryBar row={row} shownXp={fill.xp} flash={fill.flash} />
    </>
  );
}

/**
 * The bar to the next Mastery (the Scrapbook's data): what the card had before this match, then what
 * this match added, striped. It draws from a running XP total, so the animator can count `shownXp` up
 * from the old total to `row.xp` (the bar wraps and the level ticks up on its own) and set `flash` when
 * it crosses a level. The track carries data-mastery-bar, data-flash, and the CSS properties
 * --mastery-from and --mastery-to (percents of the bar).
 */
export function MasteryBar({ row, shownXp = row.xp, flash = false }: { row: LevelUpRow; shownXp?: number; flash?: boolean }) {
  const bar = masteryBarAt(row, shownXp);
  const to = bar ? (bar.into / bar.need) * 100 : 100;
  const from = bar ? (bar.beforeInto / bar.need) * 100 : 100;
  return (
    <span
      className={styles.levelUpBar}
      data-mastery-bar=""
      {...(flash ? { 'data-flash': '' } : {})}
      style={{ '--mastery-from': from, '--mastery-to': to } as CSSProperties}
      role="progressbar"
      aria-label={`${row.name} Mastery`}
      aria-valuemin={0}
      aria-valuemax={bar?.need ?? 1}
      aria-valuenow={bar?.into ?? 1}
      aria-valuetext={bar ? `${bar.into} of ${bar.need} XP to Mastery ${bar.level + 1}, ${row.leveledUp && bar.level === row.level ? `Mastery ${row.level} reached this game` : `${bar.into - bar.beforeInto} from this game`}` : 'Mastered'}
    >
      <span className={styles.levelUpFill} />
      <span className={styles.levelUpGain} />
    </span>
  );
}
