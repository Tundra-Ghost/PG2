import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RoomManager } from './rooms';
import { TeamRoomManager } from './teamRooms';
import { FileStore, FileTeamStore, MemoryReplays } from './store';

const PIGEON = { pieces: 'pigeon', board: 'park', move: 'feathers' } as const;

function room(rooms = new RoomManager()) {
  rooms.replays ??= new MemoryReplays();
  const created = rooms.create(undefined, { casual: true });
  if (!created.ok) throw new Error(created.reason);
  rooms.join(created.roomId);
  return { rooms, id: created.roomId };
}

describe('skin packs in online rooms (#245)', () => {
  it('shows each seat its opponent\'s packs, checked and only when they change', () => {
    const { rooms, id } = room();
    expect(rooms.snapshot(id, 'white')!.skins).toEqual({ white: null, black: null });
    expect(rooms.setSkins(id, 'black', { ...PIGEON, move: 'confetti' })).toBe(true);
    expect(rooms.snapshot(id, 'white')!.skins).toEqual({ white: null, black: { ...PIGEON, move: 'glide' } });
    expect(rooms.setSkins(id, 'black', { ...PIGEON, move: 'glide' })).toBe(false);
    expect(rooms.setSkins('nope', 'white', PIGEON)).toBe(false);
  });

  it('limits how often a seat can change its packs', () => {
    const { rooms, id } = room();
    const changes = Array.from({ length: 8 }, (_, i) => rooms.setSkins(id, 'white', { ...PIGEON, move: i % 2 ? 'glide' : 'ripple' }));
    expect(changes.filter(Boolean)).toHaveLength(5);
  });

  it('keeps the packs the players had in the replay', () => {
    const { rooms, id } = room();
    rooms.setSkins(id, 'white', PIGEON);
    rooms.move(id, 'white', { from: 'f2', to: 'f3' });
    rooms.move(id, 'black', { from: 'e7', to: 'e5' });
    rooms.move(id, 'white', { from: 'g2', to: 'g4' });
    rooms.move(id, 'black', { from: 'd8', to: 'h4' });
    const record = rooms.replay(rooms.snapshot(id)!.replayId)!;
    expect(record.skins).toEqual({ white: PIGEON });
  });

  it('keeps packs across a server restart', () => {
    const dir = mkdtempSync(join(tmpdir(), 'skins-'));
    try {
      const { rooms, id } = room(new RoomManager(new FileStore(dir)));
      rooms.setSkins(id, 'white', PIGEON);
      const again = new RoomManager(new FileStore(dir));
      expect(again.snapshot(id)!.skins!.white).toEqual(PIGEON);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('skin packs in 2v1 rooms (#245)', () => {
  const seatedTeam = (manager = new TeamRoomManager()) => {
    const a = manager.create();
    if (!a.ok) throw new Error('create');
    manager.join(a.roomId);
    return { manager, id: a.roomId };
  };

  it('sends each friend\'s packs, checked and only when they change', () => {
    const { manager, id } = seatedTeam();
    expect(manager.snapshot(id)!.skins).toEqual({ A: null, B: null });
    expect(manager.setSkins(id, 'B', { ...PIGEON, move: 'confetti' })).toBe(true);
    expect(manager.snapshot(id)!.skins).toEqual({ A: null, B: { ...PIGEON, move: 'glide' } });
    expect(manager.setSkins(id, 'B', { ...PIGEON, move: 'glide' })).toBe(false);
    expect(manager.setSkins('nope', 'A', PIGEON)).toBe(false);
  });

  it('limits how often a friend can change their packs', () => {
    const { manager, id } = seatedTeam();
    const changes = Array.from({ length: 8 }, (_, i) => manager.setSkins(id, 'A', { ...PIGEON, move: i % 2 ? 'glide' : 'ripple' }));
    expect(changes.filter(Boolean)).toHaveLength(5);
  });

  it('keeps packs across a server restart', () => {
    const dir = mkdtempSync(join(tmpdir(), 'team-skins-'));
    try {
      const { manager, id } = seatedTeam(new TeamRoomManager(new FileTeamStore(dir)));
      manager.setSkins(id, 'A', PIGEON);
      manager.dispose();
      const again = new TeamRoomManager(new FileTeamStore(dir));
      expect(again.snapshot(id)!.skins!.A).toEqual(PIGEON);
      again.dispose();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("a guest's skins online", () => {
  const EARNED = {
    pieces: 'phosphor',
    board: 'gilded_gerald',
    move: 'feather_storm',
    mix: { king: 'crayon' },
    companion: 'corporate',
  } as const;

  it('shows other players starter items only, since the server cannot see a guest collection', () => {
    const { rooms, id } = room();
    rooms.setSkins(id, 'black', EARNED);
    expect(rooms.snapshot(id, 'white')!.skins!.black).toEqual({ pieces: 'classic', board: 'harbour', move: 'glide' });
    // Starter items still show.
    rooms.setSkins(id, 'black', { pieces: 'pigeon', board: 'park', move: 'feathers', mix: { king: 'ascii' } });
    expect(rooms.snapshot(id, 'white')!.skins!.black).toEqual({ pieces: 'pigeon', board: 'park', move: 'feathers', mix: { king: 'ascii' } });
  });

  it("checks an account's skins against what it owns", () => {
    const rooms = new RoomManager();
    rooms.replays = new MemoryReplays();
    rooms.ownedItems = () => ({ 'pieces:phosphor': '', 'companion:gerald_corporate': '' });
    const created = rooms.create({ id: 'u1', username: 'alice' }, { casual: true });
    if (!created.ok) throw new Error(created.reason);
    rooms.setSkins(created.roomId, 'white', EARNED);
    expect(rooms.snapshot(created.roomId, 'white')!.skins!.white).toEqual({ pieces: 'phosphor', board: 'harbour', move: 'glide', companion: 'corporate' });
  });

  it('does the same in 2v1 rooms', () => {
    const manager = new TeamRoomManager();
    const a = manager.create();
    if (!a.ok) throw new Error('create');
    manager.join(a.roomId);
    manager.setSkins(a.roomId, 'B', EARNED);
    expect(manager.snapshot(a.roomId)!.skins!.B).toEqual({ pieces: 'classic', board: 'harbour', move: 'glide' });
    manager.dispose();
  });
});

describe("a guest's skins after a restart", () => {
  it('drops earned items a guest seat had saved before the check', () => {
    const dir = mkdtempSync(join(tmpdir(), 'guest-skins-'));
    try {
      const { rooms, id } = room(new RoomManager(new FileStore(dir)));
      rooms.setSkins(id, 'white', PIGEON);
      // A file written before guests were checked.
      const file = readdirSync(dir).find(name => name.includes(id))!;
      const saved = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      saved.seats.white.skins = { pieces: 'phosphor', board: 'gilded_gerald', move: 'glide' };
      writeFileSync(join(dir, file), JSON.stringify(saved));
      const again = new RoomManager(new FileStore(dir));
      expect(again.snapshot(id)!.skins!.white).toEqual({ pieces: 'classic', board: 'harbour', move: 'glide' });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
