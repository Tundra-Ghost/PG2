import { useEffect, useRef, useState } from 'react';
import type { ClockState, ClockView, Color, GameState, TimeControlId } from '@pigeon-chess/game-core';
import type { SavedClock } from './savedBotGames';
import { advanceClock, clockFlagged, clockView, createClock, msUntilFlag, stopClock } from './gameCoreLite';

/** Pauses the running side: its time so far is kept, nothing counts while paused. */
export function pauseClock(clock: ClockState, now: number): ClockState {
  return stopClock(clock, now);
}

/** Resumes the clock for the side to move, once the clock has started. */
export function resumeLocalClock(clock: ClockState, state: GameState, now: number): ClockState {
  if (!clock.started || clock.running || state.status !== 'active') return clock;
  return { ...clock, running: state.turn, since: now };
}

/** The clock to save with a bot game (#312): time left per side at `now`. Null when untimed. */
export function clockSnapshot(local: LocalClock, now: number): SavedClock | null {
  const view = local.view;
  if (!view || view.control === 'untimed') return null;
  const used = (color: 'white' | 'black') => (view.running === color ? Math.max(0, now - local.at) : 0);
  return {
    control: view.control,
    remaining: {
      white: Math.max(0, view.remaining.white - used('white')),
      black: Math.max(0, view.remaining.black - used('black')),
    },
  };
}

/** A saved clock set up again for `state`, stopped until play resumes. */
export function restoredClock(saved: SavedClock, state: GameState): ClockState {
  return {
    control: saved.control,
    remaining: { ...saved.remaining },
    running: null,
    since: null,
    started: state.moveHistory.length > 0,
  };
}

/** A saved clock to pick up for the match with this state id, after a reload (#312). */
export interface ClockRestore {
  id: string;
  clock: SavedClock;
}

export interface LocalClock {
  /** The state id this clock belongs to. Until the hook catches up with a new match it is the old one. */
  id: string;
  view: ClockView | null;
  /** Date.now() when `view` was taken. */
  at: number;
}

/**
 * The chess clock for a bot or local game (#255), run in the browser with the
 * same rules as the server clock. A new match (new state id) gets a fresh
 * clock for `control`. While `paused` (a popup, another screen) no time counts.
 * `onFlag` is called once when the side to move runs out, with the position
 * the clock last saw, so a move that landed first wins. A `restore` for this
 * state id picks up a saved clock instead of a fresh one.
 */
export function useLocalClock(
  state: GameState,
  control: TimeControlId,
  paused: boolean,
  onFlag: (color: Color, seen: GameState) => void,
  restore: ClockRestore | null = null,
): LocalClock {
  const [clock, setClock] = useState<ClockState | null>(() => createClock(control));
  const [at, setAt] = useState(() => Date.now());
  const [forId, setForId] = useState(state.id);
  const prevRef = useRef(state);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onFlagRef = useRef(onFlag);
  onFlagRef.current = onFlag;
  const restoreRef = useRef(restore);
  restoreRef.current = restore;

  // A new match, or a new time control for it, starts a fresh clock, or the saved one.
  useEffect(() => {
    prevRef.current = state;
    const saved = restoreRef.current;
    const now = Date.now();
    if (saved && saved.id === state.id && saved.clock.control === control) {
      const clock = restoredClock(saved.clock, state);
      setClock(pausedRef.current ? clock : resumeLocalClock(clock, state, now));
    } else {
      setClock(createClock(control));
    }
    setForId(state.id);
    setAt(now);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.id, control]);

  // Each change of the game moves the clock with it.
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = state;
    if (prev === state || prev.id !== state.id) return;
    const now = Date.now();
    setClock(current => {
      if (!current) return current;
      const next = advanceClock(current, prev, state, now);
      return pausedRef.current ? pauseClock(next, now) : next;
    });
    setAt(now);
  }, [state]);

  // Popups and other screens stop the clock; closing them starts it again.
  useEffect(() => {
    const now = Date.now();
    setClock(current => {
      if (!current) return current;
      return paused ? pauseClock(current, now) : resumeLocalClock(current, prevRef.current, now);
    });
    setAt(now);
  }, [paused]);

  // Wake up when the running side's time is due to run out.
  useEffect(() => {
    if (!clock) return;
    const wait = msUntilFlag(clock, Date.now());
    if (wait === null) return;
    const timer = window.setTimeout(() => {
      const flagged = clockFlagged(clock, Date.now());
      if (flagged) {
        setClock(current => (current ? pauseClock(current, Date.now()) : current));
        onFlagRef.current(flagged, prevRef.current);
      } else {
        // Woke too early (a timer or wall clock jump): look again.
        setClock(current => (current ? { ...current } : current));
      }
    }, wait + 5);
    return () => window.clearTimeout(timer);
  }, [clock]);

  return { id: forId, view: clock ? clockView(clock, at) : null, at };
}
