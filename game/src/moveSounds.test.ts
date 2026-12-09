import { describe, expect, it } from 'vitest';
import type { MoveRecord } from '@pigeon-chess/game-core';
import { createMoveSoundTracker, moveSoundsForUpdate, soundForRecord, type MoveSoundUpdate } from './moveSounds';

const piece = { id: 'p', type: 'pawn', color: 'white', square: 'e2', cooldowns: {} } as const;
const rec = (extra: Partial<MoveRecord> & { castle?: boolean } = {}): MoveRecord => ({
  move: { from: 'e2', to: 'e4', playerColor: 'white', ...(extra.castle ? { isCastle: 'kingside' as const } : {}) },
  pieceMoved: { ...piece },
  notation: 'e4',
  ...(extra.pieceCaptured ? { pieceCaptured: extra.pieceCaptured } : {}),
  ...(extra.hidden ? { hidden: true } : {}),
});
const captured = { ...piece, id: 'q', color: 'black' as const };

function update(history: MoveRecord[], extra: Partial<MoveSoundUpdate> = {}): MoveSoundUpdate {
  return { gameId: 'g1', history, silent: false, own: null, hidden: () => false, ...extra };
}

describe('board sounds for moves from elsewhere', () => {
  it('a plain move taps, a capture knocks, castling plays the castle sound', () => {
    expect(soundForRecord(rec(), false)).toBe('move');
    expect(soundForRecord(rec({ pieceCaptured: captured }), false)).toBe('capture');
    expect(soundForRecord(rec({ castle: true }), false)).toBe('castle');
  });

  it('a move out of sight only taps: no capture sound gives it away', () => {
    expect(soundForRecord(rec({ pieceCaptured: captured }), true)).toBe('move');
    expect(soundForRecord(rec({ hidden: true }), false)).toBe('move');
    const t = createMoveSoundTracker();
    moveSoundsForUpdate(t, update([]));
    expect(moveSoundsForUpdate(t, update([rec({ pieceCaptured: captured })], { hidden: () => true }))).toEqual(['move']);
  });

  it("sounds the opponent's or bot's new move, and nothing on the first look at a game", () => {
    const t = createMoveSoundTracker();
    expect(moveSoundsForUpdate(t, update([rec(), rec()]))).toEqual([]);
    expect(moveSoundsForUpdate(t, update([rec(), rec(), rec({ pieceCaptured: captured })]))).toEqual(['capture']);
    // The same state again (a re-render, a clock tick): no repeat.
    expect(moveSoundsForUpdate(t, update([rec(), rec(), rec({ pieceCaptured: captured })]))).toEqual([]);
  });

  it("never sounds this player's own move twice", () => {
    const t = createMoveSoundTracker();
    moveSoundsForUpdate(t, update([rec()]));
    // Ply 2 was played here and already sounded; ply 3 (the reply) arrives with it.
    expect(moveSoundsForUpdate(t, update([rec(), rec(), rec()], { own: { ply: 2, from: 'e2', to: 'e4' } }))).toEqual(['move']);
    expect(moveSoundsForUpdate(t, update([rec(), rec(), rec(), rec()], { own: { ply: 4, from: 'e2', to: 'e4' } }))).toEqual([]);
  });

  it('2v1: a friend’s move sounds once on the other friend’s board', () => {
    const t = createMoveSoundTracker();
    moveSoundsForUpdate(t, update([]));
    expect(moveSoundsForUpdate(t, update([rec()]))).toEqual(['move']);
    expect(moveSoundsForUpdate(t, update([rec()]))).toEqual([]);
  });

  it('silent on replays, after an undo, in a new game, and on a long catch-up', () => {
    const t = createMoveSoundTracker();
    moveSoundsForUpdate(t, update([rec()], { silent: true }));
    expect(moveSoundsForUpdate(t, update([rec(), rec()], { silent: true }))).toEqual([]);
    expect(moveSoundsForUpdate(t, update([rec()]))).toEqual([]);
    expect(moveSoundsForUpdate(t, update([rec(), rec()], { gameId: 'g2' }))).toEqual([]);
    expect(moveSoundsForUpdate(t, update([rec(), rec(), rec({ castle: true }), rec({ pieceCaptured: captured })], { gameId: 'g2' }))).toEqual(['castle', 'capture']);
    expect(moveSoundsForUpdate(t, update([rec(), rec(), rec(), rec(), rec(), rec(), rec()], { gameId: 'g2' }))).toEqual([]);
  });

  it('a different move at the marked ply still sounds (a turned-down try, then the demo or the reply)', () => {
    const t = createMoveSoundTracker();
    moveSoundsForUpdate(t, update([rec()]));
    const other: MoveRecord = { ...rec(), move: { from: 'g8', to: 'f6', playerColor: 'black' } };
    expect(moveSoundsForUpdate(t, update([rec(), other], { own: { ply: 2, from: 'e2', to: 'e4' } }))).toEqual(['move']);
  });
});
