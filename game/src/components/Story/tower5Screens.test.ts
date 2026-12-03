import { describe, expect, it } from 'vitest';
import { openTowers } from './StoryScreen';
import { avatarFor, avatarForSpeaker } from '../../characters';
import { TOWER_5_NPCS } from '@pigeon-chess/game-core';

describe('Tower 5 screens', () => {
  it('Tower 5 opens after a Tower 4 clear', () => {
    expect(openTowers([1, 2, 3])).not.toContain(5);
    expect(openTowers([1, 2, 3, 4])).toEqual([1, 2, 3, 4, 5]);
  });

  it("every Tower 5 opponent has an avatar, and so do the Flock's speakers", () => {
    for (const npc of TOWER_5_NPCS) expect(avatarFor(npc.id), npc.id).toBeTruthy();
    for (const name of ['Beakonsfield', 'The Flock', 'Bread seller', 'Magnus', 'Verger Pidgely', 'Mrs. Dumpling']) expect(avatarForSpeaker(name), name).toBeTruthy();
  });
});
