import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { MIN_GAMES_FOR_FLAG, createModifierStats, summarize, weekOf, type FinishedDraftGame } from './modStats';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RoomManager } from './rooms';
import { FileStore } from './store';

function game(over: Partial<FinishedDraftGame> = {}): FinishedDraftGame {
  return {
    roomId: 'ROOM1',
    finishedAt: Date.UTC(2026, 10, 25),
    kind: 'casual',
    winner: 'white',
    plies: 40,
    picks: { white: ['MOD-A'], black: ['MOD-B'] },
    random: { white: false, black: false },
    accounts: { white: null, black: null },
    ...over,
  };
}

describe('modifier stats summary', () => {
  it('counts win rate, pick rate and games per modifier', () => {
    const s = summarize([
      game({ winner: 'white' }),
      game({ roomId: 'R2', winner: 'draw', picks: { white: ['MOD-A'], black: ['MOD-A', 'MOD-C'] } }),
    ]);
    expect(s.games).toBe(2);
    expect(s.drafts).toBe(4);
    const a = s.modifiers.find(m => m.id === 'MOD-A')!;
    expect(a).toMatchObject({ games: 3, wins: 1, draws: 2, losses: 0, pickRate: 0.75 });
    expect(a.winRate).toBeCloseTo(2 / 3);
    expect(s.modifiers.find(m => m.id === 'MOD-B')).toMatchObject({ games: 1, wins: 0, losses: 1, winRate: 0 });
    expect(s.averagePlies).toBe(40);
  });

  it('flags only cards with enough games outside 40% to 60%', () => {
    const many = Array.from({ length: MIN_GAMES_FOR_FLAG }, (_, i) => game({ roomId: `R${i}` }));
    const s = summarize(many);
    expect(s.modifiers.find(m => m.id === 'MOD-A')!.flagged).toBe(true);
    expect(s.modifiers.find(m => m.id === 'MOD-B')!.flagged).toBe(true);
    const few = summarize(many.slice(1));
    expect(few.modifiers.every(m => !m.flagged)).toBe(true);
    const even = summarize(many.map((g, i) => ({ ...g, winner: i % 2 ? 'white' as const : 'black' as const })));
    expect(even.modifiers.every(m => !m.flagged)).toBe(true);
  });

  it('splits Random and hand-picked drafts by week', () => {
    const s = summarize([
      game({ random: { white: true, black: false } }),
      game({ roomId: 'R2', finishedAt: Date.UTC(2026, 11, 2), random: { white: true, black: true } }),
    ]);
    expect(s.random).toMatchObject({ random: 3, hand: 1 });
    expect(s.random.weeks).toEqual([
      { week: '2026-11-23', random: 1, hand: 1 },
      { week: '2026-11-30', random: 2, hand: 0 },
    ]);
    expect(weekOf(Date.UTC(2026, 10, 29, 23))).toBe('2026-11-23');
  });

  it('saves to SQLite and reads back, once per game', () => {
    const stats = createModifierStats(new DatabaseSync(':memory:'));
    const g = game({ accounts: { white: 'u1', black: null }, random: { white: true, black: false } });
    stats.record(g);
    stats.record(g);
    const s = stats.summary();
    expect(s.games).toBe(1);
    expect(s.random).toMatchObject({ random: 1, hand: 1 });
  });
});

describe('rooms record finished drafted games', () => {
  it('records picks, Random and the result once when a drafted game ends', () => {
    const recorded: FinishedDraftGame[] = [];
    const rooms = new RoomManager();
    rooms.modifierStats = { record: g => recorded.push(g) };
    const created = rooms.create(undefined, { draft: true });
    if (!created.ok) throw new Error(created.reason);
    const id = created.roomId;
    rooms.join(id);
    expect(rooms.draftRandom(id, 'black')).toEqual({ ok: true });
    expect(rooms.draftFinish(id, 'white')).toEqual({ ok: true });
    expect(recorded).toHaveLength(0);
    expect(rooms.resign(id, 'white')).toEqual({ ok: true });
    rooms.expireOld();
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({ roomId: id, winner: 'black', random: { white: false, black: true }, accounts: { white: null, black: null } });
    expect(recorded[0].picks.black.length).toBeGreaterThan(0);
  });

  it('skips standard games', () => {
    const recorded: FinishedDraftGame[] = [];
    const rooms = new RoomManager();
    rooms.modifierStats = { record: g => recorded.push(g) };
    const created = rooms.create();
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId);
    rooms.resign(created.roomId, 'white');
    expect(recorded).toHaveLength(0);
  });
});

describe('modifier stats across a restart', () => {
  it('does not count a finished game again after the room is restored and touched', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pg-stats-'));
    try {
      const stats = createModifierStats(new DatabaseSync(':memory:'));
      const before = new RoomManager(new FileStore(dir));
      before.modifierStats = stats;
      const created = before.create(undefined, { draft: true });
      if (!created.ok) throw new Error(created.reason);
      const id = created.roomId;
      before.join(id);
      expect(before.draftRandom(id, 'white')).toEqual({ ok: true });
      expect(before.draftFinish(id, 'black')).toEqual({ ok: true });
      expect(before.resign(id, 'black')).toEqual({ ok: true });
      expect(stats.summary().games).toBe(1);

      const after = new RoomManager(new FileStore(dir));
      after.modifierStats = stats;
      // Any later touch runs settle again on the restored room.
      const internals = after as unknown as { rooms: Map<string, unknown>; settle(room: unknown): void };
      internals.settle(internals.rooms.get(id));
      expect(stats.summary().games).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('the room flag alone stops a repeat after a restart', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pg-stats-'));
    try {
      const recorded: FinishedDraftGame[] = [];
      const before = new RoomManager(new FileStore(dir));
      before.modifierStats = { record: g => recorded.push(g) };
      const created = before.create(undefined, { draft: true });
      if (!created.ok) throw new Error(created.reason);
      before.join(created.roomId);
      before.draftFinish(created.roomId, 'white');
      before.draftFinish(created.roomId, 'black');
      before.resign(created.roomId, 'white');
      const after = new RoomManager(new FileStore(dir));
      after.modifierStats = { record: g => recorded.push(g) };
      const internals = after as unknown as { rooms: Map<string, unknown>; settle(room: unknown): void };
      internals.settle(internals.rooms.get(created.roomId));
      expect(recorded).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('ignores a repeat of the same room even without the room flag', () => {
    const stats = createModifierStats(new DatabaseSync(':memory:'));
    stats.record(game({ finishedAt: 1 }));
    stats.record(game({ finishedAt: 2 }));
    expect(stats.summary().games).toBe(1);
  });
});
