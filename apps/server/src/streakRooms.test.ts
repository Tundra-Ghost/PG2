import { describe, expect, it } from 'vitest';
import { fromWire } from '@pigeon-chess/game-core';
import { RoomManager } from './rooms';

function room(opts: { casual?: boolean; draft?: boolean }, guest = false) {
  const rooms = new RoomManager();
  const created = rooms.create({ id: 'a', username: 'ann' }, opts);
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId, undefined, guest ? undefined : { id: 'b', username: 'bob' });
  return { rooms, id: created.roomId };
}

describe('capture streak in online rooms', () => {
  it('is on in casual rooms and off in Ranked', () => {
    const casual = room({ casual: true });
    expect(fromWire(casual.rooms.snapshot(casual.id)!.state).streak?.rules).toBe('on');
    const ranked = room({});
    expect(fromWire(ranked.rooms.snapshot(ranked.id)!.state).streak).toBeUndefined();
    // A Ranked room a guest joins plays casual, so the streak is on.
    const guest = room({}, true);
    expect(fromWire(guest.rooms.snapshot(guest.id)!.state).streak?.rules).toBe('on');
  });

  it('is on in a casual drafted game once the draft ends', () => {
    const { rooms, id } = room({ casual: true, draft: true });
    rooms.draftFinish(id, 'white');
    rooms.draftFinish(id, 'black');
    expect(fromWire(rooms.snapshot(id)!.state).streak?.rules).toBe('on');
  });

  it('refuses the payoff until it is earned, and in Ranked', () => {
    const casual = room({ casual: true });
    expect(casual.rooms.move(casual.id, 'white', { from: 'e1', to: 'e1', nuke: true })).toMatchObject({ ok: false, reason: 'Needs 25 captures in a row.' });
    const ranked = room({});
    expect(ranked.rooms.move(ranked.id, 'white', { from: 'e1', to: 'e1', nuke: true })).toMatchObject({ ok: false, reason: 'Not in this game.' });
  });
});
