import type { Color, GameState } from '../engine/types';

/**
 * Chess clock (#255). Kept outside GameState: the game rules never read the
 * time, so replays and the bots stay exact. The server owns the clock for
 * online games; local and bot games run the same functions in the browser.
 */
export type TimeControlId = 'bullet' | 'blitz' | 'rapid' | 'untimed';

export interface TimeControl {
  id: TimeControlId;
  /** Player-facing name, such as "Blitz". */
  name: string;
  /** Short form, such as "3+2" (minutes + seconds added per move). */
  short: string;
  initialMs: number;
  incrementMs: number;
}

export const TIME_CONTROLS: Record<TimeControlId, TimeControl> = {
  bullet: { id: 'bullet', name: 'Bullet', short: '1+0', initialMs: 60_000, incrementMs: 0 },
  blitz: { id: 'blitz', name: 'Blitz', short: '3+2', initialMs: 180_000, incrementMs: 2_000 },
  rapid: { id: 'rapid', name: 'Rapid', short: '10+5', initialMs: 600_000, incrementMs: 5_000 },
  untimed: { id: 'untimed', name: 'Untimed', short: 'No clock', initialMs: 0, incrementMs: 0 },
};

export const TIME_CONTROL_IDS: TimeControlId[] = ['bullet', 'blitz', 'rapid', 'untimed'];

/** Anything a client sends becomes a known time control. Unknown values play untimed. */
export function parseTimeControl(raw: unknown): TimeControlId {
  return typeof raw === 'string' && (TIME_CONTROL_IDS as string[]).includes(raw) ? (raw as TimeControlId) : 'untimed';
}

export interface ClockState {
  control: TimeControlId;
  /** Time left per side when `since` was set (ms). */
  remaining: Record<Color, number>;
  /** The side whose time is running, or null before the first move and after the game. */
  running: Color | null;
  /** When the running side's time started counting (ms since epoch). */
  since: number | null;
  /** True once the clock has started. It starts after White's first move. */
  started: boolean;
}

/** A fresh clock, or null for an untimed game. */
export function createClock(control: TimeControlId): ClockState | null {
  const tc = TIME_CONTROLS[control];
  if (!tc || tc.initialMs <= 0) return null;
  return {
    control,
    remaining: { white: tc.initialMs, black: tc.initialMs },
    running: null,
    since: null,
    started: false,
  };
}

/** Time left for one side at `now`, never below zero. */
export function clockRemaining(clock: ClockState, color: Color, now: number): number {
  const base = clock.remaining[color];
  if (clock.running !== color || clock.since === null) return Math.max(0, base);
  return Math.max(0, base - (now - clock.since));
}

/** The side that has run out of time at `now`, if any. */
export function clockFlagged(clock: ClockState, now: number): Color | null {
  if (!clock.running) return null;
  return clockRemaining(clock, clock.running, now) <= 0 ? clock.running : null;
}

/** Ms until the running side runs out, or null when nothing is running. */
export function msUntilFlag(clock: ClockState, now: number): number | null {
  if (!clock.running) return null;
  return clockRemaining(clock, clock.running, now);
}

/**
 * The clock after the game moved from `prev` to `next` at `now`.
 *
 * The clock always runs for whoever `next.turn` says is to move. So when a
 * modifier skips a turn, gives an extra move, or plays a move for someone,
 * the time follows the side that actually has to act. The side that used
 * time and handed the turn over gets the increment once. Time spent on an
 * extra move of your own is still your time. Unless startClock ran first,
 * the clock starts after White's first move. It stops when the game ends.
 */
export function advanceClock(clock: ClockState, prev: GameState, next: GameState, now: number): ClockState {
  const out: ClockState = { ...clock, remaining: { ...clock.remaining } };
  if (out.running && out.since !== null) {
    const runner = out.running;
    out.remaining[runner] = Math.max(0, out.remaining[runner] - (now - out.since));
    if (next.status === 'active' && next.turn !== runner && out.remaining[runner] > 0) {
      out.remaining[runner] += TIME_CONTROLS[out.control].incrementMs;
    }
  }
  if (next.status !== 'active') {
    out.running = null;
    out.since = null;
    return out;
  }
  if (!out.started) {
    // Nothing counts until White has played. An undo back to the start waits again.
    if (next.moveHistory.length === 0) return out;
    out.started = true;
  }
  out.running = next.turn;
  out.since = now;
  return out;
}

/** Starts `color`'s time now, e.g. once both players are seated online. */
export function startClock(clock: ClockState, color: Color, now: number): ClockState {
  if (clock.started) return clock;
  return { ...clock, started: true, running: color, since: now };
}

/** Restarts the running side's count from `now` without charging the gap (server downtime). */
export function resumeClock(clock: ClockState, now: number): ClockState {
  return clock.running ? { ...clock, since: now } : clock;
}

/** Stops the clock where it stands, e.g. when a game ends some other way. */
export function stopClock(clock: ClockState, now: number): ClockState {
  if (!clock.running) return clock;
  const runner = clock.running;
  return {
    ...clock,
    remaining: { ...clock.remaining, [runner]: clockRemaining(clock, runner, now) },
    running: null,
    since: null,
  };
}

/** What a client needs to draw both clocks. `remaining` is as of `serverNow`. */
export interface ClockView {
  control: TimeControlId;
  remaining: Record<Color, number>;
  running: Color | null;
  serverNow: number;
}

export function clockView(clock: ClockState, now: number): ClockView {
  return {
    control: clock.control,
    remaining: { white: clockRemaining(clock, 'white', now), black: clockRemaining(clock, 'black', now) },
    running: clock.running,
    serverNow: now,
  };
}

/** Display text: "1:05", or "9.4" under ten seconds. */
export function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10_000) return (Math.floor(clamped / 100) / 10).toFixed(1);
  const total = Math.ceil(clamped / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Under this much time the clock shows a warning. */
export function lowTimeMs(control: TimeControlId): number {
  return control === 'bullet' ? 10_000 : 20_000;
}
