import PortraitArt from '../CharacterAvatar/PortraitArt';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import { createPortal } from 'react-dom';
import type { MatchChatEntry } from '../../matchChat';
import styles from './DialogueBox.module.css';
import { bannerSpot, dockTop, type BannerSpot } from './dockSpot';

interface DialogueBoxProps {
  entry: MatchChatEntry;
  onDismiss: () => void;
  /** Phones: a small bubble over the opponent's banner, no hint line (#1019). */
  compact?: boolean;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function AvatarIcon({ entry, className }: { entry: MatchChatEntry; className: string }) {
  if (entry.portraitSrc) {
    return <PortraitArt src={entry.portraitSrc} className={`${className} ${styles.avatarImg}`} />;
  }
  if (entry.avatarIcon) {
    return <span className={`${className} ${styles.avatarEmoji}`}>{entry.avatarIcon}</span>;
  }
  return (
    <span className={`${className} ${styles.avatarInitial}`}>{entry.avatarLabel ?? '?'}</span>
  );
}

export default function DialogueBox({ entry, onDismiss, compact = false }: DialogueBoxProps) {
  const [count, setCount] = useState(0);
  const [exiting, setExiting] = useState(false);
  const exitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (exitRef.current) clearTimeout(exitRef.current);
    if (autoRef.current) clearTimeout(autoRef.current);
  }, []);

  const dismiss = useCallback(() => {
    clearTimers();
    setExiting(true);
    exitRef.current = setTimeout(onDismiss, 200 * motionScale());
  }, [clearTimers, onDismiss]);

  // Reset on new entry
  useEffect(() => {
    clearTimers();
    setCount(0);
    setExiting(false);
    return clearTimers;
  }, [entry.id, clearTimers]);

  // Typewriter. Reduce Motion: the whole line at once (it still closes itself as usual).
  const calm = prefersCalm();
  useEffect(() => {
    // Kept as finished, so turning Reduce Motion off later never retypes a line already shown.
    if (calm) {
      if (count < entry.text.length) setCount(entry.text.length);
      return;
    }
    if (count >= entry.text.length) return;
    const t = setTimeout(() => setCount(c => c + 1), 26 * motionScale());
    return () => clearTimeout(t);
  }, [calm, count, entry.text.length]);

  const done = calm || count >= entry.text.length;
  const displayText = done ? entry.text : entry.text.slice(0, count);

  // Auto-dismiss after text completes
  useEffect(() => {
    if (!done || exiting) return;
    autoRef.current = setTimeout(dismiss, 2800);
    return () => {
      if (autoRef.current) clearTimeout(autoRef.current);
    };
  }, [done, exiting, dismiss]);

  const isPlayer = entry.source === 'player';
  const themeClass = styles[`theme${cap(entry.dialogueTheme ?? 'npc')}`] ?? '';
  const exprClass = styles[`expression${cap(entry.dialogueExpression ?? 'neutral')}`] ?? '';

  return (
    <div
      className={`${styles.root} ${exiting ? styles.rootExit : styles.rootEnter}`}
    >
      <button
        type="button"
        className={`${styles.box} ${themeClass} ${isPlayer ? styles.boxPlayer : ''} ${compact ? styles.boxCompact : ''}`}
        // One tap closes the line at once (#1019); it also closes by itself after a few seconds.
        // The whole line is kept in Moves and chat.
        onClick={() => {
          clearTimers();
          onDismiss();
        }}
        aria-label={`Close ${entry.author}'s line`}
        aria-describedby={`dlg-text-${entry.id}`}
      >
        <div className={`${styles.nameplateRow} ${isPlayer ? styles.nameplateRowPlayer : ''}`}>
          <AvatarIcon entry={entry} className={`${styles.avatar} ${exprClass}`} />
          {!compact && <span className={styles.nameplate}>{entry.author}</span>}
        </div>

        <div className={styles.textArea}>
          <span className={styles.text} id={`dlg-text-${entry.id}`}>
            {compact && <span className={styles.nameInline}>{entry.author}: </span>}
            {displayText}
            {!done && (
              <span className={styles.cursor} aria-hidden="true">
                ▌
              </span>
            )}
          </span>
        </div>

        {!compact && (
          <div className={styles.hint} aria-hidden="true">
            {/* "Click" with a mouse or trackpad, "Tap" on touch screens (CSS picks one). */}
            <span className={styles.hintTouch}>Tap to close</span>
            <span className={styles.hintPointer}>Click to close</span>
          </div>
        )}
      </button>
    </div>
  );
}

interface DialogueStageProps {
  entry: MatchChatEntry | null;
  onDismiss: () => void;
  /** The phone match drawer is open: sit above it instead of behind it. */
  raised?: boolean;
}

/**
 * The RPG text box, floating over the match near the bottom of the screen.
 * One per match screen, so it shows on every screen size.
 */
export function DialogueStage({ entry, onDismiss, raised = false }: DialogueStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  // Your own lines are not put on the opponent's banner: they keep the usual spot.
  const onBanner = useBannerSpot(entry && entry.source !== 'player' ? entry.id : null);
  const dockedTop = useDockOffBoard(stageRef, onBanner ? null : entry?.id ?? null, raised);
  const dock = useChatDock(entry?.id);
  if (!entry) return null;
  if (dock) return createPortal(
    <div className={styles.rail} data-dialogue-stage="">
      <DialogueBox key={entry.id} entry={entry} onDismiss={onDismiss} compact />
    </div>,
    dock,
  );
  const style: CSSProperties | undefined = onBanner
    ? ({ top: `${onBanner.top}px`, bottom: 'auto', left: `${onBanner.left}px`, width: `${onBanner.width}px`, transform: 'none', '--bubble-max': `${onBanner.maxHeight}px` } as CSSProperties)
    : dockedTop !== null
      ? { top: `${dockedTop}px` }
      : undefined;
  // On the body, so no panel's stacking order can paint over it.
  return createPortal(
    <div
      ref={stageRef}
      className={`${styles.stage} ${raised && !onBanner ? styles.stageRaised : ''} ${dockedTop !== null ? styles.stageTop : ''} ${onBanner ? styles.stageBanner : ''}`}
      style={style}
      data-dialogue-stage=""
    >
      <DialogueBox key={entry.id} entry={entry} onDismiss={onDismiss} compact={!!onBanner} />
    </div>,
    document.body,
  );
}

// Across a wide table, the score panel is the only place a reaction can
// play without hiding a clock, a card, a button or a legal move. A portal
// keeps this inside its rail even while a tablet scrolls or rotates.
function useChatDock(entryId?: string) {
  const [dock, setDock] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!entryId || typeof window.matchMedia !== 'function') {
      setDock(null);
      return;
    }
    const query = window.matchMedia(PHONE_QUERY);
    const fit = () => setDock(query.matches ? null : document.querySelector<HTMLElement>('[data-chat-dock]'));
    fit();
    query.addEventListener('change', fit);
    return () => query.removeEventListener('change', fit);
  }, [entryId]);
  return dock;
}

/**
 * Phones (#1019): the spot over the opponent's banner at the top (`[data-opponent-slot]`), so
 * the line never covers the board, your own banner, the turn line or New Game. Measured when a
 * line starts and on resize; null on larger screens, or when there is no banner in view.
 */
function useBannerSpot(entryId: string | null): BannerSpot | null {
  const [spot, setSpot] = useState<BannerSpot | null>(null);
  useLayoutEffect(() => {
    if (!entryId || typeof window.matchMedia !== 'function') {
      setSpot(null);
      return;
    }
    // Once found, the line keeps a spot on the banner (it may move with it, never jump to the
    // bottom mid-line). Checked again every 400 ms: the banner can change size while a line
    // shows ("Thinking hard…", a clock or streak), like the dock below.
    let found = false;
    const measure = () => {
      const slot = document.querySelector('[data-opponent-slot]');
      const board = document.querySelector('[data-board-shape]');
      if (!slot || !board || !window.matchMedia(PHONE_QUERY).matches) {
        if (!found) setSpot(null);
        return;
      }
      const s = slot.getBoundingClientRect();
      const header = document.querySelector('header');
      const next = bannerSpot({
        slotTop: s.top,
        slotLeft: s.left,
        slotRight: s.right,
        boardTop: board.getBoundingClientRect().top,
        headerBottom: header ? header.getBoundingClientRect().bottom : 0,
      });
      if (!next) {
        if (!found) setSpot(null);
        return;
      }
      found = true;
      setSpot(prev => (prev && prev.top === next.top && prev.left === next.left && prev.width === next.width && prev.maxHeight === next.maxHeight ? prev : next));
    };
    measure();
    window.addEventListener('resize', measure);
    const timer = window.setInterval(measure, 400);
    return () => {
      window.removeEventListener('resize', measure);
      window.clearInterval(timer);
    };
  }, [entryId]);
  return spot;
}

const PHONE_QUERY = '(max-width: 720px) and (min-height: 521px)';

/**
 * Phones (#474): the box sits just above the drawer bar. When a tall boss strip
 * pushes the board down (the Flock's tally and Motion), that spot covers rank 1
 * and blocks taps there. Then the box docks just under the screen header, over
 * the banners, as long as that spot clears the board. Returns the docked top in
 * pixels, or null. Once docked, a line keeps that spot until it ends, so the box
 * moves at most once while a line types out.
 */
function useDockOffBoard(stageRef: RefObject<HTMLDivElement | null>, entryId: string | null, raised: boolean): number | null {
  const [top, setTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    setTop(null);
    if (!entryId || raised || typeof window.matchMedia !== 'function') return;
    let tallest = 0;
    let docked: number | null = null;
    const measure = () => {
      const stage = stageRef.current;
      const board = document.querySelector('[data-board-shape]');
      if (!stage || !board || !window.matchMedia(PHONE_QUERY).matches) {
        docked = null;
        setTop(null);
        return;
      }
      const b = board.getBoundingClientRect();
      tallest = Math.max(tallest, stage.getBoundingClientRect().height);
      const header = document.querySelector('header');
      const next = dockTop({
        viewportHeight: window.innerHeight,
        remPx: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
        boxHeight: tallest,
        boardTop: b.top,
        boardBottom: b.bottom,
        headerBottom: header ? header.getBoundingClientRect().bottom : 0,
      });
      if (docked !== null) return;
      docked = next;
      setTop(next);
    };
    measure();
    window.addEventListener('resize', measure);
    // The board can move without changing size (a boss strip grows above it), so check again while the line shows.
    const timer = window.setInterval(measure, 400);
    return () => {
      window.removeEventListener('resize', measure);
      window.clearInterval(timer);
    };
  }, [stageRef, entryId, raised]);
  return top;
}

/**
 * Speaks chat lines one at a time as they arrive. Lines already there when the
 * match opens, or several at once (history after a rejoin), go straight to the log.
 */
export function useDialogueQueue(entries: MatchChatEntry[]) {
  const seen = useRef<Set<string> | null>(null);
  const [queue, setQueue] = useState<MatchChatEntry[]>([]);

  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(entries.map(entry => entry.id));
    if (!before) return;
    const fresh = entries.filter(entry => !before.has(entry.id));
    if (fresh.length === 1 && fresh[0].source !== 'player') setQueue(prev => [...prev, fresh[0]]);
  }, [entries]);

  const dismiss = useCallback(() => setQueue(prev => prev.slice(1)), []);
  const current = queue[0] ?? null;
  return useMemo(() => ({ current, dismiss }), [current, dismiss]);
}
