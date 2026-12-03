import { describe, expect, it } from 'vitest';
import { openTowers } from './StoryScreen';
import { GERALD_SKINS, SPRITES, avatarFor, avatarForSpeaker } from '../../characters';
import { TOWER_5_NPCS, VOTERS } from '@pigeon-chess/game-core';

describe('Tower 5 screens', () => {
  it('Tower 5 opens after a Tower 4 clear', () => {
    expect(openTowers([1, 2, 3])).not.toContain(5);
    expect(openTowers([1, 2, 3, 4])).toEqual([1, 2, 3, 4, 5]);
  });

  it("every Tower 5 opponent has an avatar, and so do the Flock's speakers", () => {
    for (const npc of TOWER_5_NPCS) expect(avatarFor(npc.id), npc.id).toBeTruthy();
    for (const name of ['Beakonsfield', 'The Flock', 'Bread seller', 'Magnus', 'Verger Pidgely', 'Mrs. Dumpling']) expect(avatarForSpeaker(name), name).toBeTruthy();
  });

  it('every Flock voter has a portrait of its own, and the Flock is not the plain pigeon', () => {
    const plain = avatarFor('pigeon');
    for (const voter of VOTERS.filter(v => v.name !== 'Gerald')) {
      const art = avatarForSpeaker(voter.name);
      expect(art, voter.name).toBeTruthy();
      expect(art, voter.name).not.toBe(plain);
    }
    const voters = VOTERS.filter(v => v.name !== 'Gerald');
    expect(new Set(voters.map(v => avatarForSpeaker(v.name))).size).toBe(voters.length);
    expect(avatarFor('npc:flock')).not.toBe(plain);
    expect(avatarForSpeaker('Gerald')).toBe(SPRITES.gerald);
  });

  it("Gerald's companion skins are drawn", () => {
    expect(GERALD_SKINS.corporate).toBeTruthy();
    expect(GERALD_SKINS.goth).toBeTruthy();
    expect(GERALD_SKINS.corporate).not.toBe(GERALD_SKINS.goth);
  });
});
