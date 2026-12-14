import { describe, expect, it } from 'vitest';
import { fromWire } from '@pigeon-chess/game-core';
import { RoomManager } from './rooms';

function undoRoom() {
  const rooms = new RoomManager();
  const created = rooms.create(undefined, { draft: true });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId);
  const id = created.roomId;
  expect(rooms.draftPick(id, 'white', 'MOD-C015')).toEqual({ ok: true });
  expect(rooms.draftFinish(id, 'black')).toEqual({ ok: true });
  expect(rooms.draftFinish(id, 'white')).toEqual({ ok: true });
  return { rooms, id };
}

describe('Ctrl+Z online (MOD-C015)', () => {
  it('refuses before a round, on the wrong turn, and twice; undoes once', () => {
    const { rooms, id } = undoRoom();
    expect(rooms.undo(id, 'white')).toMatchObject({ ok: false });
    expect(rooms.move(id, 'white', { from: 'e2', to: 'e4' })).toEqual({ ok: true });
    expect(rooms.undo(id, 'black')).toMatchObject({ ok: false });
    expect(rooms.move(id, 'black', { from: 'e7', to: 'e5' })).toEqual({ ok: true });
    expect(rooms.undo(id, 'white')).toEqual({ ok: true });
    const state = fromWire(rooms.snapshot(id)!.state);
    expect(state.moveHistory).toHaveLength(0);
    expect(state.pieces.get('e2')).toMatchObject({ type: 'pawn' });
    expect(rooms.undo(id, 'white')).toMatchObject({ ok: false });
    // The players never receive the saved game.
    expect(JSON.stringify(rooms.snapshot(id, 'black')!.state.modifierState)).not.toContain('pieces');
  });

  it('drops a declined draw from the undone moves (#1206)', () => {
    const { rooms, id } = undoRoom();
    expect(rooms.move(id, 'white', { from: 'e2', to: 'e4' })).toEqual({ ok: true });
    expect(rooms.move(id, 'black', { from: 'e7', to: 'e5' })).toEqual({ ok: true });
    expect(rooms.drawOffer(id, 'white', {})).toEqual({ ok: true });
    expect(rooms.drawOffer(id, 'black', { accept: false })).toEqual({ ok: true });
    expect(rooms.snapshot(id)!.drawDeclines).toMatchObject([{ by: 'black', ply: 2 }]);
    expect(rooms.undo(id, 'white')).toEqual({ ok: true });
    expect(rooms.snapshot(id)!.drawDeclines).toEqual([]);
  });

  it('keeps a decline from the position it goes back to, marked old (#1206)', () => {
    const { rooms, id } = undoRoom();
    expect(rooms.drawOffer(id, 'white', {})).toEqual({ ok: true });
    expect(rooms.drawOffer(id, 'black', { accept: false })).toEqual({ ok: true });
    expect(rooms.snapshot(id)!.drawDeclines![0]!.old).toBeUndefined();
    expect(rooms.move(id, 'white', { from: 'e2', to: 'e4' })).toEqual({ ok: true });
    expect(rooms.move(id, 'black', { from: 'e7', to: 'e5' })).toEqual({ ok: true });
    expect(rooms.undo(id, 'white')).toEqual({ ok: true });
    // Back on the decline's own ply: it stays in the log, but as history.
    expect(fromWire(rooms.snapshot(id)!.state).moveHistory).toHaveLength(0);
    expect(rooms.snapshot(id)!.drawDeclines).toMatchObject([{ by: 'black', ply: 0, old: true }]);
    // A new decline after the undo is news again.
    expect(rooms.drawOffer(id, 'black', {})).toEqual({ ok: true });
    expect(rooms.drawOffer(id, 'white', { accept: false })).toEqual({ ok: true });
    const declines = rooms.snapshot(id)!.drawDeclines!;
    expect(declines).toHaveLength(2);
    expect(declines[1]).toMatchObject({ by: 'white', ply: 0 });
    expect(declines[1]!.old).toBeUndefined();
  });
});

describe('declined draw offers (#1206)', () => {
  it('keeps the last 20, each with its own id, even at one ply', () => {
    const rooms = new RoomManager();
    const created = rooms.create(undefined, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId);
    const id = created.roomId;
    for (let i = 0; i < 25; i++) {
      expect(rooms.drawOffer(id, 'white', {})).toEqual({ ok: true });
      expect(rooms.drawOffer(id, 'black', { accept: false })).toEqual({ ok: true });
    }
    const declines = rooms.snapshot(id)!.drawDeclines!;
    expect(declines).toHaveLength(20);
    expect(new Set(declines.map(decline => decline.id)).size).toBe(20);
  });
});
