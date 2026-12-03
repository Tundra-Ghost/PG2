import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { MatchChatEntry } from '../../matchFeed';
import styles from './DialogueBox.module.css';
import { dockTop } from './dockSpot';

interface DialogueBoxProps {
  entry: MatchChatEntry;
  onDismiss: () => void;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function AvatarIcon({ entry, className }: { entry: MatchChatEntry; className: string }) {
  if (entry.portraitSrc) {
    return <img src={entry.portraitSrc} alt="" className={`${className} ${styles.avatarImg}`} />;
  }
  if (entry.avatarIcon) {
    return <span className={`${className} ${styles.avatarEmoji}`}>{entry.avatarIcon}</span>;
  }
  return (
    <span className={`${className} ${styles.avatarInitial}`}>{entry.avatarLabel ?? '?'}</span>
  );
}

export default function DialogueBox({ entry, onDismiss }: DialogueBoxProps) {
  const [count, setCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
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
    exitRef.current = setTimeout(onDismiss, 200);
  }, [clearTimers, onDismiss]);

  // Reset on new entry
  useEffect(() => {
    clearTimers();
    setCount(0);
    setRevealed(false);
    setExiting(false);
    return clearTimers;
  }, [entry.id, clearTimers]);

  // Typewriter
  useEffect(() => {
    if (revealed || count >= entry.text.length) return;
    const t = setTimeout(() => setCount(c => c + 1), 26);
    return () => clearTimeout(t);
  }, [revealed, count, entry.text.length]);

  const done = revealed || count >= entry.text.length;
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
        className={`${styles.box} ${themeClass} ${isPlayer ? styles.boxPlayer : ''}`}
        onClick={() => {
          if (!done) {
            clearTimers();
            setRevealed(true);
          } else {
            dismiss();
          }
        }}
        aria-label={done ? 'Advance dialogue' : 'Skip typewriter animation'}
      >
        <div className={`${styles.nameplateRow} ${isPlayer ? styles.nameplateRowPlayer : ''}`}>
          <AvatarIcon entry={entry} className={`${styles.avatar} ${exprClass}`} />
          <span className={styles.nameplate}>{entry.author}</span>
        </div>

        <div className={styles.textArea}>
          <span className={styles.text}>
            {displayText}
            {!done && (
              <span className={styles.cursor} aria-hidden="true">
                ▌
              </span>
            )}
          </span>
        </div>

        <div className={styles.hint} aria-hidden="true">
          {done ? '▶  Tap to continue' : '▶  Tap to reveal'}
        </div>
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
  const dockedTop = useDockOffBoard(stageRef, entry?.id ?? null, raised);
  if (!entry) return null;
  // On the body, so no panel's stacking order can paint over it.
  return createPortal(
    <div
      ref={stageRef}
      className={`${styles.stage} ${raised ? styles.stageRaised : ''} ${dockedTop !== null ? styles.stageTop : ''}`}
      style={dockedTop !== null ? { top: `${dockedTop}px` } : undefined}
      data-dialogue-stage=""
    >
      <DialogueBox key={entry.id} entry={entry} onDismiss={onDismiss} />
    </div>,
    document.body,
  );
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
    if (fresh.length === 1) setQueue(prev => [...prev, fresh[0]]);
  }, [entries]);

  const dismiss = useCallback(() => setQueue(prev => prev.slice(1)), []);
  const current = queue[0] ?? null;
  return useMemo(() => ({ current, dismiss }), [current, dismiss]);
}
