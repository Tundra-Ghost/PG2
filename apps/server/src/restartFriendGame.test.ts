import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';
import { FileStore, writeFileAtomic } from './store';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'pg2-restart-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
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
  return { id, before: rooms };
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

  it('a restart in the middle of a save keeps the last whole save', () => {
    const { id } = friendGameMidway();
    // What a crash mid-write leaves behind: a half-written temp file.
    writeFileSync(join(dir, `${id}.json.tmp`), '{"id":"' + id + '","sta');
    const after = new RoomManager(new FileStore(dir));
    expect(after.snapshot(id)!.state.moveHistory).toHaveLength(3);
    expect(after.quarantined()).toEqual([]);
    expect(readdirSync(dir).filter(name => name.endsWith('.tmp'))).toEqual([]);
    after.dispose();
  });
});

describe('writeFileAtomic', () => {
  it('writes the whole file and leaves no temp file', () => {
    const file = join(dir, 'a.json');
    writeFileAtomic(file, '{"a":1}');
    writeFileAtomic(file, '{"a":2}');
    expect(readFileSync(file, 'utf8')).toBe('{"a":2}');
    expect(existsSync(`${file}.tmp`)).toBe(false);
  });

  it('keeps the old file and removes the temp file when the rename fails', () => {
    // A folder where the file should be: the rename over it fails.
    const file = join(dir, 'b.json');
    mkdirSync(file);
    writeFileSync(join(file, 'inside'), 'x');
    expect(() => writeFileAtomic(file, '{}')).toThrow();
    expect(existsSync(`${file}.tmp`)).toBe(false);
    expect(readdirSync(file)).toEqual(['inside']);
  });
});
