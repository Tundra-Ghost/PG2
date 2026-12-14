import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import {
  fromWire,
  MODIFIER_IDS,
  type ActionAck,
  type ClientToServerEvents,
  type ChatMessage,
  type MoveRequest,
  type RoomAck,
  type RoomKind,
  type TeamRoomAck,
  type TeamRoomSnapshot,
  type RoomSnapshot,
  type ServerToClientEvents,
} from '@pigeon-chess/game-core';
import { createGameServer, type GameServer } from './server';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let server: GameServer;
let url: string;
const clients: Client[] = [];

beforeEach(async () => {
  server = createGameServer();
  await server.app.listen({ port: 0, host: '127.0.0.1' });
  const address = server.app.server.address();
  if (!address || typeof address === 'string') throw new Error('no port');
  url = `http://127.0.0.1:${address.port}`;
});

afterEach(async () => {
  for (const client of clients.splice(0)) client.disconnect();
  server.io.close();
  await server.app.close();
});

function client(): Client {
  const socket: Client = connect(url, { transports: ['websocket'], forceNew: true });
  clients.push(socket);
  return socket;
}

const create = (c: Client) => new Promise<RoomAck>(resolve => c.emit('room:create', resolve));
const join = (c: Client, roomId: string, token?: string) =>
  new Promise<RoomAck>(resolve => c.emit('room:join', { roomId, token }, resolve));
const move = (c: Client, req: MoveRequest) =>
  new Promise<ActionAck>(resolve => c.emit('game:move', req, resolve));
const resign = (c: Client) => new Promise<ActionAck>(resolve => c.emit('game:resign', resolve));
const drawOffer = (c: Client, accept?: boolean) =>
  new Promise<ActionAck>(resolve => c.emit('game:draw_offer', { accept }, resolve));
/** Waits for a broadcast that passes the check, skipping earlier ones still in flight. */
const stateWhere = (c: Client, check: (snapshot: RoomSnapshot) => boolean) =>
  new Promise<RoomSnapshot>(resolve => {
    const onState = (snapshot: RoomSnapshot) => {
      if (!check(snapshot)) return;
      c.off('game:state', onState);
      resolve(snapshot);
    };
    c.on('game:state', onState);
  });
const nextState = (c: Client) => new Promise<RoomSnapshot>(resolve => c.once('game:state', resolve));

async function startGame() {
  const white = client();
  const black = client();
  const created = await create(white);
  if (!created.ok) throw new Error(created.reason);
  const joined = await join(black, created.roomId);
  if (!joined.ok) throw new Error(joined.reason);
  return { white, black, roomId: created.roomId, blackToken: joined.token };
}

describe('game server', () => {
  it('tells a room code\'s kind, so one box joins a 1v1 or a 2v1 room', async () => {
    const a = client();
    const duel = await create(a);
    const b = client();
    const team = await new Promise<TeamRoomAck>(resolve => b.emit('team:create', {}, resolve));
    if (!duel.ok || !team.ok) throw new Error('rooms not created');
    const kind = (code: string) => new Promise<RoomKind>(resolve => client().emit('room:kind', code, resolve));
    expect(await kind(duel.roomId)).toBe('duel');
    expect(await kind(team.roomId.toLowerCase())).toBe('team');
    expect(await kind('ZZZZZ')).toBeNull();
  });

  it('2v1: both friends still get every state on their own seat channel, and only their own Mastery (#990)', async () => {
    const a = client();
    const b = client();
    const created = await new Promise<TeamRoomAck>(resolve => a.emit('team:create', {}, resolve));
    if (!created.ok) throw new Error('no room');
    const seenByA = new Promise<TeamRoomSnapshot>(resolve => a.on('team:state', s => { if (s.seats.B === 'connected') resolve(s); }));
    const joined = await new Promise<TeamRoomAck>(resolve => b.emit('team:join', { roomId: created.roomId }, resolve));
    if (!joined.ok) throw new Error('no join');
    expect((await seenByA).state).not.toBeNull();
    // Stand-in for an account's gain: the room keeps it on A's seat once the game ends.
    server.teamRooms.get(created.roomId)!.seats.A!.masteryGain = { gained: { 'MOD-C001': 4 }, xp: { 'MOD-C001': 9 } };
    const over = (c: Client) => new Promise<TeamRoomSnapshot>(resolve => c.on('team:state', s => { if (s.state && s.state.status !== 'active') resolve(s); }));
    const endA = over(a);
    const endB = over(b);
    await new Promise<ActionAck>(resolve => a.emit('team:resign', resolve));
    await new Promise<ActionAck>(resolve => b.emit('team:resign', resolve));
    expect((await endA).masteryGain).toEqual({ gained: { 'MOD-C001': 4 }, xp: { 'MOD-C001': 9 } });
    expect((await endB).masteryGain).toBeUndefined();
  });

  it('never gives a 1v1 and a 2v1 room the same code', () => {
    expect(server.rooms.codeTaken('ABCDE')).toBe(false);
    const team = server.teamRooms.create();
    if (!team.ok) throw new Error('no room');
    expect(server.rooms.codeTaken(team.roomId)).toBe(true);
    expect(server.teamRooms.codeTaken(team.roomId)).toBe(false);
  });

  it('pairs two players and broadcasts server-validated moves to both', async () => {
    const { white, black } = await startGame();

    const seenByBlack = nextState(black);
    expect(await move(white, { from: 'e2', to: 'e4' })).toEqual({ ok: true });
    const snapshot = await seenByBlack;

    const state = fromWire(snapshot.state);
    expect(state.pieces.get('e4')?.color).toBe('white');
    expect(state.turn).toBe('black');
    expect(snapshot.seats).toEqual({ white: 'connected', black: 'connected' });
  });

  it("sends a seat's skin packs to both players, and ignores them before a seat (#245)", async () => {
    const early = client();
    early.emit('room:skins', { pieces: 'pigeon', board: 'park', move: 'ripple' });
    const { white, black } = await startGame();
    const whiteSees = stateWhere(white, snapshot => snapshot.skins?.black != null);
    black.emit('room:skins', { pieces: 'pigeon', board: 'park', move: 'bogus' } as never);
    const snapshot = await whiteSees;
    expect(snapshot.skins).toEqual({ white: null, black: { pieces: 'pigeon', board: 'park', move: 'glide' } });
  });

  it('rejects moves out of turn, illegal moves, and moving the other side', async () => {
    const { white, black } = await startGame();

    expect(await move(black, { from: 'e7', to: 'e5' })).toMatchObject({ ok: false });
    expect(await move(white, { from: 'e2', to: 'e5' })).toMatchObject({ ok: false });
    // White tries to move a black pawn on its own turn: the seat sets the colour.
    expect(await move(white, { from: 'e7', to: 'e5' })).toMatchObject({ ok: false });
  });

  it('refuses moves until an opponent joins, and refuses a third player', async () => {
    const white = client();
    const created = await create(white);
    if (!created.ok) throw new Error(created.reason);
    expect(await move(white, { from: 'e2', to: 'e4' })).toMatchObject({ ok: false });

    await join(client(), created.roomId);
    expect(await join(client(), created.roomId)).toMatchObject({ ok: false, reason: 'That room is full.' });
  });

  it('lets a player reclaim their seat with the token after a reconnect', async () => {
    const { white, black, roomId, blackToken } = await startGame();
    await move(white, { from: 'e2', to: 'e4' });

    const whiteSeesDrop = nextState(white);
    black.disconnect();
    expect((await whiteSeesDrop).seats.black).toBe('disconnected');

    const again = client();
    const rejoined = await join(again, roomId, blackToken);
    expect(rejoined).toMatchObject({ ok: true, color: 'black' });
    expect(await move(again, { from: 'e7', to: 'e5' })).toEqual({ ok: true });
  });

  it('survives a client that sends no callback or a bad payload', async () => {
    const { white } = await startGame();
    white.emit('game:move', null as unknown as MoveRequest, undefined as unknown as (res: ActionAck) => void);
    expect(await move(white, { from: 'e2', to: 'e4' })).toEqual({ ok: true });
  });

  it('resigning ends the game for both players and blocks further moves', async () => {
    const { white, black } = await startGame();

    const seenByWhite = stateWhere(white, s => s.state.status !== 'active');
    expect(await resign(black)).toEqual({ ok: true });
    const state = fromWire((await seenByWhite).state);
    expect(state.status).toBe('resigned');
    expect(state.resignedBy).toBe('black');

    expect(await move(white, { from: 'e2', to: 'e4' })).toMatchObject({ ok: false });
    expect(await resign(white)).toMatchObject({ ok: false });
  });

  it('runs the draw offer flow: offer, decline, offer again, accept', async () => {
    const { white, black } = await startGame();

    let seen = stateWhere(black, s => s.drawOffer !== null);
    expect(await drawOffer(white)).toEqual({ ok: true });
    expect((await seen).drawOffer).toBe('white');

    // You cannot accept or decline your own offer.
    expect(await drawOffer(white, true)).toMatchObject({ ok: false });

    seen = stateWhere(white, s => s.drawOffer === null);
    expect(await drawOffer(black, false)).toEqual({ ok: true });
    const declined = await seen;
    expect(declined.drawOffer).toBeNull();
    // The side that offered is told who declined, and when (#1206).
    expect(declined.drawDeclines).toEqual([{ id: expect.any(String), by: 'black', ply: 0, at: expect.any(Number) }]);

    expect(await drawOffer(white)).toEqual({ ok: true });
    seen = stateWhere(white, s => s.state.status !== 'active');
    expect(await drawOffer(black, true)).toEqual({ ok: true });
    const snapshot = await seen;
    const state = fromWire(snapshot.state);
    expect(state.status).toBe('draw');
    expect(state.drawReason).toBe('agreement');
    expect(snapshot.drawOffer).toBeNull();
  });

  it('a move withdraws an open draw offer', async () => {
    const { white, black } = await startGame();

    expect(await drawOffer(white)).toEqual({ ok: true });
    const seen = stateWhere(black, s => s.state.moveHistory.length > 0);
    expect(await move(white, { from: 'e2', to: 'e4' })).toEqual({ ok: true });
    expect((await seen).drawOffer).toBeNull();
    expect(await drawOffer(black, true)).toMatchObject({ ok: false });
  });
});

describe('online modifier draft', () => {
  const createDraft = (c: Client) => new Promise<RoomAck>(resolve => c.emit('room:create', { draft: true }, resolve));
  const pick = (c: Client, modifierId: string) =>
    new Promise<ActionAck>(resolve => c.emit('draft:pick', { modifierId }, resolve));
  const finish = (c: Client) => new Promise<ActionAck>(resolve => c.emit('draft:finish', resolve));

  async function startDraft() {
    const white = client();
    const black = client();
    const created = await createDraft(white);
    if (!created.ok) throw new Error(created.reason);
    const joined = await join(black, created.roomId);
    if (!joined.ok) throw new Error(joined.reason);
    return { white, black };
  }

  it('standard rooms have no draft', async () => {
    const { white } = await startGame();
    const seen = await stateWhere(white, () => true);
    expect(seen.draft).toBeNull();
    expect(await pick(white, MODIFIER_IDS.gerald)).toEqual({ ok: false, reason: 'This game has no draft.' });
  });

  it('runs alternating picks, blocks moves until done, then starts the game with both drafts', async () => {
    const { white, black } = await startDraft();
    expect(await move(white, { from: 'e2', to: 'e4' })).toEqual({ ok: false, reason: 'Finish the modifier draft first.' });
    expect(await pick(black, MODIFIER_IDS.berserker)).toEqual({ ok: false, reason: 'Not your pick.' });

    let seen = stateWhere(black, s => s.draft?.picks.white.length === 1);
    expect(await pick(white, MODIFIER_IDS.gerald)).toEqual({ ok: true });
    expect((await seen).draft?.turn).toBe('black');

    expect(await pick(black, MODIFIER_IDS.berserker)).toEqual({ ok: true });
    expect(await finish(white)).toEqual({ ok: true });
    seen = stateWhere(white, s => s.draft?.turn === null);
    expect(await finish(black)).toEqual({ ok: true });

    const started = await seen;
    const state = fromWire(started.state);
    expect(state.activeModifiers.map(mod => [mod.id, mod.sourceColor])).toEqual(
      expect.arrayContaining([
        [MODIFIER_IDS.gerald, 'white'],
        [MODIFIER_IDS.berserker, 'black'],
      ]),
    );
    expect(await pick(white, MODIFIER_IDS.berserker)).toEqual({ ok: false, reason: 'The draft is over.' });
  });

  it('Commitment Issues: the server records a touch and refuses other pieces', async () => {
    const { white, black } = await startDraft();
    const touchPiece = (c: Client, square: string) =>
      new Promise<ActionAck>(resolve => c.emit('game:touch', { square } as { square: never }, resolve));
    expect(await pick(white, MODIFIER_IDS.commitmentIssues)).toEqual({ ok: true });
    expect(await finish(white)).toEqual({ ok: true });
    expect(await finish(black)).toEqual({ ok: true });

    expect(await touchPiece(black, 'g8')).toEqual({ ok: false, reason: 'not your turn' });
    expect((await touchPiece(white, 'z9')).ok).toBe(false);
    const touched = stateWhere(black, s => fromWire(s.state).pieces.get('g1')?.isTouched === true);
    expect(await touchPiece(white, 'g1')).toEqual({ ok: true });
    await touched;
    const refused = await move(white, { from: 'e2', to: 'e4' });
    expect(refused.ok).toBe(false);
    expect(await move(white, { from: 'g1', to: 'f3' })).toEqual({ ok: true });
  });

  it('refuses picks that break the draft rules', async () => {
    const { white, black } = await startDraft();
    expect(await pick(white, MODIFIER_IDS.floorIsLava)).toEqual({ ok: true });
    const res = await pick(black, MODIFIER_IDS.floorIsLava);
    expect(res.ok).toBe(false);
    expect(await pick(black, 'MOD-NOPE')).toEqual({ ok: false, reason: 'Unknown modifier.' });
  });
});

describe('match chat', () => {
  const say = (c: Client, text: unknown) =>
    new Promise<ActionAck>(resolve => c.emit('chat:send', { text } as { text: string }, resolve));
  const heard = (c: Client) => new Promise<ChatMessage>(resolve => c.once('chat:message', resolve));

  it('reaches both players, tagged with the seat and the move it was sent on', async () => {
    const { white, black } = await startGame();
    await move(white, { from: 'e2', to: 'e4' });

    const atWhite = heard(white);
    const atBlack = heard(black);
    expect(await say(black, '  nice   opening  ')).toEqual({ ok: true });
    const [mine, theirs] = await Promise.all([atBlack, atWhite]);
    expect(theirs).toEqual(mine);
    expect(mine).toMatchObject({ color: 'black', author: 'Black', text: 'nice opening', ply: 1 });
  });

  it('replays the history to a player who comes back', async () => {
    const { white, roomId, blackToken } = await startGame();
    await say(white, 'gl hf');

    const returning = client();
    const history = new Promise<ChatMessage[]>(resolve => returning.once('chat:history', resolve));
    expect((await join(returning, roomId, blackToken)).ok).toBe(true);
    expect((await history).map(m => m.text)).toEqual(['gl hf']);
  });

  it('turns away empty, oversized and flooding messages, and players without a seat', async () => {
    const { white } = await startGame();
    expect((await say(white, '   ')).ok).toBe(false);
    expect((await say(white, 42)).ok).toBe(false);
    expect((await say(white, 'x'.repeat(201))).ok).toBe(false);
    for (let i = 0; i < 5; i++) expect((await say(white, `msg ${i}`)).ok).toBe(true);
    expect(await say(white, 'one too many')).toEqual({ ok: false, reason: 'Slow down a little.' });
    expect((await say(client(), 'hello?')).ok).toBe(false);
  });

  describe('reconnecting (#368)', () => {
    it('a move buffered while offline reaches the server before the rejoin, so it is refused', async () => {
      const { white } = await startGame();
      // What the client used to do: emit while offline, rejoin in the connect handler.
      white.disconnect();
      const refused = move(white, { from: 'e2', to: 'e4' });
      white.connect();
      expect(await refused).toEqual({ ok: false, reason: 'Join a room first.' });
    });

    it('an action sent right after room:join, without waiting for its answer, is accepted', async () => {
      const white = client();
      const created = await create(white);
      if (!created.ok) throw new Error(created.reason);
      const black = client();
      if (!(await join(black, created.roomId)).ok) throw new Error('join failed');
      white.disconnect();
      await stateWhere(black, snap => snap.seats.white === 'disconnected');
      white.connect();
      // The server handles one socket's events in order, so nothing sent after the join can race it.
      const rejoined = join(white, created.roomId, created.token);
      const moved = move(white, { from: 'e2', to: 'e4' });
      expect((await rejoined).ok).toBe(true);
      expect(await moved).toEqual({ ok: true });
    });
  });
});
