import type { ReactNode } from 'react';
import { playClick } from '../../sound';
import styles from './GameStatus.module.css';
import { RevealProvider, swallowNextClick, useReveal } from './reveal';
import { useHoldResultMoment } from './resultHold';

interface ResultCardProps {
  emoji: string;
  headline: string;
  sub: string;
  /** Lines and blocks between the result and the main button: the ELO note, a review, level-ups. */
  children?: ReactNode;
  /** The main button: New Game, or Leave room online. `onAction` plays the click sound itself. */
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
  /** The game, so the entrance plays once: reopening the card after See board shows it at once. */
  revealKey?: string;
}

/** The end-of-game result card, the same in a 1v1 and a 2v1 match. */
export default function ResultCard({ emoji, headline, sub, children, actionLabel, onAction, onSeeBoard, links, footer, fixed = false, revealKey }: ResultCardProps) {
  // The entrance (reveal.tsx): title, ELO, Card Mastery rows, then the rest. A tap anywhere on the
  // card or around it skips to the end, and that tap presses nothing. Nothing still hidden takes the tap (GameStatus.module.css).
  const reveal = useReveal(revealKey);
  const playing = reveal.on && !reveal.skipped;
  // Achievement and unlock popups wait while the entrance plays; a tap that skips it frees them.
  useHoldResultMoment(playing);
  // The skipping tap never presses anything: its click is eaten (swallowNextClick).
  const skipTap = () => {
    swallowNextClick();
    reveal.skip();
  };
  return (
    <div className={fixed ? `${styles.overlay} ${styles.overlayFixed}` : styles.overlay} onPointerDownCapture={playing ? skipTap : undefined}>
      <div
        className={styles.overlayCard}
        role="dialog"
        aria-labelledby="game-result"
        data-result-card=""
        data-reveal={playing ? 'on' : undefined}
      >
        <RevealProvider value={reveal}>
        <div className={`${styles.overlayEmoji} ${styles.revealTitle}`} aria-hidden="true">{emoji}</div>
        <div id="game-result" className={`${styles.overlayHeadline} ${styles.revealTitle}`}>{headline}</div>
        <div className={`${styles.overlaySub} ${styles.revealTitle}`}>{sub}</div>
        {children}
        <button className={styles.newGameBtn} onClick={onAction}>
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
        </RevealProvider>
      </div>
    </div>
  );
}
