import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';
import { MemoryReplays } from './store';
import { fakeMoveHintsFor, fromWire, MODIFIER_IDS, replayFrames, toWire, type GameState } from '@pigeon-chess/game-core';

// MOD-D007 Recalculating… rules version 2: a fake dot picked online costs the turn.

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

/** A room with Recalculating… in play and both drafts finished, White to move. */
function room() {
  const rooms = new RoomManager();
  rooms.replays = new MemoryReplays();
  const created = rooms.create(undefined, { draft: true });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId);
  const id = created.roomId;
  expect(rooms.draftPick(id, 'white', MODIFIER_IDS.recalculating)).toEqual({ ok: true });
  expect(rooms.draftFinish(id, 'black')).toEqual({ ok: true });
  expect(rooms.draftFinish(id, 'white')).toEqual({ ok: true });
  return { rooms, id };
}

/** A fake dot for White's g1 knight, as White's own board shows it. */
function whiteFake(rooms: RoomManager, id: string): string {
  // The snapshot White's board gets: its own view of the game.
  return fakeMoveHintsFor(fromWire(rooms.snapshot(id, 'white')!.state), 'g1')[0];
}

describe('Recalculating… online', () => {
  it('a fake dot the seat was shown passes the turn, and is kept for the replay', () => {
    const { rooms, id } = room();
    const fake = whiteFake(rooms, id);
    expect(rooms.pickFakeDot(id, 'white', { from: 'g1', to: fake })).toEqual({ ok: true });
    const state = fromWire(rooms.snapshot(id)!.state);
    expect(state.turn).toBe('black');
    expect(state.pieces.get('g1')?.type).toBe('knight');

    // The record keeps the pass, and replaying it ends on the server's position.
    expect(rooms.move(id, 'black', { from: 'e7', to: 'e5' })).toEqual({ ok: true });
    const before = fromWire(rooms.snapshot(id)!.state);
    expect(rooms.resign(id, 'white')).toMatchObject({ ok: true });
    const record = rooms.replay(rooms.snapshot(id)!.replayId!)!;
    expect(record.actions.map(a => a.t)).toEqual(['recalc', 'move', 'resign']);
    const frames = replayFrames(record.id, record.prngSeed, record.modifiers, record.actions, record.relics, record.streak)!;
    expect(frames).not.toBeNull();
    const plain = (s: GameState) => JSON.stringify(toWire({ ...s, eventHistory: [] }).pieces).replace(UUID, 'id');
    expect(plain(frames[2])).toBe(plain(before));
    expect(frames[1].turn).toBe('black');
  });

  it('refuses a square that was not a fake dot, a real move, and the wrong seat', () => {
    const { rooms, id } = room();
    expect(rooms.pickFakeDot(id, 'white', { from: 'g1', to: 'f3' })).toMatchObject({ ok: false });
    expect(rooms.pickFakeDot(id, 'white', { from: 'g1', to: 'a8' })).toMatchObject({ ok: false });
    expect(rooms.pickFakeDot(id, 'black', { from: 'g1', to: whiteFake(rooms, id) })).toMatchObject({ ok: false });
    expect(rooms.pickFakeDot(id, 'white', { from: 'zz', to: 'g1' })).toMatchObject({ ok: false });
    expect(fromWire(rooms.snapshot(id)!.state).turn).toBe('white');
  });
});
