import { describe, expect, it } from 'vitest';
import { fromWire, getTaxDayPawn, type GameState } from '@pigeon-chess/game-core';
import { RoomManager } from './rooms';
import { createGameServer } from './server';

const ANN = { id: 'u-ann', username: 'ann' };
const BOB = { id: 'u-bob', username: 'bob' };

/** A seat's board as its browser decodes it (snapshot states are in the wire format). */
function seen(rooms: RoomManager, id: string, viewer?: 'white' | 'black'): GameState {
  return fromWire(rooms.snapshot(id, viewer)!.state);
}

function seatedRoom() {
  const rooms = new RoomManager();
  const created = rooms.create(ANN, { casual: true });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId, undefined, BOB);
  return { rooms, id: created.roomId };
}

describe('dev: put an online room into a playtest position', () => {
  it('is refused unless dev tools are on', () => {
    const { rooms, id } = seatedRoom();
    expect(rooms.devScenario(id, 'tax-dark')).toEqual({ ok: false, reason: 'Not available.' });
  });

  it('tax-dark: Tax Day in the dark round; Black sees no mark, not even on the pawn it can see', () => {
    const { rooms, id } = seatedRoom();
    rooms.devTools = true;
    expect(rooms.devScenario(id.toLowerCase(), 'tax-dark')).toEqual({ ok: true, scenario: 'tax-dark' });
    const full = seen(rooms, id);
    expect(full.flags.fullMoveNumber).toBe(11);
    expect(getTaxDayPawn(full)).toBe('a2');
    const black = seen(rooms, id, 'black');
    expect(black.pieces.get('e4')).toBeDefined();
    expect(black.pieces.get('a2')).toBeUndefined();
    expect(getTaxDayPawn(black)).toBeNull();
    expect(getTaxDayPawn(seen(rooms, id, 'white'))).toBe('a2');
    // It plays on: White's move, and the tax is collected.
    expect(rooms.move(id, 'white', { from: 'g1', to: 'f3' }).ok).toBe(true);
    expect(seen(rooms, id).pieces.get('a2')).toBeUndefined();
  });

  it('tax-light: the same tax day with the lights on; both players see the mark', () => {
    const { rooms, id } = seatedRoom();
    rooms.devTools = true;
    expect(rooms.devScenario(id, 'tax-light').ok).toBe(true);
    expect(getTaxDayPawn(seen(rooms, id, 'black'))).toBe('a2');
    expect(getTaxDayPawn(seen(rooms, id, 'white'))).toBe('a2');
  });

  it('turns down an unknown scenario, an unknown room and a room still waiting for a player', () => {
    const rooms = new RoomManager();
    rooms.devTools = true;
    const created = rooms.create(ANN, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    expect(rooms.devScenario(created.roomId, 'tax-dark').ok).toBe(false);
    rooms.join(created.roomId, undefined, BOB);
    expect(rooms.devScenario(created.roomId, 'nope').ok).toBe(false);
    expect(rooms.devScenario('NOPE1', 'tax-dark')).toEqual({ ok: false, reason: 'No room with that code.' });
  });

  it('turns down a ranked, timed or drafted room, so nothing is rated, timed wrongly or rebuilt', () => {
    const rooms = new RoomManager();
    rooms.devTools = true;
    const open = (opts: Parameters<RoomManager['create']>[1]) => {
      const created = rooms.create(ANN, opts);
      if (!created.ok) throw new Error(created.reason);
      rooms.join(created.roomId, undefined, BOB);
      return created.roomId;
    };
    const reason = 'Only a casual, untimed room without a draft.';
    expect(rooms.devScenario(open({}), 'tax-dark')).toEqual({ ok: false, reason });
    expect(rooms.devScenario(open({ casual: true, timeControl: 'blitz' }), 'tax-dark')).toEqual({ ok: false, reason });
    expect(rooms.devScenario(open({ casual: true, draft: true }), 'tax-dark')).toEqual({ ok: false, reason });
  });

  it('drops the old game: no replay log, no think times, the result counted nowhere', () => {
    const { rooms, id } = seatedRoom();
    rooms.devTools = true;
    expect(rooms.move(id, 'white', { from: 'e2', to: 'e4' }).ok).toBe(true);
    expect(rooms.devScenario(id, 'tax-dark').ok).toBe(true);
    const room = (rooms as unknown as { rooms: Map<string, Record<string, unknown>> }).rooms.get(id)!;
    expect(room.log).toBeUndefined();
    expect(room.thinkMs).toBeUndefined();
    expect([room.statsRecorded, room.achievementsRecorded, room.resultRecorded]).toEqual([true, true, true]);
  });

  it('the route exists only on a server with dev tools', async () => {
    const live = createGameServer({});
    expect((await live.app.inject({ method: 'GET', url: '/api/dev/room-scenario?code=ABCDE&scenario=tax-dark' })).statusCode).toBe(404);
    await live.app.close();
    const dev = createGameServer({ devTools: true });
    const created = dev.rooms.create(ANN, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    dev.rooms.join(created.roomId, undefined, BOB);
    const on = await dev.app.inject({ method: 'GET', url: `/api/dev/room-scenario?code=${created.roomId}&scenario=tax-dark` });
    expect(on.json()).toEqual({ ok: true, scenario: 'tax-dark' });
    await dev.app.close();
  });
});
