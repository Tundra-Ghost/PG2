import styles from './ParkFallback.module.css';

/**
 * Shown for the moment the Park chunk and its art load. It is in the main bundle and draws no
 * images: the day sky, the title sign and a working List button.
 */
export default function ParkFallback({ onList }: { onList: () => void }) {
  return (
    <main className={styles.root} aria-label="Park menu" aria-busy="true">
      <header className={styles.top}>
        <button type="button" className={styles.plank} onClick={onList}>
          List
        </button>
        <h1 className={styles.title}>Pigeon Chess</h1>
        <span className={styles.spacer} aria-hidden="true" />
      </header>
      <div className={styles.lawn} aria-hidden="true" />
    </main>
  );
}
