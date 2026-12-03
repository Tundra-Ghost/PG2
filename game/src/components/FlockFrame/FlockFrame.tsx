import styles from './FlockFrame.module.css';

/**
 * Tower 5 (the Pigeon Sanctum, docs/story/tower-5.md section 1): the Full Flock
 * look. A slate rim with an iridescent green and violet sheen in the frame only,
 * feathers tucked into the corners, and a few loose feathers drifting in the
 * margin, never over a square. The boss board is the Sanctum floor: the board is
 * inlaid in stone, with twelve perches in a row behind Black's side. Eleven
 * pigeons wear their bloc's badge; Gerald sits a little apart. Decoration only.
 */

export type FlockLook = 'flock' | 'flockBoss';

/** The perches, left to right, as they sit behind Black's back rank. Gerald is last, apart. */
const PERCHES = ['hawks', 'hawks', 'doves', 'crumbs', 'doves', 'doves', 'hawks', 'hawks', 'crumbs', 'crumbs', 'doves'] as const;

function Feather() {
  return (
    <svg viewBox="0 0 12 28" width="100%" height="100%" focusable="false">
      <path d="M6 27V6" className={styles.quill} />
      <path d="M6 3C1.5 7 1 14 2.5 21L6 24L9.5 21C11 14 10.5 7 6 3Z" className={styles.vane} />
      <path d="M6 9L3 7.5M6 13L2.5 11.5M6 17L3 15.5M6 9L9 7.5M6 13L9.5 11.5M6 17L9 15.5" className={styles.barbs} />
    </svg>
  );
}

function Pigeon({ bloc }: { bloc: (typeof PERCHES)[number] | 'gerald' }) {
  return (
    <svg viewBox="0 0 20 20" width="100%" height="100%" focusable="false">
      <path d="M3 13C3 9.5 6 8 9.5 8.5L12 6.5C14.5 5.5 16.5 7 16.5 9.5C16.5 12.5 14 15 10 15H5Z" className={styles.bird} />
      <path d="M16.3 8.8L18.6 9.6L16.3 10.4Z" className={styles.beak} />
      <circle cx="14.2" cy="8.6" r="0.9" className={styles.eye} />
      <path d="M11 9.5C12.5 10 13.5 11 13.8 12.3" className={styles.neck} />
      {bloc !== 'gerald' && <circle cx="8" cy="11.5" r="1.8" className={styles[bloc]} />}
      {bloc === 'gerald' && <path d="M10.5 6.2C11.5 4.6 15 4.3 16.4 6.2Z" className={styles.cap} />}
      <path d="M1 17H19" className={styles.rail} />
      <path d="M7 15V17M11 15V17" className={styles.feet} />
    </svg>
  );
}

export default function FlockFrame({ look }: { look: FlockLook }) {
  const boss = look === 'flockBoss';
  return (
    <div className={`${styles.rim} ${boss ? styles.stone : styles.sheen}`} aria-hidden="true">
      {!boss && <span className={styles.ring} />}
      {(['tl', 'tr', 'bl', 'br'] as const).map(c => (
        <span key={c} className={`${styles.corner} ${styles[c]}`}>
          <Feather />
        </span>
      ))}
      {!boss && (
        <>
          <span className={`${styles.loose} ${styles.looseA}`}>
            <Feather />
          </span>
          <span className={`${styles.loose} ${styles.looseB}`}>
            <Feather />
          </span>
          <span className={`${styles.loose} ${styles.looseC}`}>
            <Feather />
          </span>
        </>
      )}
      {boss && (
        <div className={styles.perches}>
          {PERCHES.map((bloc, i) => (
            <span key={i} className={styles.perch}>
              <Pigeon bloc={bloc} />
            </span>
          ))}
          <span className={`${styles.perch} ${styles.apart}`}>
            <Pigeon bloc="gerald" />
          </span>
        </div>
      )}
    </div>
  );
}
