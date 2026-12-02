import { describe, expect, it } from 'vitest';
import { TOWER_1_NPCS } from '@pigeon-chess/game-core';
import { avatarFor, avatarForSpeaker } from './characters';

describe('character avatars', () => {
  it('every Tower 1 NPC has an avatar', () => {
    for (const npc of TOWER_1_NPCS) expect(avatarFor(npc.id), npc.id).toBeTruthy();
  });

  it('story speakers map to avatars, narration does not', () => {
    for (const name of ['Viktor', 'Wren', 'Margaret', 'Coach Plover', 'Toby', 'Priya and Pim', 'Seller']) {
      expect(avatarForSpeaker(name), name).toBeTruthy();
    }
    expect(avatarForSpeaker(null)).toBeNull();
    expect(avatarForSpeaker('Nobody')).toBeNull();
  });
});
