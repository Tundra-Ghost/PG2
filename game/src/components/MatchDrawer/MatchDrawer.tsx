import { useCallback, useEffect, useRef, useState } from 'react';
import type { MatchChatEntry } from '../../matchChat';
import { playClick } from '../../sound';
import styles from './MatchDrawer.module.css';

export type DrawerTab = 'feed' | 'modifiers';

/**
 * The phone match panels: closed by default so the page never has to move,
 * with an unread count on the bar. New lines are spoken by the DialogueStage.
 */
export function useMatchDrawer(chatEntries: MatchChatEntry[]) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DrawerTab>('feed');
  const [unread, setUnread] = useState(0);
  const seen = useRef<Set<string> | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(chatEntries.map(entry => entry.id));
    if (chatEntries.length === 0) setUnread(0);
    if (!before || openRef.current) return;
    const fresh = chatEntries.filter(entry => !before.has(entry.id));
    // More than one at once is history arriving after a rejoin, not news.
    if (fresh.length !== 1) return;
    // A line already read in the dialogue box is not unread.
    if (fresh[0].source !== 'player' && !fresh[0].spokenLive) setUnread(count => count + 1);
  }, [chatEntries]);

  const select = useCallback((next: DrawerTab) => {
    playClick();
    setTab(next);
    setOpen(wasOpen => !(wasOpen && tab === next));
    if (next === 'feed') setUnread(0);
  }, [tab]);

  const setOpenAndClear = useCallback((next: boolean) => {
    setOpen(next);
    if (next) setUnread(0);
  }, []);

  return { open, tab, unread, select, setOpen: setOpenAndClear };
}

export type MatchDrawerState = ReturnType<typeof useMatchDrawer>;

/** The open panel's smallest height: the chat box and a few moves. */
export const DRAWER_MIN_PX = 200;

/**
 * How tall the open panel may be so it never covers the board (#177): the room under the
 * board, less the bar riding on top of it, at most `max` (46% of the screen). On a short
 * phone with less room than DRAWER_MIN_PX, the panel takes the minimum and the page
 * scrolls up by the rest, so the board's top rows stay in view above it.
 */
export function drawerFit({ viewport, boardBottom, bar, max }: { viewport: number; boardBottom: number; bar: number; max: number }): { height: number; scroll: number } {
  const room = Math.floor(viewport - boardBottom - bar);
  const cap = Math.max(DRAWER_MIN_PX, Math.floor(max));
  if (room >= DRAWER_MIN_PX) return { height: Math.min(room, cap), scroll: 0 };
  return { height: DRAWER_MIN_PX, scroll: DRAWER_MIN_PX - room };
}

/** One fixed-height line under the board: the latest move or event. */
export function MatchTicker({ line, onOpen }: { line: string; onOpen: () => void }) {
  return (
    <button type="button" className={styles.ticker} onClick={onOpen} aria-label={`${line}. Open the match log.`}>
      <span key={line} className={styles.tickerText} aria-live="polite">{line}</span>
    </button>
  );
}

interface MatchDrawerBarProps {
  drawer: MatchDrawerState;
  /** Modifier count, or undefined when this match has no modifier panel. */
  modifierCount?: number;
}

/** The bar pinned to the bottom of the screen. Rides up with the panel when it opens. */
export function MatchDrawerBar({ drawer, modifierCount }: MatchDrawerBarProps) {
  const touchStart = useRef<number | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const { open, tab, unread, select, setOpen } = drawer;

  // Fit the open panel under the board (#177). Phones only: the bar is hidden on wide screens.
  useEffect(() => {
    const bar = barRef.current;
    const hud = bar?.closest<HTMLElement>('[data-drawer]');
    if (!open || !bar || !hud || getComputedStyle(bar).display === 'none') return;
    const board = hud.querySelector<HTMLElement>('[data-board-shape]') ?? hud.querySelector<HTMLElement>('[data-square]')?.parentElement;
    if (!board) return;
    const fit = () => {
      const { height, scroll } = drawerFit({
        viewport: window.innerHeight,
        boardBottom: board.getBoundingClientRect().bottom + window.scrollY,
        bar: bar.getBoundingClientRect().height,
        max: window.innerHeight * 0.46,
      });
      hud.style.setProperty('--match-drawer-height', `${height}px`);
      hud.style.setProperty('--match-drawer-room', `${scroll}px`);
      window.scrollTo({ top: scroll });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      hud.style.removeProperty('--match-drawer-height');
      hud.style.removeProperty('--match-drawer-room');
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      // An Escape something else used (the board putting a piece down) is theirs.
      if (event.key === 'Escape' && !event.defaultPrevented) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  return (
    <>
      {open && <div className={styles.backdrop} onClick={() => setOpen(false)} aria-hidden="true" />}
      <div
        ref={barRef}
        className={`${styles.bar} ${open ? styles.barOpen : ''}`}
        onTouchStart={event => {
          touchStart.current = event.touches[0].clientY;
        }}
        onTouchEnd={event => {
          if (touchStart.current === null) return;
          const moved = event.changedTouches[0].clientY - touchStart.current;
          touchStart.current = null;
          if (moved > 30) setOpen(false);
          else if (moved < -30) setOpen(true);
        }}
      >
        <div className={styles.grip} aria-hidden="true" />
        <div className={styles.tabs} role="tablist" aria-label="Match panels">
          <button
            type="button"
            role="tab"
            aria-selected={open && tab === 'feed'}
            aria-expanded={open && tab === 'feed'}
            className={`${styles.tab} ${open && tab === 'feed' ? styles.tabOn : ''}`}
            onClick={() => select('feed')}
          >
            Moves &amp; chat
            {unread > 0 && <span className={styles.badge} aria-label={`${unread} unread`}>{unread}</span>}
          </button>
          {modifierCount !== undefined && (
            <button
              type="button"
              role="tab"
              aria-selected={open && tab === 'modifiers'}
              aria-expanded={open && tab === 'modifiers'}
              className={`${styles.tab} ${open && tab === 'modifiers' ? styles.tabOn : ''}`}
              onClick={() => select('modifiers')}
            >
              Modifiers ({modifierCount})
            </button>
          )}
        </div>
      </div>
    </>
  );
}
