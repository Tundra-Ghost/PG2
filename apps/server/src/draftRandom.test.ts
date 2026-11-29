import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';

function draftRoom() {
  const rooms = new RoomManager();
  const created = rooms.create(undefined, { draft: true });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId);
  return { rooms, id: created.roomId };
}

describe('online draft Random', () => {
  it('picks for a Random seat on its turn and again after each opponent pick', () => {
    const { rooms, id } = draftRoom();
    expect(rooms.draftRandom(id, 'white')).toEqual({ ok: true });
    let draft = rooms.snapshot(id)!.draft!;
    expect(draft.random?.white).toBe(true);
    expect(draft.picks.white).toHaveLength(1);
    expect(draft.turn).toBe('black');

    expect(rooms.draftPick(id, 'black', 'MOD-C020')).toEqual({ ok: true });
    draft = rooms.snapshot(id)!.draft!;
    // White's next pick is made right away, so it is Black's turn again (or White is out of picks).
    expect(draft.picks.white.length).toBeGreaterThanOrEqual(1);
    expect(draft.turn === 'black' || draft.done.white).toBe(true);
  });

  it('starts the game once both seats go Random', () => {
    const { rooms, id } = draftRoom();
    expect(rooms.draftRandom(id, 'black')).toEqual({ ok: true });
    expect(rooms.draftRandom(id, 'white')).toEqual({ ok: true });
    const snap = rooms.snapshot(id)!;
    expect(snap.draft!.turn).toBeNull();
    expect(rooms.draftRandom(id, 'white')).toEqual({ ok: false, reason: 'The draft is over.' });
  });
});
