import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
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
  // Focus moves to the result when the card opens, so a keyboard or screen reader player starts
  // there and not at the top of the page (keyboard audit). The headline is read first.
  const card = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Not while the player is typing (match chat): the card waits for them.
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
    headlineRef.current?.focus({ preventScroll: true });
  }, []);
  // Tab stays inside the card while it is open. Escape tucks it away like See board; it never starts a game.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onSeeBoard();
      return;
    }
    if (event.key !== 'Tab' || !card.current) return;
    const stops = [...card.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.getClientRects().length > 0);
    if (stops.length === 0) return;
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === headlineRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };
  return (
    <div className={fixed ? `${styles.overlay} ${styles.overlayFixed}` : styles.overlay} onPointerDownCapture={playing ? skipTap : undefined}>
      <div
        className={styles.overlayCard}
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-result"
        aria-describedby="game-result-sub"
        onKeyDown={onKeyDown}
        data-result-card=""
        data-reveal={playing ? 'on' : undefined}
      >
        <RevealProvider value={reveal}>
        <div className={`${styles.overlayEmoji} ${styles.revealTitle}`} aria-hidden="true">{emoji}</div>
        <div id="game-result" ref={headlineRef} tabIndex={-1} className={`${styles.overlayHeadline} ${styles.revealTitle}`}>{headline}</div>
        <div id="game-result-sub" className={`${styles.overlaySub} ${styles.revealTitle}`}>{sub}</div>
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
