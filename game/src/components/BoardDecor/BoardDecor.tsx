import gilded from '../../assets/boards/gilded-gerald.png';
import styles from './BoardDecor.module.css';

/**
 * Mythic board decorations (docs/progression.md section 4). Each sits in its
 * own strip outside the board frame, so it never covers a square or a label.
 * The sparkle is the Mythic's animated touch; Reduce Motion stops it.
 * Decoration only (aria-hidden).
 */
export type BoardDecorId = 'gerald' | 'moon';

export default function BoardDecor({ decor }: { decor: BoardDecorId }) {
  if (decor === 'gerald') {
    return (
      <span className={`${styles.decor} ${styles.gerald}`} aria-hidden="true">
        <img src={gilded} alt="" className={styles.statue} draggable={false} />
        <i className={styles.glint} />
        <i className={`${styles.glint} ${styles.glint2}`} />
      </span>
    );
  }
  return (
    <span className={`${styles.decor} ${styles.moon}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" width="100%" height="100%" focusable="false" className={styles.crescent}>
        <path d="M15.5 3.2A9 9 0 1 0 20.8 16 7.2 7.2 0 0 1 15.5 3.2z" fill="#eef2fb" stroke="#9fb0cc" strokeWidth="1" />
      </svg>
      <i className={styles.star} />
      <i className={`${styles.star} ${styles.star2}`} />
      <i className={`${styles.star} ${styles.star3}`} />
    </span>
  );
}
