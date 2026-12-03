import styles from './GardenFrame.module.css';

/**
 * Tower 3 (the Old Palm House): moss on the board frame, with a fern and
 * mushrooms in the frame corners and spores drifting just outside the edge
 * (docs/story/tower-3.md section 1). The boss board is the Groundskeeper's own
 * raised bed: a wooden frame with her trowel and watering can on the rim.
 * Drawn just outside the squares, never over one. Decoration only.
 */

export type GardenLook = 'garden' | 'gardenBoss';

/** Spores: [side, position along it in %, delay in s]. Outside the frame only. */
const SPORES: ReadonlyArray<readonly [string, number, number]> = [
  ['top', 22, 0],
  ['top', 71, 3.2],
  ['right', 38, 1.4],
  ['bottom', 56, 4.1],
  ['left', 64, 2.3],
];

function Fern() {
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" focusable="false">
      <path d="M4 30C10 20 18 12 30 6" className={styles.stem} />
      {[0, 1, 2, 3, 4].map(i => {
        const t = 0.18 + i * 0.17;
        const x = 4 + 26 * t;
        const y = 30 - 24 * t - 3 * Math.sin(t * 3);
        return (
          <g key={i}>
            <ellipse cx={x - 2} cy={y - 3} rx={4.4 - i * 0.5} ry="1.6" transform={`rotate(-70 ${x} ${y})`} className={styles.frond} />
            <ellipse cx={x + 3} cy={y + 1} rx={4.4 - i * 0.5} ry="1.6" transform={`rotate(10 ${x} ${y})`} className={styles.frond} />
          </g>
        );
      })}
    </svg>
  );
}

function Mushrooms() {
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" focusable="false">
      <rect x="9" y="18" width="4" height="10" rx="1" className={styles.mushStem} />
      <path d="M3 19c0-5 4-8 8-8s8 3 8 8z" className={styles.cap} />
      <circle cx="8" cy="15.5" r="1.3" className={styles.spot} />
      <circle cx="13" cy="14.5" r="1" className={styles.spot} />
      <rect x="21" y="22" width="3" height="7" rx="1" className={styles.mushStem} />
      <path d="M17 23c0-3.4 2.6-5.4 5.5-5.4S28 19.6 28 23z" className={styles.cap} />
    </svg>
  );
}

function Trowel() {
  return (
    <svg viewBox="0 0 40 16" width="100%" height="100%" focusable="false">
      <rect x="1" y="5" width="13" height="6" rx="3" className={styles.handle} />
      <rect x="13" y="7" width="5" height="2" className={styles.metalDark} />
      <path d="M18 8c4-6 14-6 21 0-7 6-17 6-21 0z" className={styles.metal} />
    </svg>
  );
}

function WateringCan() {
  return (
    <svg viewBox="0 0 40 28" width="100%" height="100%" focusable="false">
      <path d="M26 12l12-8 1.5 2.4L29 16z" className={styles.can} />
      <rect x="6" y="9" width="21" height="17" rx="3" className={styles.can} />
      <path d="M10 9c0-6 13-6 13 0" className={styles.canHandle} />
      <rect x="6" y="14" width="21" height="3" className={styles.canBand} />
    </svg>
  );
}

export default function GardenFrame({ look }: { look: GardenLook }) {
  const boss = look === 'gardenBoss';
  return (
    <div className={`${styles.rim} ${boss ? styles.boss : ''}`} aria-hidden="true">
      <span className={`${styles.moss} ${styles.mossTop}`} />
      <span className={`${styles.moss} ${styles.mossLeft}`} />
      <span className={`${styles.moss} ${styles.mossBottom}`} />
      <span className={`${styles.corner} ${styles.fern}`}>
        <Fern />
      </span>
      <span className={`${styles.corner} ${styles.mushrooms}`}>
        <Mushrooms />
      </span>
      {boss && (
        <>
          <span className={styles.trowel}>
            <Trowel />
          </span>
          <span className={styles.wateringCan}>
            <WateringCan />
          </span>
        </>
      )}
      {SPORES.map(([side, at, delay]) => (
        <span
          key={`${side}${at}`}
          className={`${styles.spore} ${styles[side]}`}
          style={{ [side === 'top' || side === 'bottom' ? 'left' : 'top']: `${at}%`, animationDelay: `${delay}s` }}
        />
      ))}
    </div>
  );
}
