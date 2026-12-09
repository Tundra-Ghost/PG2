import { describe, expect, it } from 'vitest';
import { emptyMastery, type MasteryGainView } from '@pigeon-chess/game-core';
import { createMasteryGains } from './masteryGains';
import { masteryGainView } from './progression';
import { RoomManager } from './rooms';
import { TeamRoomManager } from './teamRooms';

const gainFor = (id: string): MasteryGainView => ({ gained: { [`card-${id}`]: 5 }, xp: { [`card-${id}`]: 40 } });

describe('Mastery on the online result card (#990)', () => {
  it('keeps a gain until its room reads it once, and forgets the oldest past the cap', () => {
    const gains = createMasteryGains(2);
    gains.put('ann', 'g1', gainFor('ann'));
    expect(gains.take('ann', 'g2')).toBeNull();
    expect(gains.take('ann', 'g1')).toEqual(gainFor('ann'));
    expect(gains.take('ann', 'g1')).toBeNull();
    gains.put('a', 'g', gainFor('a'));
    gains.put('b', 'g', gainFor('b'));
    gains.put('c', 'g', gainFor('c'));
    expect(gains.take('a', 'g')).toBeNull();
    expect(gains.take('c', 'g')).toEqual(gainFor('c'));
  });

  it('the view holds only the cards that gained XP, with their totals', () => {
    const save = { ...emptyMastery(), cards: { yeet: { xp: 30, day: '2026-12-09', dayXp: 6 }, other: { xp: 999, day: '2026-12-01', dayXp: 0 } } };
    expect(masteryGainView({ yeet: 6, none: 0 }, save)).toEqual({ gained: { yeet: 6 }, xp: { yeet: 30 } });
    expect(masteryGainView({}, save)).toBeNull();
  });

  it('1v1: each seat gets its own gain, never the other seat\'s, and the shared view gets none', () => {
    const rooms = new RoomManager();
    rooms.achievements = { recordGame: () => undefined };
    rooms.masteryGain = id => gainFor(id);
    const created = rooms.create({ id: 'ann', username: 'ann' });
    if (!created.ok) throw new Error(created.reason);
    rooms.join(created.roomId, undefined, { id: 'bob', username: 'bob' });
    expect(rooms.snapshot(created.roomId, 'white')!.masteryGain).toBeUndefined();
    rooms.resign(created.roomId, 'black');
    expect(rooms.snapshot(created.roomId, 'white')!.masteryGain).toEqual(gainFor('ann'));
    expect(rooms.snapshot(created.roomId, 'black')!.masteryGain).toEqual(gainFor('bob'));
    expect(rooms.snapshot(created.roomId)!.masteryGain).toBeUndefined();
    expect(JSON.stringify(rooms.snapshot(created.roomId, 'white'))).not.toContain('card-bob');
  });

  it('2v1: each friend gets their own gain; a guest gets none', () => {
    const manager = new TeamRoomManager();
    manager.achievements = { recordGame: () => undefined };
    manager.masteryGain = id => gainFor(id);
    const a = manager.create({ id: 'u1', username: 'one' });
    if (!a.ok) throw new Error('create');
    manager.join(a.roomId);
    manager.resign(a.roomId, 'A');
    manager.resign(a.roomId, 'B');
    expect(manager.snapshot(a.roomId, 'A')!.masteryGain).toEqual(gainFor('u1'));
    expect(manager.snapshot(a.roomId, 'B')!.masteryGain).toBeUndefined();
    expect(manager.snapshot(a.roomId)!.masteryGain).toBeUndefined();
  });

  it('2v1: two signed-in friends each see only their own cards', () => {
    const manager = new TeamRoomManager();
    manager.achievements = { recordGame: () => undefined };
    manager.masteryGain = id => gainFor(id);
    const a = manager.create({ id: 'u1', username: 'one' });
    if (!a.ok) throw new Error('create');
    manager.join(a.roomId, undefined, { id: 'u2', username: 'two' });
    manager.resign(a.roomId, 'A');
    manager.resign(a.roomId, 'B');
    expect(manager.snapshot(a.roomId, 'A')!.masteryGain).toEqual(gainFor('u1'));
    expect(manager.snapshot(a.roomId, 'B')!.masteryGain).toEqual(gainFor('u2'));
    expect(JSON.stringify(manager.snapshot(a.roomId, 'B'))).not.toContain('card-u1');
  });
});
