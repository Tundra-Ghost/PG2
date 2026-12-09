import type { ReactNode } from 'react';
import { playClick } from '../../sound';
import styles from './GameStatus.module.css';

interface ResultCardProps {
  emoji: string;
  headline: string;
  sub: string;
  /** Lines and blocks between the result and the main button: the ELO note, a review, level-ups. */
  children?: ReactNode;
  /** The main button: New Game, or Leave room online. */
  actionLabel: string;
  onAction: () => void;
  /** Tucks the card away so the final position shows. */
  onSeeBoard: () => void;
  /** More text links after See board (Watch replay, Share to Discord). */
  links?: ReactNode;
  /** Under the links: a share note, Report player. */
  footer?: ReactNode;
  /** Pinned over the whole screen at every size. 1v1 pins it on phones only; 2v1 has no card row to sit in. */
  fixed?: boolean;
}

/** The end-of-game result card, the same in a 1v1 and a 2v1 match. */
export default function ResultCard({ emoji, headline, sub, children, actionLabel, onAction, onSeeBoard, links, footer, fixed = false }: ResultCardProps) {
  return (
    <div className={fixed ? `${styles.overlay} ${styles.overlayFixed}` : styles.overlay}>
      <div className={styles.overlayCard} role="dialog" aria-labelledby="game-result" data-result-card="">
        <div className={styles.overlayEmoji} aria-hidden="true">{emoji}</div>
        <div id="game-result" className={styles.overlayHeadline}>{headline}</div>
        <div className={styles.overlaySub}>{sub}</div>
        {children}
        <button
          className={styles.newGameBtn}
          onClick={() => {
            playClick();
            onAction();
          }}
        >
          {actionLabel}
        </button>
        <div className={styles.overlayLinks}>
          <button
            type="button"
            className={styles.overlayLink}
            onClick={() => {
              playClick();
              onSeeBoard();
            }}
          >
            See board
          </button>
          {links}
        </div>
        {footer}
      </div>
    </div>
  );
}
