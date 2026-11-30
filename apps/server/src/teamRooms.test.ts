import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import {
  fromWire,
  redactForViewer,
  seatToMove,
  toWire,
  type ActionAck,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type TeamRoomAck,
  type TeamRoomSnapshot,
} from '@pigeon-chess/game-core';
import { TeamRoomManager } from './teamRooms';
import { createGameServer, type GameServer } from './server';

function seated() {
  const manager = new TeamRoomManager();
  manager.botTimeMs = 50;
  const a = manager.create();
  if (!a.ok) throw new Error('create');
  const b = manager.join(a.roomId);
  if (!b.ok) throw new Error('join');
  return { manager, roomId: a.roomId };
}

describe('2v1 rooms', () => {
  it('starts only once both friends are seated', () => {
    const manager = new TeamRoomManager();
    const a = manager.create();
    if (!a.ok) throw new Error('create');
    expect(manager.get(a.roomId)!.state).toBeNull();
    expect(manager.move(a.roomId, 'A', { from: 'a2', to: 'a3' })).toEqual({ ok: false, reason: 'Waiting for your friend.' });
    const b = manager.join(a.roomId);
    expect(b).toMatchObject({ ok: true, seat: 'B' });
    expect(manager.get(a.roomId)!.state?.status).toBe('active');
    expect(manager.join(a.roomId)).toEqual({ ok: false, reason: 'Both friend seats are taken.' });
  });

  it('a seat reclaims itself by token', () => {
    const manager = new TeamRoomManager();
    const a = manager.create();
    if (!a.ok) throw new Error('create');
    expect(manager.join(a.roomId, a.token)).toMatchObject({ ok: true, seat: 'A' });
  });

  it('rejects a move from the wrong seat or out of turn', () => {
    const { manager, roomId } = seated();
    expect(manager.move(roomId, 'B', { from: 'g2', to: 'g3' })).toEqual({ ok: false, reason: 'Not your turn.' });
    expect(manager.move(roomId, 'A', { from: 'g2', to: 'g3' }).ok).toBe(false);
    expect(manager.move(roomId, 'A', { from: 'a2', to: 'a3' })).toEqual({ ok: true });
    expect(manager.move(roomId, 'A', { from: 'b2', to: 'b3' })).toEqual({ ok: false, reason: 'Not your turn.' });
  });

  it('the bot moves after each friend\'s move without client help', () => {
    const { manager, roomId } = seated();
    manager.move(roomId, 'A', { from: 'a2', to: 'a3' });
    let state = manager.get(roomId)!.state!;
    expect(state.moveHistory).toHaveLength(2);
    expect(seatToMove(state)).toBe('B');
    manager.move(roomId, 'B', { from: 'l2', to: 'l3' });
    state = manager.get(roomId)!.state!;
    expect(state.moveHistory).toHaveLength(4);
    expect(seatToMove(state)).toBe('A');
  });

  it('is always casual: the manager has no rating hook', () => {
    const { manager } = seated();
    expect('ratings' in manager).toBe(false);
  });

  it('both friends get the same view, redacted for their team', () => {
    const { manager, roomId } = seated();
    const snapshot = manager.snapshot(roomId)!;
    const state = manager.get(roomId)!.state!;
    expect(snapshot.state).toEqual(toWire(redactForViewer(state, 'white')));
    expect(fromWire(snapshot.state!).seats?.order).toEqual(['A', 'bot', 'B', 'bot']);
  });

  it('a friend who resigns goes out; the last friend resigning ends the game', () => {
    const { manager, roomId } = seated();
    expect(manager.resign(roomId, 'B')).toEqual({ ok: true });
    let state = manager.get(roomId)!.state!;
    expect(state.status).toBe('active');
    expect(state.seats?.out).toEqual(['B']);
    expect(manager.resign(roomId, 'B').ok).toBe(false);
    expect(manager.resign(roomId, 'A')).toEqual({ ok: true });
    state = manager.get(roomId)!.state!;
    expect(state.status).toBe('resigned');
  });

  it('shares one chat between the friends', () => {
    const { manager, roomId } = seated();
    const sent = manager.chat(roomId, 'B', 'hi');
    expect(sent).toMatchObject({ ok: true, message: { seat: 'B', author: 'Friend B', text: 'hi' } });
    expect(manager.chatHistory(roomId)).toHaveLength(1);
  });
});

describe('2v1 rooms over sockets', () => {
  type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
  let server: GameServer;
  let url: string;
  const clients: Client[] = [];

  beforeEach(async () => {
    server = createGameServer();
    server.teamRooms.botTimeMs = 50;
    await server.app.listen({ port: 0, host: '127.0.0.1' });
    const address = server.app.server.address();
    if (!address || typeof address === 'string') throw new Error('no port');
    url = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    for (const c of clients.splice(0)) c.disconnect();
    server.io.close();
    await server.app.close();
  });

  const client = () => {
    const socket: Client = connect(url, { transports: ['websocket'], forceNew: true });
    clients.push(socket);
    return socket;
  };
  const stateWhere = (c: Client, check: (s: TeamRoomSnapshot) => boolean) =>
    new Promise<TeamRoomSnapshot>(resolve => {
      const on = (s: TeamRoomSnapshot) => {
        if (!check(s)) return;
        c.off('team:state', on);
        resolve(s);
      };
      c.on('team:state', on);
    });

  it('two friends join by code, move, and both see the bot reply', async () => {
    const a = client();
    const b = client();
    const created = await new Promise<TeamRoomAck>(resolve => a.emit('team:create', {}, resolve));
    if (!created.ok) throw new Error('create');
    const joined = await new Promise<TeamRoomAck>(resolve => b.emit('team:join', { roomId: created.roomId }, resolve));
    expect(joined).toMatchObject({ ok: true, seat: 'B' });
    const bSees = stateWhere(b, s => (s.state ? fromWire(s.state).moveHistory.length : 0) >= 2);
    const moved = await new Promise<ActionAck>(resolve => a.emit('team:move', { from: 'a2', to: 'a3' }, resolve));
    expect(moved).toEqual({ ok: true });
    const snapshot = await bSees;
    expect(seatToMove(fromWire(snapshot.state!))).toBe('B');
    const wrong = await new Promise<ActionAck>(resolve => a.emit('team:move', { from: 'b2', to: 'b3' }, resolve));
    expect(wrong).toEqual({ ok: false, reason: 'Not your turn.' });
  });
});
