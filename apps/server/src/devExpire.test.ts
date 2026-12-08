import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';
import { createGameServer } from './server';

const ANN = { id: 'u-ann', username: 'ann' };
const BOB = { id: 'u-bob', username: 'bob' };

function playedRoom() {
  const rooms = new RoomManager();
  const created = rooms.create(ANN, { casual: true });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId, undefined, BOB);
  expect(rooms.move(created.roomId, 'white', { from: 'e2', to: 'e4' }).ok).toBe(true);
  expect(rooms.move(created.roomId, 'black', { from: 'e7', to: 'e5' }).ok).toBe(true);
  return { rooms, id: created.roomId };
}

describe('dev: expire an abandoned online room now', () => {
  it('is refused unless dev tools are on, which they never are by default', () => {
    const { rooms, id } = playedRoom();
    expect(rooms.devTools).toBe(false);
    expect(rooms.devExpire(id)).toEqual({ ok: false, reason: 'Not available.' });
    expect(rooms.snapshot(id)!.state.status).toBe('active');
  });

  it('with dev tools on, ends a started game as abandoned (the side to move loses)', () => {
    const { rooms, id } = playedRoom();
    rooms.devTools = true;
    expect(rooms.devExpire(id.toLowerCase())).toEqual({ ok: true, result: 'abandoned' });
    expect(rooms.snapshot(id)!.state.status).toBe('abandoned');
    expect(rooms.devExpire('NOPE1')).toEqual({ ok: false, reason: 'No room with that code.' });
  });

  it('the route does not exist on a server without dev tools (production)', async () => {
    const live = createGameServer({});
    const off = await live.app.inject({ method: 'GET', url: '/api/dev/expire-room?code=ABCDE' });
    expect(off.statusCode).toBe(404);
    expect(off.json()).not.toHaveProperty('result');
    await live.app.close();

    const dev = createGameServer({ devTools: true });
    const created = dev.rooms.create(ANN, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    // A room with no game yet is left alone (a typo must not delete a game).
    const early = await dev.app.inject({ method: 'GET', url: `/api/dev/expire-room?code=${created.roomId}` });
    expect(early.statusCode).toBe(404);
    expect(dev.rooms.snapshot(created.roomId)).not.toBeNull();
    dev.rooms.join(created.roomId, undefined, BOB);
    dev.rooms.move(created.roomId, 'white', { from: 'e2', to: 'e4' });
    dev.rooms.move(created.roomId, 'black', { from: 'e7', to: 'e5' });
    const on = await dev.app.inject({ method: 'GET', url: `/api/dev/expire-room?code=${created.roomId}` });
    expect(on.json()).toEqual({ ok: true, result: 'abandoned' });
    await dev.app.close();
  });
});
