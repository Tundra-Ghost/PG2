import { useEffect, useState } from 'react';
import { prefersCalm } from '../../settings';
import styles from './VsIntro.module.css';

export interface VsSide {
  name: string;
  /** Avatar URL (pixel art or an uploaded photo). */
  avatar?: string | null;
  /** A short line under the name: a rating, or who they are. */
  sub?: string | null;
  /** Pixel-art avatar: scaled up crisp and cropped to the head. Photos are drawn as they are. */
  pixel?: boolean;
}

interface VsIntroProps {
  /** Shows once per key (a game id or room id). */
  introKey: string;
  left: VsSide;
  right: VsSide;
  /** The opponent's one-line taunt. */
  line?: string | null;
  /** Skip it (Bullet). Reduce Motion always skips it. */
  skip?: boolean;
}

/** How long the vs-screen stays up, in ms. */
export const VS_INTRO_MS = 1200;

const seen = new Set<string>();

/**
 * A short vs-screen before a story or ranked match. It sits on top of the
 * match and never holds it up: the game and clock run underneath, and a tap
 * anywhere closes it.
 */
export default function VsIntro({ introKey, left, right, line, skip }: VsIntroProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (skip || seen.has(introKey) || prefersCalm()) return;
    seen.add(introKey);
    setOpen(true);
    const t = window.setTimeout(() => setOpen(false), VS_INTRO_MS);
    return () => window.clearTimeout(t);
  }, [introKey, skip]);
  if (!open) return null;
  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-label={`${left.name} versus ${right.name}`}
      onPointerDown={() => setOpen(false)}
      data-vs=""
    >
      <div className={`${styles.band} on-dark`}>
        <Side side={left} className={styles.left} />
        <span className={styles.vs} aria-hidden="true">VS</span>
        <Side side={right} className={styles.right} />
      </div>
      {line && <p className={`${styles.line} on-dark`}>&ldquo;{line}&rdquo;</p>}
    </div>
  );
}

function Side({ side, className }: { side: VsSide; className: string }) {
  return (
    <div className={`${styles.side} ${className}`}>
      <span className={styles.portrait} aria-hidden="true">
        {side.avatar ? <img src={side.avatar} alt="" className={side.pixel ? styles.pixel : styles.photo} /> : <span className={styles.initial}>{side.name.slice(0, 1).toUpperCase()}</span>}
      </span>
      <span className={styles.name}>{side.name}</span>
      {side.sub && <span className={styles.sub}>{side.sub}</span>}
    </div>
  );
}
