import type { CSSProperties, ReactNode } from 'react';
import belltower from '../../assets/park/belltower-idle.webp';
import clocktower from '../../assets/park/clocktower-idle.webp';
import palmhouse from '../../assets/story/tower3-palmhouse.webp';
import mirrorTower from '../../assets/story/tower4-mirror.webp';
import sanctum from '../../assets/story/tower5-sanctum.webp';
import styles from './TowerCard.module.css';

/** Each tower's picture. Towers 1 and 2 are the park's own towers, one still frame of a
    5-frame sheet (ParkArt.tsx); towers 3 to 5 are single PixelLab frames in the same style. */
const ART: Partial<Record<number, { src: string; w: number; h: number; frames: number }>> = {
  1: { src: belltower, w: 48, h: 128, frames: 5 },
  2: { src: clocktower, w: 64, h: 160, frames: 5 },
  3: { src: palmhouse, w: 64, h: 160, frames: 1 },
  4: { src: mirrorTower, w: 64, h: 160, frames: 1 },
  5: { src: sanctum, w: 64, h: 160, frames: 1 },
};

/** One tower on the Story start screen: its picture, its line, and the Start plank. */
export default function TowerCard({ tower, lede, children }: { tower: number; lede: string; children: ReactNode }) {
  const art = ART[tower];
  return (
    <div className={`park-card ${styles.card}`}>
      <div className={styles.art} aria-hidden="true">
        {art && (
          <span
            className={styles.sprite}
            style={{ '--sheet': `url(${art.src})`, '--frames': art.frames, aspectRatio: `${art.w} / ${art.h}` } as CSSProperties}
          />
        )}
      </div>
      <div className={styles.body}>
        <p className={styles.lede}>{lede}</p>
        {children}
      </div>
    </div>
  );
}
