import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';

describe('turn hook (turn alerts)', () => {
  it('fires for White when the draft ends and the board is up, then on each move', () => {
    const rooms = new RoomManager();
    const turns: [string, number][] = [];
    rooms.onTurn = (_room, color, ply) => turns.push([color, ply]);
    const created = rooms.create({ id: 'a', username: 'ann' }, { draft: true, casual: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'b', username: 'bob' });
    // Both sides let the server pick, so the draft ends.
    expect(rooms.draftRandom(created.roomId, 'white')).toEqual({ ok: true });
    rooms.draftRandom(created.roomId, 'black');
    expect(rooms.turnSeat(created.roomId)).toMatchObject({ color: 'white', ply: 0 });
    expect(turns[0]).toEqual(['white', 0]);
  });

  it('does not fire while nothing changed whose turn it is', () => {
    const rooms = new RoomManager();
    const turns: string[] = [];
    rooms.onTurn = (_room, color) => turns.push(color);
    const created = rooms.create({ id: 'a', username: 'ann' });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'b', username: 'bob' });
    expect(rooms.move(created.roomId, 'white', { from: 'e2', to: 'e4' } as never)).toEqual({ ok: true });
    rooms.chat(created.roomId, 'black', 'hi');
    expect(turns).toEqual(['black']);
    expect(rooms.turnSeat(created.roomId)).toMatchObject({ color: 'black', ply: 1, playerId: 'b' });
  });
});
