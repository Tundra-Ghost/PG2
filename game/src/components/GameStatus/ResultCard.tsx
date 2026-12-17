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
  // The card is not aria-modal: on phones the Moves and chat drawer opens above it and must stay reachable.
  const card = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Not while the player is typing (match chat): the card waits for them.
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
    // Not from behind a dialog that is still open (Settings, a promotion, the leave check).
    if ([...document.querySelectorAll('[aria-modal="true"]')].some(el => !card.current?.contains(el))) return;
    headlineRef.current?.focus({ preventScroll: true });
  }, []);
  // Escape tucks the card away like See board; it never starts a game. A dialog inside the card
  // (Report player) handles its own keys.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const inner = (event.target as Element).closest('[role="dialog"]');
    if (inner !== card.current) return;
    // A key skips the entrance, as a tap does, so nothing still hidden can be pressed.
    if (playing) reveal.skip();
    // With the phone drawer open over the card, Escape closes the drawer (MatchDrawer).
    if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('[data-drawer="open"]')) return;
    event.preventDefault();
    onSeeBoard();
  };
  return (
    <div className={fixed ? `${styles.overlay} ${styles.overlayFixed}` : styles.overlay} onPointerDownCapture={playing ? skipTap : undefined}>
      <div
        className={styles.overlayCard}
        ref={card}
        role="dialog"
        aria-labelledby="game-result"
        aria-describedby="game-result-sub"
        onKeyDown={onKeyDown}
        data-result-card=""
        data-reveal={playing ? 'on' : undefined}
      >
        <RevealProvider value={reveal}>
        <div className={`${styles.overlayEmoji} ${styles.revealTitle}`} aria-hidden="true" data-winner={emoji} />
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
