import { useCallback, useEffect, useRef, useState } from 'react';
import type { MatchChatEntry } from '../../matchChat';
import { playClick } from '../../sound';
import { prefersCalm } from '../../settings';
import { blip } from '../ModifierPanel/firedCards';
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

  return { open, tab, unread, select, setOpen: setOpenAndClear, setTab };
}

export type MatchDrawerState = ReturnType<typeof useMatchDrawer>;

/**
 * Whether a resize fits the phone board again (#1122): only a new width, such as turning the phone.
 * The address bar showing or hiding as you scroll changes the height alone, and the board must
 * never change size mid-game for that.
 */
export function refitsOnResize(oldWidth: number, newWidth: number): boolean {
  return Math.round(oldWidth) !== Math.round(newWidth);
}

/** How long after a phone match opens the board may still fit itself; after that its size stays put. */
export const FIT_SETTLE_MS = 1500;

/** The most the board shrinks to keep a phone match on one screen; below its own minimum it never goes anyway. */
export const MAX_BOARD_SQUEEZE_PX = 240;

/**
 * How much smaller the board should be (#1122): what it is shrunk by now, plus however far the page
 * still runs past the screen (less, when there is room to spare). Never negative, never past the cap.
 */
export function boardSqueeze(current: number, overflow: number): number {
  return Math.round(Math.min(MAX_BOARD_SQUEEZE_PX, Math.max(0, current + overflow)));
}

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
export function MatchTicker({ line, onOpen, announce }: {
  line: string;
  onOpen: () => void;
  /** Read out on phones (here, a declined draw). Moves are not: they stay as quiet as before. */
  announce?: string | null;
}) {
  return (
    <>
      <button type="button" className={styles.ticker} onClick={onOpen} aria-label={`${line}. Open Moves and chat.`}>
        <span key={line} className={styles.tickerText} aria-hidden="true">{line}</span>
      </button>
      {/* The read-out: one steady live region beside the button, not inside it, so it is announced.
          Only what the caller passes as announce; the visible line above is remounted per line. */}
      <span className={styles.tickerLive} role="status">{announce ?? ''}</span>
    </>
  );
}

interface MatchDrawerBarProps {
  drawer: MatchDrawerState;
  /** Modifier count, or undefined when this match has no modifier panel. No tab when it is 0. */
  modifierCount?: number;
  /** Standard games with a capture tray and board controls in this slot. */
  table?: boolean;
  /** The newest event a card in play made (firedCards.ts latestCardEvent). A newer one blips the Modifiers tab once. */
  cardEvent?: { game: string; event: string | null; index: number };
}

/** The bar pinned to the bottom of the screen. Rides up with the panel when it opens. */
export function MatchDrawerBar({ drawer, modifierCount, table, cardEvent }: MatchDrawerBarProps) {
  const touchStart = useRef<number | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const { open, tab, unread, select, setOpen, setTab } = drawer;
  // No Modifiers tab when there are none: a panel left on it (from an earlier modifier game, or a
  // boss rule that removed the last card) goes back to Moves and chat, so a tab is always lit.
  const hasSidePanel = table || (modifierCount !== undefined && modifierCount > 0);
  useEffect(() => {
    if (tab === 'modifiers' && !hasSidePanel) setTab('feed');
  }, [tab, hasSidePanel, setTab]);

  // A card made an event: the Modifiers tab blips once (several on one turn: still once). With
  // Reduce Motion it shows a still dot instead, until the Modifiers panel is opened. Already open
  // on it: the card's own row blips there.
  const modTab = useRef<HTMLButtonElement>(null);
  const seenEvent = useRef(cardEvent);
  const [eventDot, setEventDot] = useState(false);
  const onModifiers = open && tab === 'modifiers';
  useEffect(() => {
    const before = seenEvent.current;
    seenEvent.current = cardEvent;
    // Another game (new, loaded): start clean.
    if (!before || !cardEvent || before.game !== cardEvent.game) {
      setEventDot(false);
      return;
    }
    // Only a newer event, not the same one again or an undo.
    if (cardEvent.index <= before.index || onModifiers) return;
    if (prefersCalm()) setEventDot(true);
    else blip(modTab.current, 'rgb(31 77 135 / 0.85)', 1.06);
  }, [cardEvent?.game, cardEvent?.event, cardEvent?.index]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (onModifiers) setEventDot(false);
  }, [onModifiers]);

  // Phones (#1122): the board's size leaves a fixed allowance for everything else, so a taller
  // legend or status row pushed New Game under this bar. When the match opens, shrink the board by
  // however much the page overflows (never under its own minimum), then keep that size: the board
  // never changes size while you play. Anything that grows later scrolls clear of the bar instead,
  // with the page's bottom padding. Only a new width (turning the phone) fits it again: the phone's
  // address bar showing or hiding changes the height alone, and must not resize the board.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const root = document.documentElement;
    const hud = bar.closest<HTMLElement>('[data-drawer]');
    let frame = 0;
    // The layout width (not innerWidth, which pinch-zoom can change), as of the last fit that ran.
    let width = root.clientWidth;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // Wide screens and landscape phones hide the bar; the open drawer pads the page.
        if (getComputedStyle(bar).display === 'none' || hud?.dataset.drawer === 'open') return;
        // Measure fresh with no squeeze, then set it, in one frame (nothing paints in between),
        // so a fit never builds on an old value.
        width = root.clientWidth;
        root.style.removeProperty('--board-squeeze');
        const next = boardSqueeze(0, root.scrollHeight - window.innerHeight);
        if (next > 0) root.style.setProperty('--board-squeeze', `${next}px`);
      });
    };
    fit();
    // Only while the screen settles (fonts, the board, the first legend): the match column changes
    // size then, and the body keeps the screen's height, so watch the column.
    const watch = new ResizeObserver(fit);
    watch.observe(document.body);
    if (hud) watch.observe(hud);
    const settled = window.setTimeout(() => watch.disconnect(), FIT_SETTLE_MS);
    // The width is saved by the fit itself, so one skipped while the drawer is open still runs on the next resize.
    const onResize = () => {
      if (refitsOnResize(width, root.clientWidth)) fit();
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settled);
      watch.disconnect();
      window.removeEventListener('resize', onResize);
      root.style.removeProperty('--board-squeeze');
    };
  }, []);

  // Fit the open panel under the board (#177). Phones only: the bar is hidden on wide screens.
  useEffect(() => {
    const bar = barRef.current;
    const hud = bar?.closest<HTMLElement>('[data-drawer]');
    if (!open || !bar || !hud) return;
    const board = hud.querySelector<HTMLElement>('[data-board-shape]') ?? hud.querySelector<HTMLElement>('[data-square]')?.parentElement;
    if (!board) return;
    const reset = () => {
      hud.style.removeProperty('--match-drawer-height');
      hud.style.removeProperty('--match-drawer-room');
    };
    const fit = () => {
      // Rotating with the sheet open moves its contents into the side rails.
      // Never reserve a portrait drawer's height while the bar is hidden.
      if (getComputedStyle(bar).display === 'none') return reset();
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
      reset();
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
        // The board keeps the Spoiler bar above this when it is pinned to the screen's bottom (phones).
        data-match-drawer=""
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
            Moves and chat
            {unread > 0 && <span className={styles.badge} aria-label={`${unread} unread`}>{unread}</span>}
          </button>
          {/* A standard local game keeps the drawer slot for the table controls. */}
          {hasSidePanel && (
            <button
              ref={modTab}
              type="button"
              role="tab"
              aria-selected={open && tab === 'modifiers'}
              aria-expanded={open && tab === 'modifiers'}
              className={`${styles.tab} ${open && tab === 'modifiers' ? styles.tabOn : ''}`}
              onClick={() => select('modifiers')}
            >
              {table ? 'Table & captures' : `Modifiers (${modifierCount})`}
              {!table && eventDot && (
                <span className={styles.eventDot}>
                  <span className={styles.srOnly}>, new card events</span>
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
