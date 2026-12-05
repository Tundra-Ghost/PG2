import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DISK_WARN_PCT, DiskWatch, diskSpace } from './disk';
import { FileReplays, FileStore } from './store';
import { RoomManager } from './rooms';
import type { MatchRecord } from '@pigeon-chess/game-core';
import { createGameServer } from './server';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'pg2-disk-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const MB = 1024 * 1024;

describe('DiskWatch', () => {
  function layout() {
    const rooms = join(dir, 'rooms');
    mkdirSync(join(rooms, 'replays'), { recursive: true });
    mkdirSync(join(rooms, 'team'), { recursive: true });
    mkdirSync(join(rooms, 'quarantine'), { recursive: true });
    writeFileSync(join(rooms, 'AAAAA.json'), 'x'.repeat(100));
    writeFileSync(join(rooms, 'quarantine', 'BBBBB.json'), 'x'.repeat(50));
    writeFileSync(join(rooms, 'replays', 'r1.json'), 'x'.repeat(1000));
    writeFileSync(join(rooms, 'team', 'T1.json'), 'x'.repeat(10));
    writeFileSync(join(dir, 'db.sqlite'), 'x'.repeat(4000));
    writeFileSync(join(dir, 'db.sqlite-wal'), 'x'.repeat(500));
    return { rooms, replays: join(rooms, 'replays'), team: join(rooms, 'team'), database: join(dir, 'db.sqlite') };
  }

  it('reports each part of the save data and how full the volume is', () => {
    const watch = new DiskWatch(layout(), () => ({ totalBytes: 1000 * MB, freeBytes: 900 * MB }));
    const report = watch.report();
    expect(report.parts).toMatchObject({ rooms: 100, quarantine: 50, replays: 1000, team: 10, database: 4500 });
    expect(report.usedPct).toBe(10);
    expect(report.warn).toBe(false);
    expect(report.parts.other).toBe(100 * MB - 150 - 1000 - 10 - 4500);
  });

  it('counts used space as df does, without the blocks kept for root', () => {
    // 1000 total, 50 kept for root, 750 usable free: 200 used of 950 usable.
    const watch = new DiskWatch(layout(), () => ({ totalBytes: 1000, freeBytes: 750, usedBytes: 200 }));
    expect(watch.report().usedPct).toBe(21.1);
    expect(watch.usage()).toEqual({ usedPct: 21.1, warn: false });
  });

  it('the cheap usage read never throws', () => {
    const watch = new DiskWatch(layout(), () => {
      throw new Error('gone');
    });
    expect(watch.usage()).toBeNull();
  });

  it(`warns in the log at ${DISK_WARN_PCT}% and above`, () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const quiet = new DiskWatch(layout(), () => ({ totalBytes: 100, freeBytes: 21 }));
    expect(quiet.check()?.warn).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    const full = new DiskWatch(layout(), () => ({ totalBytes: 100, freeBytes: 20 }));
    expect(full.check()?.warn).toBe(true);
    expect(warn.mock.calls[0]![0]).toContain('80% full');
  });

  it('reads the real volume', () => {
    const space = diskSpace(dir);
    expect(space.totalBytes).toBeGreaterThan(0);
    expect(space.freeBytes).toBeLessThanOrEqual(space.totalBytes);
  });
});

describe('replays never take the space live games need', () => {
  const record = (id: string) => ({ id }) as unknown as MatchRecord;

  function replaysWith(names: string[], size: number) {
    const replayDir = join(dir, 'replays');
    mkdirSync(replayDir, { recursive: true });
    names.forEach((name, i) => {
      const file = join(replayDir, `${name}.json`);
      writeFileSync(file, 'x'.repeat(size));
      // Oldest first.
      utimesSync(file, 1000 + i, 1000 + i);
    });
    return replayDir;
  }

  it('saves as usual with room to spare', () => {
    const replayDir = replaysWith(['old'], 10);
    new FileReplays(replayDir, Date.now, () => ({ totalBytes: 1000, freeBytes: 500 }), 100).save(record('new'));
    expect(readdirSync(replayDir).sort()).toEqual(['new.json', 'old.json']);
  });

  it('removes the oldest replays first when the volume is below its reserve', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const replayDir = replaysWith(['a', 'b', 'c'], 40);
    // 50 free, 100 reserved: removing the two oldest (80 bytes) frees enough.
    new FileReplays(replayDir, Date.now, () => ({ totalBytes: 1000, freeBytes: 50 }), 100).save(record('new'));
    expect(readdirSync(replayDir).sort()).toEqual(['c.json', 'new.json']);
  });

  it('skips the replay, and keeps the old ones, when something else filled the disk', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const replayDir = replaysWith(['a'], 10);
    const replays = new FileReplays(replayDir, Date.now, () => ({ totalBytes: 1000, freeBytes: 0 }), 100);
    expect(() => replays.save(record('new'))).toThrow(/replay skipped/);
    expect(readdirSync(replayDir)).toEqual(['a.json']);
  });

  it('a finished game still ends and saves when its replay is skipped', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const roomsDir = join(dir, 'rooms');
    const rooms = new RoomManager(new FileStore(roomsDir));
    rooms.replays = new FileReplays(join(roomsDir, 'replays'), Date.now, () => ({ totalBytes: 1000, freeBytes: 0 }), 100);
    const created = rooms.create();
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId);
    expect(rooms.resign(created.roomId, 'white')).toEqual({ ok: true });
    const after = new RoomManager(new FileStore(roomsDir));
    expect(after.snapshot(created.roomId)?.state.status).toBe('resigned');
    expect(after.snapshot(created.roomId)?.replayId).toBeNull();
  });
});

describe('the health check', () => {
  it('reports how full the disk is but stays healthy', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let reads = 0;
    const disk = new DiskWatch({ rooms: dir, replays: join(dir, 'r'), team: join(dir, 't') }, () => {
      reads += 1;
      return { totalBytes: 100, freeBytes: 5 };
    });
    const walk = vi.spyOn(disk, 'report');
    const server = createGameServer({ disk });
    const res = await server.app.inject({ url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, disk: { usedPct: 95, warn: true } });
    // No folder walk on the health check.
    walk.mockClear();
    await server.app.inject({ url: '/health' });
    expect(walk).not.toHaveBeenCalled();
    expect(reads).toBeGreaterThan(0);
    server.io.close();
    await server.app.close();
  });

  it('stays healthy when the disk cannot be read', async () => {
    const disk = new DiskWatch({ rooms: dir, replays: dir, team: dir }, () => {
      throw new Error('gone');
    });
    const server = createGameServer({ disk });
    const res = await server.app.inject({ url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
    server.io.close();
    await server.app.close();
  });

  it('is plain without a data disk', async () => {
    const server = createGameServer();
    expect((await server.app.inject({ url: '/health' })).json()).toEqual({ ok: true });
    server.io.close();
    await server.app.close();
  });
});
