import type { CSSProperties, ReactNode } from 'react';
import belltower from '../../assets/park/belltower-idle.webp';
import clocktower from '../../assets/park/clocktower-idle.webp';
import styles from './TowerCard.module.css';

/** The park's own towers, one still frame of each sheet (ParkArt.tsx: 5 frames across). */
const ART: Partial<Record<number, { src: string; w: number; h: number }>> = {
  1: { src: belltower, w: 48, h: 128 },
  2: { src: clocktower, w: 64, h: 160 },
};

/** A plain wooden tower for the towers that have no park sprite yet. */
function TowerGlyph() {
  return (
    <svg className={styles.glyph} viewBox="0 0 48 96" aria-hidden="true">
      <path d="M24 4 L36 22 H12 Z" fill="currentColor" />
      <rect x="14" y="22" width="20" height="62" fill="currentColor" />
      <rect x="20" y="34" width="8" height="10" rx="4" fill="#f7ecd4" />
      <rect x="20" y="54" width="8" height="10" rx="4" fill="#f7ecd4" />
      <rect x="19" y="72" width="10" height="12" rx="5" fill="#f7ecd4" />
      <rect x="8" y="84" width="32" height="6" fill="currentColor" />
    </svg>
  );
}

/** One tower on the Story start screen: its picture, its line, and the Start plank. */
export default function TowerCard({ tower, lede, children }: { tower: number; lede: string; children: ReactNode }) {
  const art = ART[tower];
  return (
    <div className={`park-card ${styles.card}`}>
      <div className={styles.art} aria-hidden="true">
        {art ? (
          <span
            className={styles.sprite}
            style={{ '--sheet': `url(${art.src})`, aspectRatio: `${art.w} / ${art.h}` } as CSSProperties}
          />
        ) : (
          <TowerGlyph />
        )}
      </div>
      <div className={styles.body}>
        <p className={styles.lede}>{lede}</p>
        {children}
      </div>
    </div>
  );
}
