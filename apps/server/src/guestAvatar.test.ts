import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';
import { MemoryReplays } from './store';

/** A casual room with two guests seated. */
function guestRoom() {
  const rooms = new RoomManager();
  rooms.replays = new MemoryReplays();
  const created = rooms.create(undefined, { casual: true });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId);
  return { rooms, id: created.roomId };
}

describe("a guest's pigeon in online rooms", () => {
  it('shows the opponent the pigeon a guest sent', () => {
    const { rooms, id } = guestRoom();
    expect(rooms.snapshot(id, 'white')!.avatars).toEqual({ white: null, black: null });
    expect(rooms.setGuestAvatar(id, 'black', { body: 'avatar:slate', head: 'avatar:beanie', held: 'avatar:baguette' })).toBe(true);
    expect(rooms.snapshot(id, 'white')!.avatars?.black).toEqual({ body: 'avatar:slate', head: 'avatar:beanie', held: 'avatar:baguette' });
    // The same pigeon again changes nothing.
    expect(rooms.setGuestAvatar(id, 'black', { body: 'avatar:slate', head: 'avatar:beanie', held: 'avatar:baguette' })).toBe(false);
  });

  it('keeps only starter parts in their own slot, like an account with only starter items', () => {
    const { rooms, id } = guestRoom();
    rooms.setGuestAvatar(id, 'white', {
      body: 'avatar:beanie', // a head in the body slot
      held: 'avatar:golden_baguette', // earned, not a starter part
      head: 'https://evil.example/x.png',
      eyes: 42,
    });
    expect(rooms.snapshot(id, 'black')!.avatars?.white).toEqual({ body: 'avatar:rock_dove' });
    expect(rooms.setGuestAvatar(id, 'white', 'junk')).toBe(false);
  });

  it("never sets an account's pigeon, which comes from its progression", () => {
    const rooms = new RoomManager();
    rooms.replays = new MemoryReplays();
    rooms.avatarFor = () => ({ body: 'avatar:slate' });
    const created = rooms.create({ id: 'u1', username: 'alice' }, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    expect(rooms.setGuestAvatar(created.roomId, 'white', { body: 'avatar:rock_dove' })).toBe(false);
    expect(rooms.snapshot(created.roomId, 'white')!.avatars?.white).toEqual({ body: 'avatar:slate' });
  });

  it("shows the account's own pigeon once a guest seat is claimed by signing in", () => {
    const rooms = new RoomManager();
    rooms.replays = new MemoryReplays();
    rooms.avatarFor = () => ({ body: 'avatar:slate', held: 'avatar:golden_baguette' });
    const created = rooms.create(undefined, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    const black = rooms.join(created.roomId);
    if (!black.ok) throw new Error(black.reason);
    expect(rooms.setGuestAvatar(created.roomId, 'black', { body: 'avatar:rock_dove' })).toBe(true);
    rooms.join(created.roomId, black.token, { id: 'u2', username: 'bob' });
    expect(rooms.snapshot(created.roomId, 'white')!.avatars?.black).toEqual({ body: 'avatar:slate', held: 'avatar:golden_baguette' });
  });

  it('limits how often a guest can change it', () => {
    const { rooms, id } = guestRoom();
    const changes = Array.from({ length: 8 }, (_, i) => rooms.setGuestAvatar(id, 'white', { body: i % 2 ? 'avatar:slate' : 'avatar:rock_dove' }));
    expect(changes.filter(Boolean)).toHaveLength(5);
  });
});
