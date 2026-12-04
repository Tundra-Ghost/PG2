import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';

const RESPAWN = 'MOD-E021';

describe('ranked draft rules', () => {
  it('keeps Respawn out of a Ranked room draft', () => {
    const rooms = new RoomManager();
    const created = rooms.create({ id: 'a', username: 'ann' }, { draft: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'b', username: 'bob' });
    expect(rooms.snapshot(created.roomId)!.draft!.ranked).toBe(true);
    expect(rooms.draftPick(created.roomId, 'white', RESPAWN)).toEqual({ ok: false, reason: 'Not in Ranked yet.' });
  });

  it('offers Respawn in a casual room, and once a ranked room turns casual', () => {
    const rooms = new RoomManager();
    const casual = rooms.create({ id: 'a', username: 'ann' }, { draft: true, casual: true });
    if (!casual.ok) throw new Error(casual.reason);
    rooms.join(casual.roomId, undefined, { id: 'b', username: 'bob' });
    expect(rooms.draftPick(casual.roomId, 'white', RESPAWN)).toEqual({ ok: true });

    // A guest sits down: the room plays casual, so the draft does too.
    const guest = rooms.create({ id: 'c', username: 'cat' }, { draft: true });
    if (!guest.ok) throw new Error(guest.reason);
    rooms.join(guest.roomId);
    expect(rooms.snapshot(guest.roomId)!.draft!.ranked).toBe(false);
    expect(rooms.draftPick(guest.roomId, 'white', RESPAWN)).toEqual({ ok: true });
  });
});
