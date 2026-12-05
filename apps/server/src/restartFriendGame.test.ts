import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomManager } from './rooms';
import { FileStore, FileTeamStore, writeFileAtomic } from './store';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'pg2-restart-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const ALICE = { id: 'u-alice', username: 'alice' };
const BOB = { id: 'u-bob', username: 'bob' };

/** A casual, untimed, drafted friend challenge between two accounts, a few moves in. */
function friendGameMidway() {
  const rooms = new RoomManager(new FileStore(dir));
  rooms.trinketsFor = () => [];
  const created = rooms.create(ALICE, { draft: true, casual: true, challenge: true, timeControl: 'untimed' });
  if (!created.ok) throw new Error(created.reason);
  const joined = rooms.join(created.roomId, undefined, BOB);
  if (!joined.ok) throw new Error(joined.reason);
  const id = created.roomId;
  const first = rooms.snapshot(id)!.draft!.turn ?? 'white';
  expect(rooms.draftPick(id, first, 'MOD-C009').ok).toBe(true);
  for (let i = 0; i < 8; i += 1) {
    rooms.draftFinish(id, 'white');
    rooms.draftFinish(id, 'black');
  }
  expect(rooms.snapshot(id)!.state.status).toBe('active');
  rooms.chat(id, 'white', 'brb');
  for (const [color, from, to] of [['white', 'e2', 'e4'], ['black', 'e7', 'e5'], ['white', 'g1', 'f3']] as const) {
    const res = rooms.move(id, color, { from, to });
    if (!res.ok) throw new Error(`${color} ${from}-${to}: ${res.reason}`);
  }
  // Both players close the app: they hold no connection, and the server goes down.
  rooms.setConnected(id, 'white', false);
  rooms.setConnected(id, 'black', false);
  rooms.closeIfEmpty(id);
  rooms.dispose();
  return { id };
}

describe('a server restart in the middle of a friend game', () => {
  it('brings the game back for both players, signed in on another device', () => {
    const { id } = friendGameMidway();
    const after = new RoomManager(new FileStore(dir));

    for (const [player, color] of [[ALICE, 'white'], [BOB, 'black']] as const) {
      // A new device: no saved seats, only the account.
      const list = after.summaries([], player);
      expect(list).toMatchObject([{ roomId: id, color, status: 'active', drafting: false, moveCount: 3 }]);
      const mods = list[0]!.modifiers!;
      expect(mods.yours.length + mods.theirs.length).toBe(1);
      expect(after.join(id, undefined, player)).toMatchObject({ ok: true, color });
    }
    const snap = after.snapshot(id)!;
    expect(snap.timeControl).toBe('untimed');
    expect(snap.clock).toBeNull();
    expect(after.chatHistory(id).map(line => line.text)).toEqual(['brb']);
    // And the game plays on.
    expect(after.move(id, 'black', { from: 'b8', to: 'c6' })).toEqual({ ok: true });
    after.dispose();
  });

  it('a write cut off mid-way is dropped and the last whole save is used', () => {
    const { id } = friendGameMidway();
    writeFileSync(join(dir, `${id}.json.4242.tmp`), '{"id":"' + id + '","sta');
    const after = new RoomManager(new FileStore(dir));
    expect(after.snapshot(id)!.state.moveHistory).toHaveLength(3);
    expect(after.quarantined()).toEqual([]);
    expect(readdirSync(dir).filter(name => name.endsWith('.tmp'))).toEqual([]);
    after.dispose();
  });

  it('a whole save cut off before its rename is the newest state and is kept', () => {
    const { id } = friendGameMidway();
    const saved = JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8'));
    // Flushed but never renamed: one more move than the room file.
    const rooms = new RoomManager(new FileStore(dir));
    expect(rooms.move(id, 'black', { from: 'b8', to: 'c6' })).toEqual({ ok: true });
    const newer = readFileSync(join(dir, `${id}.json`), 'utf8');
    rooms.dispose();
    writeFileSync(join(dir, `${id}.json`), JSON.stringify(saved));
    writeFileSync(join(dir, `${id}.json.4242.tmp`), newer);
    expect(new RoomManager(new FileStore(dir)).snapshot(id)!.state.moveHistory).toHaveLength(4);
  });

  it('a brand-new room whose first save was cut off is never lost', () => {
    const { id } = friendGameMidway();
    const file = join(dir, `${id}.json`);
    const whole = readFileSync(file, 'utf8');
    rmSync(file);
    writeFileSync(join(dir, `${id}.json.tmp`), whole);
    expect(new RoomManager(new FileStore(dir)).snapshot(id)).not.toBeNull();

    // Cut off and with no room file: kept in quarantine, not deleted.
    rmSync(file);
    writeFileSync(join(dir, `${id}.json.7.tmp`), whole.slice(0, 40));
    const rooms = new RoomManager(new FileStore(dir));
    expect(rooms.quarantined().map(room => room.roomId)).toEqual([id]);
  });

  it('a leftover that cannot be handled never stops the server from starting', () => {
    const { id } = friendGameMidway();
    mkdirSync(join(dir, `${id}.json.99.tmp`));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(new RoomManager(new FileStore(dir)).snapshot(id)).not.toBeNull();
  });

  it('2v1 rooms settle cut-off writes the same way', () => {
    const team = join(dir, 'team');
    new FileTeamStore(team);
    writeFileSync(join(team, 'TEAM1.json.5.tmp'), '{"id":"TEAM1"');
    writeFileSync(join(team, 'TEAM1.json'), '{bad');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = new FileTeamStore(team);
    store.loadAll();
    expect(readdirSync(team).filter(name => name.endsWith('.tmp'))).toEqual([]);
  });

  it('a save that fails keeps the last whole save and leaves no temp file', () => {
    const { id } = friendGameMidway();
    const file = join(dir, `${id}.json`);
    const before = readFileSync(file, 'utf8');
    const rooms = new RoomManager(new FileStore(dir));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // Something else holds the room's name: every save of it now fails at the rename.
    rmSync(file);
    mkdirSync(file);
    writeFileSync(join(file, 'x'), '');
    expect(rooms.move(id, 'black', { from: 'b8', to: 'c6' })).toEqual({ ok: true });
    expect(readdirSync(dir).filter(name => name.endsWith('.tmp'))).toEqual([]);
    rmSync(file, { recursive: true });
    writeFileSync(file, before);
    expect(new RoomManager(new FileStore(dir)).snapshot(id)!.state.moveHistory).toHaveLength(3);
  });
});

describe('writeFileAtomic', () => {
  it('writes the whole file and leaves no temp file', () => {
    const file = join(dir, 'a.json');
    writeFileAtomic(file, '{"a":1}');
    writeFileAtomic(file, '{"a":2}');
    expect(readFileSync(file, 'utf8')).toBe('{"a":2}');
    expect(readdirSync(dir).filter(name => name.endsWith('.tmp'))).toEqual([]);
  });

  it('keeps the old file and removes the temp file when the rename fails', () => {
    // A folder where the file should be: the rename over it fails.
    const file = join(dir, 'b.json');
    mkdirSync(file);
    writeFileSync(join(file, 'inside'), 'x');
    expect(() => writeFileAtomic(file, '{}')).toThrow();
    expect(readdirSync(dir).filter(name => name.endsWith('.tmp'))).toEqual([]);
    expect(readdirSync(file)).toEqual(['inside']);
  });
});
