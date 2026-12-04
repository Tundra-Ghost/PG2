import { playClick } from '../../sound';
import { levelUpLine, type LevelUpRow } from '../../levelUps';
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
      <h3 id="level-ups-title" className={styles.levelUpsTitle}>Card Mastery</h3>
      <ul className={styles.levelUpRows}>
        {shown.map(row => (
          <li key={row.id} className={styles.levelUpRow}>
            <span className={styles.levelUpText}>
              <span className={styles.levelUpName}>{row.name}</span>
              <span className={styles.levelUpLine}>{levelUpLine(row)}</span>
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
