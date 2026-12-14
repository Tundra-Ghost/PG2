import styles from './RunStats.module.css';

interface RunStatsProps {
  composure: number;
  maxComposure: number;
  feathers: number;
  /** 0 to 100. */
  madness: number;
  /** Its state's name ("Composed", "Unsettled" and so on). */
  madnessState: string;
  floor: number;
  floors: number;
}

/**
 * The run's numbers at the top of every Story screen (#971): Composure as hearts, Feathers with a
 * feather, a Madness meter and a floor bar. Each keeps its number in text, so nothing reads by the
 * picture alone, and the pictures are hidden from screen readers.
 */
export default function RunStats({ composure, maxComposure, feathers, madness, madnessState, floor, floors }: RunStatsProps) {
  const mad = Math.max(0, Math.min(100, madness));
  return (
    <div className={styles.stats} role="group" aria-label="Run status">
      <div className={styles.stat}>
        <span className={styles.label}>Composure</span>
        <span className={styles.value}>
          <span className={styles.hearts} aria-hidden="true">
            {Array.from({ length: maxComposure }, (_, i) => (
              <Heart key={i} full={i < composure} />
            ))}
          </span>
          <strong>
            {composure}/{maxComposure}
          </strong>
        </span>
      </div>
      <div className={styles.stat}>
        <span className={styles.label}>Feathers</span>
        <span className={styles.value}>
          <Feather />
          <strong>{feathers}</strong>
        </span>
      </div>
      <div className={styles.stat}>
        <span className={styles.label}>Madness</span>
        <span className={`${styles.value} ${styles.meterValue}`}>
          <span className={styles.meter} aria-hidden="true">
            <span className={styles.meterFill} style={{ width: `${mad}%` }} />
          </span>
          <strong>{madness}</strong>
        </span>
        <span className={styles.note}>{madnessState}</span>
      </div>
      <div className={styles.stat}>
        <span className={styles.label}>Floor</span>
        <span className={`${styles.value} ${styles.meterValue}`}>
          <span className={styles.meter} aria-hidden="true">
            <span className={styles.meterFill} style={{ width: `${floors > 0 ? (Math.max(0, Math.min(floor, floors)) / floors) * 100 : 0}%` }} />
          </span>
          <strong>
            {Math.min(floor, floors)}/{floors}
          </strong>
        </span>
      </div>
    </div>
  );
}

/** A heart, filled for Composure left and an outline for Composure lost (shape, not colour alone). */
function Heart({ full }: { full: boolean }) {
  return (
    <svg className={styles.icon} viewBox="0 0 16 16" width="18" height="18" focusable="false">
      <path
        d="M8 14 L2.3 8.3 A3.3 3.3 0 0 1 8 3.6 A3.3 3.3 0 0 1 13.7 8.3 Z"
        fill={full ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Feather() {
  return (
    <svg className={styles.icon} viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M13.5 2.5 C8 3 4.5 6.5 4 12 L6.5 9.5 L9.5 9 L8 8 C10.5 7.5 12.5 5.5 13.5 2.5 Z" fill="currentColor" />
      <path d="M2.5 13.5 L8.5 7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
