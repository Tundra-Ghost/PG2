import PortraitArt from '../CharacterAvatar/PortraitArt';
import { useEffect, useState } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import styles from './VsIntro.module.css';

export interface VsSide {
  name: string;
  /** Avatar URL (pixel art or an uploaded photo). */
  avatar?: string | null;
  /** A short line under the name: a rating, or who they are. */
  sub?: string | null;
  /** Story sprite URLs resolve to the painted cast. Photos are drawn as they are. */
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

/** How long the vs-screen stays up, in ms at Normal speed. */
export const VS_INTRO_MS = 1200;

/** How long it stays up now: scaled by Animation Speed, and none with Reduce Motion (it never opens). */
export function vsIntroMs(): number {
  return prefersCalm() ? 0 : VS_INTRO_MS * motionScale();
}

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
  }, [introKey, skip]);
  // Its own effect, so a re-run of the one above can never leave it open.
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setOpen(false), vsIntroMs());
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(t); window.removeEventListener('keydown', onKey); };
  }, [open]);
  if (!open) return null;
  return (
    <div
      className={styles.backdrop}
      aria-hidden="true"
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
        {side.avatar ? <PortraitArt src={side.avatar} className={side.pixel ? styles.pixel : styles.photo} /> : <span className={styles.initial}>{side.name.slice(0, 1).toUpperCase()}</span>}
      </span>
      <span className={styles.name}>{side.name}</span>
      {side.sub && <span className={styles.sub}>{side.sub}</span>}
    </div>
  );
}
