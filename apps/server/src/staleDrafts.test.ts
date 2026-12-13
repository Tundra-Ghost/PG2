import { describe, expect, it } from 'vitest';
import { DRAFT_EXPIRY_MS, RoomManager, type Player } from './rooms';
import type { Square } from '@pigeon-chess/game-core';

// #1021: a room left in its draft stopped showing as "Drafting" in Ongoing games only after
// two weeks. Now it goes after DRAFT_EXPIRY_MS, once both players sat down and nobody is connected.

const alice: Player = { id: 'a', username: 'alice' };
const bob: Player = { id: 'b', username: 'bob' };

function setup() {
  let now = 1_000_000;
  const rooms = new RoomManager(undefined, () => now);
  return { rooms, later: (ms: number) => (now += ms) };
}

/** A two-seat room; with `draft`, it starts in the modifier draft. */
function seat(rooms: RoomManager, draft: boolean) {
  const created = rooms.create(alice, { draft });
  if (!created.ok) throw new Error(created.reason);
  const joined = rooms.join(created.roomId, undefined, bob);
  if (!joined.ok) throw new Error(joined.reason);
  return { roomId: created.roomId, white: created.token, black: joined.token };
}

function leaveBoth(rooms: RoomManager, roomId: string) {
  rooms.setConnected(roomId, 'white', false);
  rooms.setConnected(roomId, 'black', false);
}

describe('left drafts expire (#1021)', () => {
  it('deletes a draft nobody touched for DRAFT_EXPIRY_MS once both players have gone', () => {
    const { rooms, later } = setup();
    const { roomId, white } = seat(rooms, true);
    leaveBoth(rooms, roomId);
    expect(rooms.summaries([{ roomId, token: white }])[0].drafting).toBe(true);
    later(DRAFT_EXPIRY_MS + 1);
    // Listing the games clears it, without waiting for the hourly sweep.
    expect(rooms.summaries([{ roomId, token: white }])).toEqual([]);
    expect(rooms.snapshot(roomId)).toBeNull();
  });

  it('keeps a draft that is younger than DRAFT_EXPIRY_MS', () => {
    const { rooms, later } = setup();
    const { roomId, white } = seat(rooms, true);
    leaveBoth(rooms, roomId);
    later(DRAFT_EXPIRY_MS - 1000);
    rooms.expireOld();
    expect(rooms.summaries([{ roomId, token: white }])).toHaveLength(1);
  });

  it('keeps a draft while someone is still connected (a host waiting in the lobby)', () => {
    const { rooms, later } = setup();
    const { roomId, white } = seat(rooms, true);
    rooms.setConnected(roomId, 'black', false);
    later(DRAFT_EXPIRY_MS + 1);
    rooms.expireOld();
    expect(rooms.snapshot(roomId)).not.toBeNull();
    expect(rooms.summaries([{ roomId, token: white }])).toHaveLength(1);
  });

  it('a pick starts the window again', () => {
    const { rooms, later } = setup();
    const { roomId, white } = seat(rooms, true);
    leaveBoth(rooms, roomId);
    later(DRAFT_EXPIRY_MS - 1000);
    expect(rooms.draftPick(roomId, 'white', 'MOD-C020')).toEqual({ ok: true });
    later(DRAFT_EXPIRY_MS - 1000);
    expect(rooms.summaries([{ roomId, token: white }])).toHaveLength(1);
  });

  it('keeps a friend challenge with a draft while it waits for the friend', () => {
    const { rooms, later } = setup();
    const created = rooms.create(alice, { draft: true, casual: true, challenge: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.setConnected(created.roomId, 'white', false);
    later(DRAFT_EXPIRY_MS + 1);
    rooms.expireOld();
    expect(rooms.challengeWaiting(created.roomId)).toBe(true);
  });

  it('never touches a started game, however long it waits', () => {
    const { rooms, later } = setup();
    const { roomId, white } = seat(rooms, false);
    for (const [i, move] of ['e2e4', 'e7e5'].entries()) {
      const res = rooms.move(roomId, i === 0 ? 'white' : 'black', { from: move.slice(0, 2) as Square, to: move.slice(2, 4) as Square });
      expect(res.ok).toBe(true);
    }
    leaveBoth(rooms, roomId);
    later(DRAFT_EXPIRY_MS + 1);
    rooms.expireOld();
    expect(rooms.summaries([{ roomId, token: white }])).toHaveLength(1);
  });
});

describe('Ongoing games avatars (#1021)', () => {
  it("sends the opponent's pigeon avatar with each game", () => {
    const { rooms } = setup();
    rooms.avatarFor = id => (id === 'b' ? { hat: 'hat-cap' } : {});
    const { roomId, white, black } = seat(rooms, false);
    expect(rooms.summaries([{ roomId, token: white }])[0].opponentAvatar).toEqual({ hat: 'hat-cap' });
    expect(rooms.summaries([{ roomId, token: black }])[0].opponentAvatar).toEqual({});
  });

  it('sends no avatar for an empty seat', () => {
    const { rooms } = setup();
    const created = rooms.create(alice, {});
    if (!created.ok) throw new Error(created.reason);
    expect(rooms.summaries([{ roomId: created.roomId, token: created.token }])[0].opponentAvatar).toBeNull();
  });
});
