import { afterEach, describe, expect, it, vi } from 'vitest';
import { HAPTICS, createHapticTracker, hapticFor, hapticsSupported, setHapticsEnabled, vibrate, type HapticUpdate } from './haptics';

const base: HapticUpdate = { gameId: 'g1', plies: 0, lastMove: null, me: 'white', inCheck: false, winner: null };

/** A tracker that has seen the start of game g1. */
function started() {
  const tracker = createHapticTracker();
  expect(hapticFor(tracker, base)).toBeNull();
  return tracker;
}

describe('hapticFor', () => {
  it('stays quiet on the first look at a game, so a resumed game does not buzz', () => {
    const tracker = createHapticTracker();
    expect(hapticFor(tracker, { ...base, plies: 12, lastMove: { color: 'white', captured: true }, inCheck: true })).toBeNull();
  });

  it('buzzes 10 ms when your own move lands', () => {
    expect(hapticFor(started(), { ...base, plies: 1, lastMove: { color: 'white', captured: false } })).toBe(HAPTICS.move);
    expect(HAPTICS.move).toBe(10);
  });

  it("does not buzz for the other side's quiet move", () => {
    expect(hapticFor(started(), { ...base, plies: 1, lastMove: { color: 'black', captured: false } })).toBeNull();
  });

  it('buzzes 20 ms for a capture by either side', () => {
    expect(hapticFor(started(), { ...base, plies: 1, lastMove: { color: 'white', captured: true } })).toBe(HAPTICS.capture);
    expect(hapticFor(started(), { ...base, plies: 1, lastMove: { color: 'black', captured: true } })).toBe(HAPTICS.capture);
    expect(HAPTICS.capture).toBe(20);
  });

  it('gives two short pulses for check, over a capture', () => {
    expect(hapticFor(started(), { ...base, plies: 1, lastMove: { color: 'black', captured: true }, inCheck: true })).toEqual(HAPTICS.check);
    expect(HAPTICS.check).toHaveLength(3);
  });

  it('buzzes 40 ms once when the game ends with a winner, win or loss', () => {
    const tracker = started();
    expect(hapticFor(tracker, { ...base, plies: 1, lastMove: { color: 'white', captured: false }, inCheck: true, winner: 'white' })).toBe(HAPTICS.end);
    // The same finished state again (a re-render) is quiet.
    expect(hapticFor(tracker, { ...base, plies: 1, lastMove: { color: 'white', captured: false }, inCheck: true, winner: 'white' })).toBeNull();
    expect(hapticFor(started(), { ...base, winner: 'black' })).toBe(HAPTICS.end);
    expect(HAPTICS.end).toBe(40);
  });

  it('does not buzz for a draw', () => {
    expect(hapticFor(started(), { ...base, plies: 1, lastMove: { color: 'white', captured: false }, winner: 'draw' })).toBeNull();
  });

  it('treats every move as yours when both players share the screen', () => {
    expect(hapticFor(started(), { ...base, me: null, plies: 1, lastMove: { color: 'black', captured: false } })).toBe(HAPTICS.move);
  });

  it('never buzzes in a replay, but keeps count so going live does not buzz for old moves', () => {
    const tracker = started();
    expect(hapticFor(tracker, { ...base, plies: 3, lastMove: { color: 'white', captured: true }, inCheck: true, silent: true })).toBeNull();
    expect(hapticFor(tracker, { ...base, plies: 3, lastMove: { color: 'white', captured: true }, inCheck: true })).toBeNull();
  });

  it("2v1: only your own seat's quiet move buzzes, not your partner's", () => {
    const seatA = { ...base, mySeat: 'A' };
    expect(hapticFor(started(), { ...seatA, plies: 1, lastMove: { color: 'white', seat: 'A', captured: false } })).toBe(HAPTICS.move);
    expect(hapticFor(started(), { ...seatA, plies: 1, lastMove: { color: 'white', seat: 'B', captured: false } })).toBeNull();
    // Your partner's capture still buzzes, like any capture.
    expect(hapticFor(started(), { ...seatA, plies: 1, lastMove: { color: 'white', seat: 'B', captured: true } })).toBe(HAPTICS.capture);
  });

  it('after an undo, the next move buzzes again', () => {
    const tracker = started();
    expect(hapticFor(tracker, { ...base, plies: 2, lastMove: { color: 'black', captured: false } })).toBeNull();
    expect(hapticFor(tracker, { ...base, plies: 0, lastMove: null })).toBeNull();
    expect(hapticFor(tracker, { ...base, plies: 1, lastMove: { color: 'white', captured: false } })).toBe(HAPTICS.move);
  });

  it('buzzes 40 ms for a resign or timeout, which ends the game with no new move', () => {
    const tracker = started();
    expect(hapticFor(tracker, { ...base, plies: 4, lastMove: { color: 'black', captured: false } })).toBeNull();
    expect(hapticFor(tracker, { ...base, plies: 4, lastMove: { color: 'black', captured: false }, winner: 'white' })).toBe(HAPTICS.end);
  });

  it("in a lesson, only the learner's moves buzz; the coach's reply stays quiet, even a capture or check", () => {
    const lesson = { ...base, onlyMine: true };
    expect(hapticFor(started(), { ...lesson, plies: 1, lastMove: { color: 'white', captured: false } })).toBe(HAPTICS.move);
    expect(hapticFor(started(), { ...lesson, plies: 1, lastMove: { color: 'white', captured: true } })).toBe(HAPTICS.capture);
    expect(hapticFor(started(), { ...lesson, plies: 1, lastMove: { color: 'black', captured: true }, inCheck: true })).toBeNull();
  });

  it('starts over for a new game', () => {
    const tracker = started();
    expect(hapticFor(tracker, { ...base, gameId: 'g2', plies: 5, lastMove: { color: 'white', captured: false } })).toBeNull();
    expect(hapticFor(tracker, { ...base, gameId: 'g2', plies: 6, lastMove: { color: 'white', captured: false } })).toBe(HAPTICS.move);
  });
});

describe('vibrate', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setHapticsEnabled(true);
  });

  function phone(coarse = true) {
    const buzz = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate: buzz });
    vi.stubGlobal('window', { matchMedia: (q: string) => ({ matches: q === '(pointer: coarse)' ? coarse : false }) });
    return buzz;
  }

  it('vibrates on a phone that supports it', () => {
    const buzz = phone();
    expect(hapticsSupported()).toBe(true);
    vibrate(HAPTICS.capture, false);
    expect(buzz).toHaveBeenCalledWith(20);
  });

  it('is off when the Vibration switch is off', () => {
    const buzz = phone();
    setHapticsEnabled(false);
    vibrate(HAPTICS.move, false);
    expect(buzz).not.toHaveBeenCalled();
  });

  it('is off while Reduce Motion is on', () => {
    const buzz = phone();
    vibrate(HAPTICS.move, true);
    expect(buzz).not.toHaveBeenCalled();
  });

  it('is unsupported without the Vibration API (iPhone) or on a desktop with a mouse', () => {
    vi.stubGlobal('navigator', {});
    expect(hapticsSupported()).toBe(false);
    vibrate(HAPTICS.move, false);
    const buzz = phone(false);
    expect(hapticsSupported()).toBe(false);
    vibrate(HAPTICS.move, false);
    expect(buzz).not.toHaveBeenCalled();
  });
});
