import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import {
  fromWire,
  getWinner,
  seatToMove,
  type ActionAck,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type TeamRoomAck,
  type TeamRoomSnapshot,
} from '@pigeon-chess/game-core';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TeamRoomManager } from './teamRooms';
import { FileTeamStore } from './store';
import { createGameServer, type GameServer } from './server';
import { DatabaseSync } from 'node:sqlite';
import { createPlayerStats } from './playerStats';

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

  it('rejects a move from the wrong seat or out of turn', async () => {
    const { manager, roomId } = seated();
    expect(manager.move(roomId, 'B', { from: 'g2', to: 'g3' })).toEqual({ ok: false, reason: 'Not your turn.' });
    expect(manager.move(roomId, 'A', { from: 'g2', to: 'g3' }).ok).toBe(false);
    expect(manager.move(roomId, 'A', { from: 'a2', to: 'a3' })).toEqual({ ok: true });
    expect(manager.move(roomId, 'A', { from: 'b2', to: 'b3' })).toEqual({ ok: false, reason: 'Not your turn.' });
    await manager.botIdle(roomId);
    expect(manager.move(roomId, 'A', { from: 'b2', to: 'b3' })).toEqual({ ok: false, reason: 'Not your turn.' });
  });

  it('a friend may use the streak payoff once earned, and it wins for the team', () => {
    const { manager, roomId } = seated();
    const state = (manager as unknown as { rooms: Map<string, { state: import('@pigeon-chess/game-core').GameState }> }).rooms.get(roomId)!.state;
    const king = [...state.pieces.values()].find(p => p.seat === 'A' && p.type === 'king')!;
    expect(manager.move(roomId, 'A', { from: king.square, to: king.square, nuke: true })).toMatchObject({ ok: false });
    state.streak!.ready = ['A'];
    expect(manager.move(roomId, 'A', { from: king.square, to: king.square, nuke: true })).toEqual({ ok: true });
    const end = fromWire(manager.snapshot(roomId)!.state!);
    expect(end.status).toBe('resigned');
    expect(end.resignedBy).toBe('black');
    expect(end.streak?.calledBy).toBe('A');
  });

  it('the bot moves after each friend\'s move without client help', async () => {
    const { manager, roomId } = seated();
    const changed: string[] = [];
    manager.onChange = id => changed.push(id);
    manager.move(roomId, 'A', { from: 'a2', to: 'a3' });
    // The friend's move is applied at once; the bot replies on the next tick.
    expect(manager.get(roomId)!.state!.moveHistory).toHaveLength(1);
    await manager.botIdle(roomId);
    expect(changed).toEqual([roomId]);
    let state = manager.get(roomId)!.state!;
    expect(state.moveHistory).toHaveLength(2);
    expect(seatToMove(state)).toBe('B');
    manager.move(roomId, 'B', { from: 'l2', to: 'l3' });
    await manager.botIdle(roomId);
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
    const view = fromWire(snapshot.state!);
    // Bot piece ids are aliased, as in 1v1 rooms; the friends' own ids are not.
    expect(view.pieces.get('a8')?.id).not.toBe(state.pieces.get('a8')?.id);
    expect(view.pieces.get('a1')?.id).toBe(state.pieces.get('a1')?.id);
    expect(manager.snapshot(roomId)).toEqual(snapshot);
    expect(fromWire(snapshot.state!).seats?.order).toEqual(['A', 'bot', 'B', 'bot']);
  });

  it('a friend who resigns goes out; the last friend resigning ends the game', async () => {
    const { manager, roomId } = seated();
    expect(manager.resign(roomId, 'B')).toEqual({ ok: true });
    await manager.botIdle(roomId);
    let state = manager.get(roomId)!.state!;
    expect(state.status).toBe('active');
    expect(state.seats?.out).toEqual(['B']);
    expect(manager.resign(roomId, 'B').ok).toBe(false);
    expect(manager.resign(roomId, 'A')).toEqual({ ok: true });
    state = manager.get(roomId)!.state!;
    expect(state.status).toBe('resigned');
  });

  it('dev end: refused unless dev tools are on, which they never are by default', () => {
    const { manager, roomId } = seated();
    expect(manager.devTools).toBe(false);
    expect(manager.devEnd(roomId, 'win')).toEqual({ ok: false, reason: 'Not available.' });
    expect(manager.get(roomId)!.state!.status).toBe('active');
    // A server built without the option (as production is) has them off too.
    const server = createGameServer({});
    expect(server.teamRooms.devTools).toBe(false);
    void server.app.close();
  });

  it('dev end: a friends win or a bot win, never counted for stats', () => {
    // A real end counts for both signed-in friends (the control); a dev end never does.
    const signedIn = () => {
      const manager = new TeamRoomManager();
      manager.botTimeMs = 50;
      const a = manager.create({ id: 'u1', username: 'ann' });
      if (!a.ok) throw new Error('create');
      manager.join(a.roomId, undefined, { id: 'u2', username: 'bob' });
      const recorded: string[] = [];
      manager.playerStats = { record: id => recorded.push(id) };
      return { manager, roomId: a.roomId, recorded };
    };
    const control = signedIn();
    control.manager.resign(control.roomId, 'A');
    control.manager.resign(control.roomId, 'B');
    expect(control.recorded.sort()).toEqual(['u1', 'u2']);
    for (const [outcome, winner] of [['win', 'white'], ['lose', 'black']] as const) {
      const { manager, roomId, recorded } = signedIn();
      manager.devTools = true;
      expect(manager.devEnd(roomId, 'draw')).toEqual({ ok: false, reason: 'Say win or lose.' });
      expect(manager.devEnd(roomId, outcome)).toEqual({ ok: true });
      expect(getWinner(manager.get(roomId)!.state!)).toBe(winner);
      expect(manager.get(roomId)!.state!.status).toBe(outcome === 'win' ? 'checkmate' : 'resigned');
      expect(manager.devEnd(roomId, outcome).ok).toBe(false);
      expect(recorded).toEqual([]);
    }
  });

  it('shares one chat between the friends', () => {
    const { manager, roomId } = seated();
    const sent = manager.chat(roomId, 'B', 'hi');
    expect(sent).toMatchObject({ ok: true, message: { seat: 'B', author: 'Friend B', text: 'hi' } });
    expect(manager.chatHistory(roomId)).toHaveLength(1);
    expect(manager.chat(roomId, 'A', { text: 'x' })).toEqual({ ok: false, reason: 'Say something first.' });
    for (let i = 0; i < 4; i++) manager.chat(roomId, 'B', `m${i}`);
    expect(manager.chat(roomId, 'B', 'one more')).toEqual({ ok: false, reason: 'Slow down a little.' });
  });

  it('an abandoned friend counts as resigned when the room expires', () => {
    let time = 0;
    const manager = new TeamRoomManager(undefined, () => time);
    const a = manager.create();
    if (!a.ok) throw new Error('create');
    manager.join(a.roomId);
    const room = manager.get(a.roomId)!;
    time = 15 * 24 * 60 * 60 * 1000;
    manager.expireOld();
    expect(room.state?.seats?.out).toEqual(['A']);
    expect(manager.get(a.roomId)).toBeUndefined();
  });

  it('counts a finished game once for each signed-in friend', () => {
    const manager = new TeamRoomManager();
    const recorded: { id: string; twoVsOne?: boolean; result: string }[] = [];
    manager.achievements = { recordGame: (id, facts) => recorded.push({ id, twoVsOne: facts.twoVsOne, result: facts.result }) };
    const a = manager.create({ id: 'u1', username: 'one' });
    if (!a.ok) throw new Error('create');
    manager.join(a.roomId, undefined, { id: 'u2', username: 'two' });
    manager.resign(a.roomId, 'A');
    manager.resign(a.roomId, 'B');
    manager.resign(a.roomId, 'B');
    expect(recorded).toEqual([
      { id: 'u1', twoVsOne: true, result: 'loss' },
      { id: 'u2', twoVsOne: true, result: 'loss' },
    ]);
  });

  it('adds one 2v1 stats line per signed-in friend, kept out of records and the trusted count', async () => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE user (id TEXT PRIMARY KEY, username TEXT, createdAt INTEGER)');
    db.exec("INSERT INTO user VALUES ('u1', 'one', 0)");
    const stats = createPlayerStats(db);
    const manager = new TeamRoomManager();
    manager.botTimeMs = 50;
    const recordedFor: string[] = [];
    manager.playerStats = { record: (id, line) => (recordedFor.push(id), stats.record(id, line)) };
    const a = manager.create({ id: 'u1', username: 'one' });
    if (!a.ok) throw new Error('create');
    // Friend B is a guest: no account, no stats.
    manager.join(a.roomId);
    expect(manager.resign(a.roomId, 'B')).toEqual({ ok: true });
    await manager.botIdle(a.roomId);
    expect(manager.resign(a.roomId, 'A')).toEqual({ ok: true });
    // A repeated resign after the end changes nothing.
    manager.resign(a.roomId, 'A');

    const lines = stats.lines('u1');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ kind: 'team', result: 'loss', opponent: { id: null, bot: 'team' } });
    expect(lines[0].gameKey).toMatch(/^team:/);
    const totals = stats.totals('u1');
    expect(totals.all).toEqual({ games: 1, wins: 0, losses: 1, draws: 0 });
    expect(totals.byKind.team).toEqual({ games: 1, wins: 0, losses: 1, draws: 0 });
    expect(totals.team).toEqual({ games: 1, wins: 0, revives: 0 });
    // 2v1 is against a bot: never a record, a streak or a trusted game (docs/stats/catalog.md).
    expect(totals.trusted.games).toBe(0);
    // A loss would set the longest game if 2v1 ever counted toward records.
    expect(totals.records.longestGame ?? null).toBeNull();
    expect(totals.records.longestWinStreak ?? null).toBeNull();
    // Only the signed-in friend, once.
    expect(recordedFor).toEqual(['u1']);
  });

  it('rooms survive a server restart, and a cut-off bot turn is played', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'team-store-'));
    try {
      const first = new TeamRoomManager(new FileTeamStore(dir));
      first.botTimeMs = 50;
      // The first server dies before its bot replies (dispose below): it never writes again.
      const a = first.create({ id: 'u1', username: 'one' });
      if (!a.ok) throw new Error('create');
      const b = first.join(a.roomId);
      if (!b.ok) throw new Error('join');
      first.chat(a.roomId, 'A', 'hello');
      // A moves; the server "dies" before the bot replies.
      first.move(a.roomId, 'A', { from: 'a2', to: 'a3' });
      const restarted = new TeamRoomManager(new FileTeamStore(dir));
      restarted.botTimeMs = 50;
      const room = restarted.get(a.roomId)!;
      expect(room.seats.A?.player?.username).toBe('one');
      expect(room.seats.A?.connected).toBe(false);
      expect(restarted.chatHistory(a.roomId)).toHaveLength(1);
      expect(restarted.join(a.roomId, b.token)).toMatchObject({ ok: true, seat: 'B' });
      first.dispose();
      await restarted.botIdle(a.roomId);
      expect(seatToMove(restarted.get(a.roomId)!.state!)).toBe('B');
      expect(restarted.get(a.roomId)!.state!.moveHistory).toHaveLength(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('a seat stays connected while any of its sockets is open', () => {
    const { manager, roomId } = seated();
    manager.setConnected(roomId, 'A', true);
    manager.setConnected(roomId, 'A', true);
    manager.setConnected(roomId, 'A', false);
    expect(manager.snapshot(roomId)!.seats.A).toBe('connected');
    manager.setConnected(roomId, 'A', false);
    expect(manager.snapshot(roomId)!.seats.A).toBe('disconnected');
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
