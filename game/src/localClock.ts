import { useEffect, useRef, useState } from 'react';
import {
  advanceClock,
  clockFlagged,
  clockView,
  createClock,
  msUntilFlag,
  stopClock,
  type ClockState,
  type ClockView,
  type Color,
  type GameState,
  type TimeControlId,
} from '@pigeon-chess/game-core';

/** Pauses the running side: its time so far is kept, nothing counts while paused. */
export function pauseClock(clock: ClockState, now: number): ClockState {
  return stopClock(clock, now);
}

/** Resumes the clock for the side to move, once the clock has started. */
export function resumeLocalClock(clock: ClockState, state: GameState, now: number): ClockState {
  if (!clock.started || clock.running || state.status !== 'active') return clock;
  return { ...clock, running: state.turn, since: now };
}

export interface LocalClock {
  view: ClockView | null;
  /** Date.now() when `view` was taken. */
  at: number;
}

/**
 * The chess clock for a bot or local game (#255), run in the browser with the
 * same rules as the server clock. A new match (new state id) gets a fresh
 * clock for `control`. While `paused` (a popup, another screen) no time counts.
 * `onFlag` is called once when the side to move runs out, with the position
 * the clock last saw, so a move that landed first wins.
 */
export function useLocalClock(
  state: GameState,
  control: TimeControlId,
  paused: boolean,
  onFlag: (color: Color, seen: GameState) => void,
): LocalClock {
  const [clock, setClock] = useState<ClockState | null>(() => createClock(control));
  const [at, setAt] = useState(() => Date.now());
  const prevRef = useRef(state);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onFlagRef = useRef(onFlag);
  onFlagRef.current = onFlag;

  // A new match, or a new time control for it, starts a fresh clock.
  useEffect(() => {
    prevRef.current = state;
    setClock(createClock(control));
    setAt(Date.now());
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

  return { view: clock ? clockView(clock, at) : null, at };
}
