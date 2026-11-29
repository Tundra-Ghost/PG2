import { afterEach, describe, expect, it, vi } from 'vitest';
import { fromWire } from '@pigeon-chess/game-core';
import { RoomManager } from './rooms';
import { MemoryStore, type RoomStore } from './store';
import type { Room } from './rooms';

afterEach(() => vi.useRealTimers());

function clockRoom(timeControl: 'bullet' | 'blitz' | 'untimed' = 'bullet') {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const rooms = new RoomManager(new MemoryStore(), () => Date.now());
  const created = rooms.create(undefined, { timeControl });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId);
  return { rooms, id: created.roomId };
}

describe('online clock (#255)', () => {
  it('shows the time control and both clocks in the snapshot', () => {
    const { rooms, id } = clockRoom('blitz');
    const snap = rooms.snapshot(id, 'white')!;
    expect(snap.timeControl).toBe('blitz');
    // Both players are seated, so White's time is already running.
    expect(snap.clock).toMatchObject({ remaining: { white: 180_000, black: 180_000 }, running: 'white' });
  });

  it('untimed rooms have no clock', () => {
    const { rooms, id } = clockRoom('untimed');
    expect(rooms.snapshot(id)!.clock).toBeNull();
  });

  it('runs the side to move and ends the game on time with nobody acting', () => {
    const { rooms, id } = clockRoom('bullet');
    const changed: string[] = [];
    rooms.onTimeout = roomId => changed.push(roomId);
    expect(rooms.move(id, 'white', { from: 'e2', to: 'e4' })).toEqual({ ok: true });
    vi.advanceTimersByTime(20_000);
    expect(rooms.move(id, 'black', { from: 'e7', to: 'e5' })).toEqual({ ok: true });
    expect(rooms.snapshot(id)!.clock).toMatchObject({ running: 'white', remaining: { black: 40_000 } });
    // White goes quiet (or disconnects): the clock keeps running.
    rooms.setConnected(id, 'white', false);
    vi.advanceTimersByTime(60_100);
    const state = fromWire(rooms.snapshot(id)!.state);
    expect(state.status).toBe('timeout');
    expect(state.timedOut).toBe('white');
    expect(changed).toEqual([id]);
    expect(rooms.snapshot(id)!.clock!.running).toBeNull();
  });

  it('refuses a move sent after the flag fell', () => {
    const { rooms, id } = clockRoom('bullet');
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    // The timer has not fired yet, but the time is gone.
    vi.setSystemTime(61_000);
    expect(rooms.move(id, 'black', { from: 'e7', to: 'e5' })).toEqual({ ok: false, reason: 'Your time ran out.' });
    expect(fromWire(rooms.snapshot(id)!.state).status).toBe('timeout');
  });

  it('adds the increment after each move', () => {
    const { rooms, id } = clockRoom('blitz');
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    vi.advanceTimersByTime(5_000);
    rooms.move(id, 'black', { from: 'e7', to: 'e5' });
    expect(rooms.snapshot(id)!.clock!.remaining.black).toBe(177_000);
  });

  it('rates a ranked game lost on time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const rooms = new RoomManager(new MemoryStore(), () => Date.now());
    const record = vi.fn(() => ({ white: -8, black: 8 }));
    rooms.ratings = { get: () => 1200, record };
    const created = rooms.create({ id: 'a', username: 'ann' }, { timeControl: 'bullet' });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'b', username: 'bob' });
    rooms.move(created.roomId, 'white', { from: 'e2', to: 'e4' });
    rooms.move(created.roomId, 'black', { from: 'e7', to: 'e5' });
    vi.advanceTimersByTime(61_000);
    expect(record).toHaveBeenCalledWith('a', 'b', 'black');
    expect(rooms.snapshot(created.roomId)!.ratingChange).toEqual({ white: -8, black: 8 });
  });

  it('waits for both players before starting White clock', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const rooms = new RoomManager(new MemoryStore(), () => Date.now());
    const created = rooms.create(undefined, { timeControl: 'bullet' });
    if (!created.ok) throw new Error(created.reason);
    // A friend challenge: the challenger is not in the room yet.
    rooms.setConnected(created.roomId, 'white', false);
    rooms.join(created.roomId);
    expect(rooms.snapshot(created.roomId)!.clock!.running).toBeNull();
    vi.advanceTimersByTime(120_000);
    rooms.join(created.roomId, created.token);
    expect(rooms.snapshot(created.roomId)!.clock).toMatchObject({ running: 'white', remaining: { white: 60_000 } });
  });

  it('tells the waiting player it was the opponent who ran out', () => {
    const { rooms, id } = clockRoom('bullet');
    rooms.move(id, 'white', { from: 'e2', to: 'e4' });
    vi.setSystemTime(61_000);
    expect(rooms.shooGerald(id, 'white')).toEqual({ ok: false, reason: "Your opponent's time ran out." });
  });

  it('does not charge server downtime to the player to move', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const saved = new Map<string, Room>();
    const store: RoomStore = {
      loadAll: () => [...saved.values()].map(room => structuredClone(room)),
      save: room => void saved.set(room.id, structuredClone(room)),
      remove: id => void saved.delete(id),
    };
    const first = new RoomManager(store, () => Date.now());
    const created = first.create(undefined, { timeControl: 'bullet' });
    if (!created.ok) throw new Error(created.reason);
    first.join(created.roomId);
    first.move(created.roomId, 'white', { from: 'e2', to: 'e4' });
    first.dispose();
    vi.setSystemTime(120_000);
    const second = new RoomManager(store, () => Date.now());
    expect(fromWire(second.snapshot(created.roomId)!.state).status).toBe('active');
    expect(second.snapshot(created.roomId)!.clock).toMatchObject({ running: 'black', remaining: { black: 60_000 } });
    // It still runs out once the time is really gone.
    vi.advanceTimersByTime(61_000);
    expect(fromWire(second.snapshot(created.roomId)!.state).status).toBe('timeout');
    second.dispose();
  });
});
