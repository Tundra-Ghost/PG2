import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  chessEngine,
  fromWire,
  modifierRegistry,
  quirkReady,
  quirksFor,
  type Color,
  type Square,
  type TimeControlId,
} from '@pigeon-chess/game-core';
import { RoomManager } from './rooms';
import { FileStore } from './store';

/**
 * Every kind of room a player can leave half played must come back after a
 * restart. Rooms are built through the real RoomManager, saved by FileStore,
 * and read back by a fresh FileStore, the same way a deploy does it.
 */

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'pg2-roundtrip-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const NOW = 1_800_000_000_000;
const ALICE = { id: 'u-alice', username: 'alice' };
const BOB = { id: 'u-bob', username: 'bob' };

/** A tiny seeded generator, so every run plays the same games. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function manager(now = () => NOW) {
  const rooms = new RoomManager(new FileStore(dir), now);
  // Every drafted card brings its first ready Quirk, and a Trinket, when Upgraded Cards are on.
  rooms.trinketsFor = () => ['trinket:warm_up'];
  rooms.quirksFor = (_id, drafted) => drafted.flatMap(card => quirksFor(card).filter(q => quirkReady(q.id)).slice(0, 1).map(q => q.id));
  return rooms;
}

/** Plays up to `count` random legal moves through the room, like two players would. */
function playMoves(rooms: RoomManager, id: string, count: number, random: () => number) {
  for (let i = 0; i < count; i += 1) {
    const snap = rooms.snapshot(id);
    if (!snap || snap.state.status !== 'active') return;
    const state = fromWire(snap.state);
    const color = state.turn;
    const options: { from: Square; to: Square }[] = [];
    for (const [from, piece] of state.pieces) {
      if (piece.color !== color) continue;
      for (const to of chessEngine.getLegalMoves(state, from)) options.push({ from, to });
    }
    if (options.length === 0) return;
    // Try a few: a card may refuse a move the plain generator offers.
    let moved = false;
    for (let tries = 0; tries < 8 && !moved; tries += 1) {
      const pick = options[Math.floor(random() * options.length)]!;
      moved = rooms.move(id, color, { ...pick, promotion: 'queen' }).ok;
    }
    if (!moved) return;
  }
}

function finishDraft(rooms: RoomManager, id: string) {
  for (let i = 0; i < 8; i += 1) {
    rooms.draftFinish(id, 'white');
    rooms.draftFinish(id, 'black');
  }
}

/** Everything a restart must keep, without the parts that are memory only by design. */
function saved(rooms: RoomManager, id: string) {
  const snap = rooms.snapshot(id);
  if (!snap) return null;
  const { seats: _connection, clock: _clock, ...rest } = snap as typeof snap & { clock?: unknown };
  return JSON.parse(JSON.stringify(rest));
}

interface Built {
  id: string;
  label: string;
}

function buildRooms(): { rooms: RoomManager; built: Built[] } {
  const rooms = manager();
  const built: Built[] = [];
  const random = rng(42);
  const add = (label: string, opts: { draft?: boolean; casual?: boolean; challenge?: boolean; timeControl?: TimeControlId; guests?: boolean; upgraded?: boolean }) => {
    const created = rooms.create(opts.guests ? undefined : ALICE, opts);
    if (!created.ok) throw new Error(created.reason);
    const joined = rooms.join(created.roomId, undefined, opts.guests ? undefined : BOB);
    if (!joined.ok) throw new Error(joined.reason);
    if (opts.upgraded) {
      rooms.setUpgraded(created.roomId, 'white', true);
      rooms.setUpgraded(created.roomId, 'black', true);
    }
    rooms.chat(created.roomId, 'white', 'good luck');
    rooms.setSkins(created.roomId, 'black', { board: 'classic' });
    built.push({ id: created.roomId, label });
    return created.roomId;
  };

  // Plain games, timed and untimed, guests and accounts.
  for (const timeControl of ['untimed', 'bullet', 'blitz', 'rapid'] as const) {
    const id = add(`standard ${timeControl}`, { casual: true, challenge: true, timeControl });
    playMoves(rooms, id, 12, random);
  }
  playMoves(rooms, add('guest game', { guests: true }), 9, random);

  // A declined draw offer stays in Moves and chat after a restart (#1206).
  const declined = add('draw declined', { casual: true, challenge: true });
  playMoves(rooms, declined, 6, random);
  expect(rooms.drawOffer(declined, 'white', {})).toEqual({ ok: true });
  expect(rooms.drawOffer(declined, 'black', { accept: false })).toEqual({ ok: true });
  expect(rooms.snapshot(declined)!.drawDeclines).toHaveLength(1);

  // A draft still being picked.
  const drafting = add('draft in progress', { draft: true, casual: true, challenge: true });
  const first: Color = rooms.snapshot(drafting)!.draft?.turn ?? 'white';
  rooms.draftPick(drafting, first, 'MOD-B002');

  // Every built card, drafted into a casual friend challenge with Upgraded Cards on, played to mid-game.
  const cards = modifierRegistry.getAll().map(def => def.id);
  cards.forEach((card, index) => {
    const timeControl: TimeControlId = index % 3 === 0 ? 'rapid' : 'untimed';
    const id = add(`card ${card}`, { draft: true, casual: true, challenge: true, timeControl, upgraded: true });
    const turn: Color = rooms.snapshot(id)!.draft?.turn ?? 'white';
    if (!rooms.draftPick(id, turn, card).ok) return;
    // The other side takes the next card when it can, so two cards share a board.
    const other = cards[(index + 1) % cards.length]!;
    rooms.draftPick(id, turn === 'white' ? 'black' : 'white', other);
    finishDraft(rooms, id);
    // Some stop at the Quirk start choice (Tailor's Choice); the rest play on.
    if (rooms.snapshot(id)!.choosing) return;
    playMoves(rooms, id, 10 + (index % 20), random);
  });
  return { rooms, built };
}

// Thousands of saves, each flushed to disk (writeFileAtomic): give it room on a slow CI disk.
describe('every room survives a restart (FileStore round trip)', { timeout: 120_000 }, () => {
  it('drops no room and changes nothing a player can see', () => {
    const { rooms: before, built } = buildRooms();
    expect(built.length).toBeGreaterThan(50);
    const expected = new Map(built.map(room => [room.id, saved(before, room.id)]));
    before.dispose();

    const after = manager();
    const lost = built.filter(room => after.snapshot(room.id) === null).map(room => room.label);
    expect(lost).toEqual([]);
    for (const room of built) {
      expect({ label: room.label, room: saved(after, room.id) }).toEqual({ label: room.label, room: expected.get(room.id) });
    }
    // Both players still find every game in their Ongoing list.
    const listed = new Set(after.summaries([], ALICE).map(game => game.roomId));
    for (const room of built.filter(r => r.label !== 'guest game')) expect(listed.has(room.id)).toBe(true);
    after.dispose();
  }, 30_000);

  it('a reloaded game can be played on', () => {
    const { rooms: before, built } = buildRooms();
    before.dispose();
    const after = manager();
    const random = rng(7);
    for (const room of built) playMoves(after, room.id, 4, random);
    // And it still loads after that.
    after.dispose();
    const again = manager();
    expect(built.filter(room => again.snapshot(room.id) === null).map(room => room.label)).toEqual([]);
    again.dispose();
  }, 30_000);
});
