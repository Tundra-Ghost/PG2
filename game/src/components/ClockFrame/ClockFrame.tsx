import type { CSSProperties } from 'react';
import styles from './ClockFrame.module.css';

/**
 * Tower 2 (the Clocktower): a brass bezel drawn just outside the board frame
 * (docs/story/tower-2.md section 1). Twelve hour marks; the mark for the
 * current round is lit, one hour per round, then round again. A small dial
 * in the corner shows the same hour with its hand. A gear turns slowly in the
 * corner. The boss board is the back of the great clock face: light comes
 * through the numerals onto the bezel. Nothing is drawn over a square.
 * Decoration only: the round is also in the move list.
 */

export type FrameLook = 'clock' | 'clockBoss';

const NUMERALS: Record<number, string> = { 0: 'XII', 3: 'III', 6: 'VI', 9: 'IX' };

/** The lit hour mark for a round: round 1 is one o'clock, round 12 is twelve (mark 0). */
export function hourOfRound(round: number): number {
  return ((Math.max(1, Math.floor(round)) % 12) + 12) % 12;
}

/** Where hour mark `h` sits on a square bezel, in percent of its box (12 at the top middle). */
export function markPosition(h: number): { x: number; y: number; angle: number } {
  const angle = (h / 12) * 360;
  const rad = (angle * Math.PI) / 180;
  const sx = Math.sin(rad);
  const cy = -Math.cos(rad);
  const k = 1 / Math.max(Math.abs(sx), Math.abs(cy));
  return { x: 50 + 50 * sx * k, y: 50 + 50 * cy * k, angle };
}

export default function ClockFrame({ look, round }: { look: FrameLook; round: number }) {
  const lit = hourOfRound(round);
  const boss = look === 'clockBoss';
  return (
    <div className={`${styles.bezel} ${boss ? styles.boss : ''}`} aria-hidden="true">
      {Array.from({ length: 12 }, (_, h) => {
        const p = markPosition(h);
        const numeral = boss ? NUMERALS[h] : undefined;
        return (
          <span
            key={h}
            className={`${styles.mark} ${h % 3 === 0 ? styles.major : ''} ${h === lit ? styles.lit : ''} ${numeral ? styles.numeralMark : ''}`}
            style={{ left: `${p.x}%`, top: `${p.y}%`, '--a': `${p.angle}deg` } as CSSProperties}
          >
            {numeral && <span className={styles.numeral}>{numeral}</span>}
          </span>
        );
      })}
      <span className={styles.dial}>
        <svg viewBox="0 0 32 32" width="100%" height="100%" focusable="false">
          <circle cx="16" cy="16" r="14" className={styles.dialFace} />
          {Array.from({ length: 12 }, (_, h) => (
            <line key={h} x1="16" y1="3.5" x2="16" y2={h % 3 === 0 ? 7 : 5.5} transform={`rotate(${h * 30} 16 16)`} className={styles.dialTick} />
          ))}
          <line x1="16" y1="16" x2="16" y2="8" transform={`rotate(${lit * 30} 16 16)`} className={styles.hand} />
          <circle cx="16" cy="16" r="2" className={styles.pin} />
        </svg>
      </span>
      <span className={styles.gear}>
        <svg viewBox="0 0 32 32" width="100%" height="100%" focusable="false">
          <path
            className={styles.gearShape}
            d="M14 1h4l.6 3.4 2.4 1 2.8-2 2.8 2.8-2 2.8 1 2.4L31 14v4l-3.4.6-1 2.4 2 2.8-2.8 2.8-2.8-2-2.4 1L18 31h-4l-.6-3.4-2.4-1-2.8 2-2.8-2.8 2-2.8-1-2.4L1 18v-4l3.4-.6 1-2.4-2-2.8 2.8-2.8 2.8 2 2.4-1z"
          />
          <circle cx="16" cy="16" r="5" className={styles.gearHole} />
        </svg>
      </span>
    </div>
  );
}
