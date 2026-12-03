import { describe, expect, it } from 'vitest';
import { TOWER_1_NPCS, TOWER_2_NPCS } from '@pigeon-chess/game-core';
import { avatarFor, avatarForSpeaker } from './characters';

describe('character avatars', () => {
  it('every Tower 1 NPC has an avatar', () => {
    for (const npc of TOWER_1_NPCS) expect(avatarFor(npc.id), npc.id).toBeTruthy();
  });

  it('every Tower 2 NPC and the Archivist has an avatar', () => {
    for (const npc of TOWER_2_NPCS) expect(avatarFor(npc.id), npc.id).toBeTruthy();
    for (const name of ['Archivist', 'Ignatius Ledger', 'Folio', 'Penny', 'Mr. Tick', 'Mr. Tock', 'Mr. Tick and Mr. Tock', 'Agatha', 'Barnaby', 'Hindsight', 'The Carrier', 'Horologe', 'Bertrand']) {
      expect(avatarForSpeaker(name), name).toBeTruthy();
    }
  });

  it('story speakers map to avatars, narration does not', () => {
    for (const name of ['Viktor', 'Wren', 'Margaret', 'Coach Plover', 'Toby', 'Priya and Pim', 'Seller']) {
      expect(avatarForSpeaker(name), name).toBeTruthy();
    }
    expect(avatarForSpeaker(null)).toBeNull();
    expect(avatarForSpeaker('Nobody')).toBeNull();
  });
});
