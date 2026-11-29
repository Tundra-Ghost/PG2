import { useEffect, useState } from 'react';
import type { ClockView, Color } from '@pigeon-chess/game-core';
import { formatClock, lowTimeMs } from '../../gameCoreLite';
import styles from './ChessClock.module.css';

/** Time left for `color`, counting down from when the clock view arrived. */
export function liveRemaining(view: ClockView, color: Color, receivedAt: number, now: number): number {
  const base = view.remaining[color];
  // A tick taken before the view arrived must not add time.
  return view.running === color ? Math.max(0, base - Math.max(0, now - receivedAt)) : base;
}

/** Re-renders often enough for tenths of a second while a clock runs. */
export function useClockNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [running]);
  return now;
}

interface ChessClockProps {
  view: ClockView;
  color: Color;
  /** Local time the view was received (Date.now()). */
  receivedAt: number;
  /** Shared tick from useClockNow, so both clocks change together. */
  now: number;
}

/** One side's clock. Highlighted while running, warns when time is low. */
export default function ChessClock({ view, color, receivedAt, now }: ChessClockProps) {
  const ms = liveRemaining(view, color, receivedAt, now);
  const running = view.running === color;
  const low = ms <= lowTimeMs(view.control);
  const seconds = Math.ceil(ms / 1000);
  return (
    <span
      className={`${styles.clock} ${running ? styles.running : ''} ${low ? styles.low : ''}`}
      role="timer"
      aria-label={`${color === 'white' ? 'White' : 'Black'} clock: ${seconds} seconds${running ? ', running' : ''}${low ? ', low on time' : ''}`}
    >
      {formatClock(ms)}
    </span>
  );
}
