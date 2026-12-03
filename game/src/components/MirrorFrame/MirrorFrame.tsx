import styles from './MirrorFrame.module.css';

/**
 * Tower 4 (the Mirror Palace): a silver mirror frame with a violet inner
 * line and gilt corners. A slow sheen crosses the top rail, and faint pawn
 * reflections sit in the margin, never on a square (docs/story/tower-4.md
 * section 1). Silver and violet only, so fog's cyan never blends into it.
 * The boss board is the treaty table: a green baize border, two inkwells and
 * a pen for each side. Decoration only.
 */

export type MirrorLook = 'mirror' | 'mirrorBoss';

function Corner() {
  return (
    <svg viewBox="0 0 20 20" width="100%" height="100%" focusable="false">
      <path d="M2 18V8c0-3.4 2.6-6 6-6h10" className={styles.gilt} />
      <circle cx="5" cy="5" r="2.2" className={styles.giltFill} />
      <path d="M9 2c0 3 1 4 4 4M2 9c3 0 4 1 4 4" className={styles.gilt} />
    </svg>
  );
}

function Pawn() {
  return (
    <svg viewBox="0 0 12 16" width="100%" height="100%" focusable="false">
      <circle cx="6" cy="4" r="2.6" />
      <path d="M4 7h4l-.3 1.2c.8 1.8 1.8 3.2 3 4.2V15H1.3v-2.6c1.2-1 2.2-2.4 3-4.2z" />
    </svg>
  );
}

function Inkwell() {
  return (
    <svg viewBox="0 0 24 20" width="100%" height="100%" focusable="false">
      <ellipse cx="12" cy="17" rx="10" ry="2.6" className={styles.inkBase} />
      <path d="M5 16c0-6 2-9 7-9s7 3 7 9z" className={styles.inkGlass} />
      <rect x="9" y="4" width="6" height="4" rx="1" className={styles.inkBase} />
    </svg>
  );
}

function Pen() {
  return (
    <svg viewBox="0 0 40 10" width="100%" height="100%" focusable="false">
      <path d="M2 5l6-3h26l4 3-4 3H8z" className={styles.pen} />
      <path d="M2 5l6-3v6z" className={styles.nib} />
      <rect x="22" y="2" width="2" height="6" className={styles.giltFill} />
    </svg>
  );
}

export default function MirrorFrame({ look }: { look: MirrorLook }) {
  const boss = look === 'mirrorBoss';
  return (
    <div className={`${styles.rim} ${boss ? styles.boss : ''}`} aria-hidden="true">
      {!boss && <span className={styles.sheen} />}
      {(['tl', 'tr', 'bl', 'br'] as const).map(c => (
        <span key={c} className={`${styles.corner} ${styles[c]}`}>
          <Corner />
        </span>
      ))}
      {!boss && (
        <>
          <span className={`${styles.ghost} ${styles.ghostTop}`}>
            <Pawn />
          </span>
          <span className={`${styles.ghost} ${styles.ghostBottom}`}>
            <Pawn />
          </span>
        </>
      )}
      {boss && (
        <>
          <span className={`${styles.inkwell} ${styles.inkTop}`}>
            <Inkwell />
          </span>
          <span className={`${styles.pen} ${styles.penTop}`}>
            <Pen />
          </span>
          <span className={`${styles.inkwell} ${styles.inkBottom}`}>
            <Inkwell />
          </span>
          <span className={`${styles.pen} ${styles.penBottom}`}>
            <Pen />
          </span>
        </>
      )}
    </div>
  );
}
