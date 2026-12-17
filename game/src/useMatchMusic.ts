import { useEffect, useRef } from 'react';
import { playStingers, setMusic, setMusicTension, type MusicTrackId } from './music';
import { playClockTick, playResult } from './sound';

type Side = 'white' | 'black';
type TimeControl = 'bullet' | 'blitz' | 'rapid' | 'untimed';

/** The tension track comes in at or under this much time on the player's clock. */
export const LOW_TIME_MS = 20_000;

/** The bed track for a match (docs/audio/music-list.md). */
export function battleTrack(m: {
  control: TimeControl;
  ranked?: boolean;
  modifiers?: boolean;
  team?: boolean;
  story?: { boss: boolean; phase: number | null } | null;
}): MusicTrackId {
  if (m.story) {
    if (!m.story.boss) return 'tower-1-battle';
    const phase = m.story.phase ?? 1;
    return phase >= 3 ? 'boss-wren-3' : phase === 2 ? 'boss-wren-2' : 'boss-wren-1';
  }
  if (m.team) return 'battle-2v1';
  if (m.modifiers || m.control === 'bullet' || m.control === 'blitz') return 'battle-fast';
  if (m.ranked) return 'battle-ranked';
  return 'battle-casual';
}

/** Check, or 20 s or less on the clock. */
export function isTense(inCheck: boolean, msLeft: number | null): boolean {
  return inCheck || (msLeft !== null && msLeft <= LOW_TIME_MS);
}

/**
 * The stingers for a result. With no player side (two players on one
 * device) any decisive result is a win for someone.
 */
export function resultStingers(winner: Side | 'draw', me: Side | null): MusicTrackId[] {
  if (winner === 'draw') return ['sting-reginald'];
  const won = me === null || winner === me;
  return [won ? 'sting-victory' : 'sting-defeat', 'sting-reginald'];
}

/** The result sound for a finished game, from the player's side (null: two players on one device). */
export function resultSound(winner: Side | 'draw', me: Side | null): 'win' | 'loss' | 'draw' {
  if (winner === 'draw') return 'draw';
  return me === null || winner === me ? 'win' : 'loss';
}

/**
 * The whole second to tick on, or null for no tick: 20 s or less left on the
 * watched clock while the game is on. A clock that is not running keeps the
 * same second, so it ticks once at most.
 */
export function tickSecond(on: boolean, finished: boolean, msLeft: number | null | undefined): number | null {
  if (!on || finished || msLeft == null || msLeft <= 0 || msLeft > LOW_TIME_MS) return null;
  return Math.ceil(msLeft / 1000);
}

/**
 * Drives the music for one match screen: the bed track, the tension swap and
 * the result stingers and sound, plus the clock tick in the last 20 seconds.
 * A result plays only when a game ends while watched, not when a finished
 * game is opened.
 */
export function useMatchMusic(m: {
  on: boolean;
  track: MusicTrackId;
  tense: boolean;
  winner: Side | 'draw' | null;
  me: Side | null;
  gameId: string | null;
  /** Time left on the watched clock (ms), or null when the game is untimed. */
  clockLeft?: number | null;
}) {
  const { on, track, tense, winner, me, gameId, clockLeft } = m;
  useEffect(() => {
    if (on) setMusic(track);
  }, [on, track]);

  useEffect(() => {
    setMusicTension(on && tense && winner === null);
  }, [on, tense, winner]);
  useEffect(() => () => setMusicTension(false), []);

  const seen = useRef<{ gameId: string | null; winner: Side | 'draw' | null }>({ gameId, winner });
  useEffect(() => {
    const before = seen.current;
    seen.current = { gameId, winner };
    if (!on || before.gameId !== gameId || before.winner !== null || winner === null) return;
    playStingers(resultStingers(winner, me));
    playResult(resultSound(winner, me));
  }, [on, gameId, winner, me]);

  const second = tickSecond(on, winner !== null, clockLeft);
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    if (second !== null && second !== lastTick.current) playClockTick();
    lastTick.current = second;
  }, [second]);
}
