/**
 * Light haptics on phones: short vibrations for match moments, through the
 * Vibration API (navigator.vibrate).
 *
 * Browser support: Chrome, Edge, Samsung Internet, Opera and Firefox on
 * Android vibrate. Safari on iPhone and iPad has no Vibration API (and every
 * iOS browser uses Safari's engine), and desktop browsers have no motor, so
 * there the Settings switch is hidden and nothing runs.
 */

type Color = 'white' | 'black';

/** A vibration: one length in ms, or on/off/on lengths. */
export type Haptic = number | number[];

export const HAPTICS = {
  /** Your own move lands. */
  move: 10,
  /** A piece is taken. */
  capture: 20,
  /** A king is in check: two short pulses. */
  check: [12, 70, 12],
  /** The game ends with a winner. */
  end: 40,
} as const satisfies Record<string, Haptic>;

/** What the last update of a game looked like, so a resumed game does not buzz for old moves. */
export interface HapticTracker {
  gameId: string | null;
  plies: number;
  ended: boolean;
}

export function createHapticTracker(): HapticTracker {
  return { gameId: null, plies: 0, ended: false };
}

export interface HapticUpdate {
  gameId: string;
  /** Moves played so far. */
  plies: number;
  /** Who made the last move (their colour, and their seat in 2v1), and whether it took a piece. */
  lastMove: { color: Color; seat?: string; captured: boolean } | null;
  /** The player at this screen, or null when both sides share it. */
  me: Color | null;
  /** 2v1: this friend's seat. Both friends play white, so "your move" is the seat's, not the colour's. */
  mySeat?: string | null;
  /** A king is in check after the last move. */
  inCheck: boolean;
  /** Who won, 'draw', or null while the game goes on. */
  winner: Color | 'draw' | null;
  /** A replay or preview: track, never buzz. */
  silent?: boolean;
  /** A lesson: only your own moves buzz; what the lesson plays by itself (the coach's replies) stays quiet. */
  onlyMine?: boolean;
}

/**
 * The vibration a board update should make, if any, updating the tracker.
 * The first update of a game only records it. The game ending wins over
 * everything; then check, then a capture (either side), then your own move.
 * The other side's quiet move does not buzz. A draw does not buzz.
 */
export function hapticFor(tracker: HapticTracker, update: HapticUpdate): Haptic | null {
  if (tracker.gameId !== update.gameId) {
    tracker.gameId = update.gameId;
    tracker.plies = update.plies;
    tracker.ended = update.winner !== null;
    return null;
  }
  const moved = update.plies > tracker.plies;
  const endedNow = update.winner !== null && !tracker.ended;
  tracker.plies = update.plies;
  tracker.ended = update.winner !== null;
  if (update.silent) return null;
  if (endedNow) return update.winner === 'draw' ? null : HAPTICS.end;
  if (!moved || !update.lastMove) return null;
  if (update.onlyMine && !isMine(update)) return null;
  if (update.inCheck) return HAPTICS.check;
  if (update.lastMove.captured) return HAPTICS.capture;
  return isMine(update) ? HAPTICS.move : null;
}

function isMine({ lastMove, me, mySeat }: HapticUpdate): boolean {
  if (!lastMove) return false;
  if (mySeat && lastMove.seat) return lastMove.seat === mySeat;
  return me === null || lastMove.color === me;
}

interface VibratingNavigator {
  vibrate?: (pattern: number | number[]) => boolean;
}

function nav(): VibratingNavigator | null {
  return typeof navigator === 'undefined' ? null : (navigator as VibratingNavigator);
}

/** The device and browser can vibrate. Desktops report support but have no motor, so a fine pointer counts as no. */
export function hapticsSupported(): boolean {
  if (typeof nav()?.vibrate !== 'function') return false;
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(pointer: coarse)').matches;
}

let enabled = true;

/** The Vibration switch in Settings. */
export function setHapticsEnabled(on: boolean): void {
  enabled = on;
}

/** True when a vibration should run: supported, switched on, and Reduce Motion is off. */
export function hapticsAllowed(calm: boolean): boolean {
  return enabled && !calm && hapticsSupported();
}

/** Vibrates when allowed. `calm` is Reduce Motion (the device's or the game's). */
export function vibrate(pattern: Haptic, calm: boolean): void {
  if (!hapticsAllowed(calm)) return;
  try {
    nav()?.vibrate?.(pattern);
  } catch {
    /* Some browsers throw before the first tap; a missed buzz is fine. */
  }
}
