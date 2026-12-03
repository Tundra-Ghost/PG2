import { describe, expect, it } from 'vitest';
import { TOWER_1_NPCS, TOWER_2_NPCS, TOWER_3_NPCS, TOWER_4_NPCS } from '@pigeon-chess/game-core';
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

  it('every Tower 3 NPC and speaker has an avatar', () => {
    for (const npc of TOWER_3_NPCS) expect(avatarFor(npc.id), npc.id).toBeTruthy();
    for (const id of ['basil', 'potting-shed', 'hazel-moss']) expect(avatarFor(id), id).toBeTruthy();
    for (const name of ['Groundskeeper', 'Basil', 'Rowan', 'Chair', 'Second', 'Third', 'Petunia', 'Ferdinand', 'Barry', 'Dr. Lichen', 'Mortimer', 'Spore', 'Pigeon']) {
      expect(avatarForSpeaker(name), name).toBeTruthy();
    }
  });

  it('has the Diplomat and Envoy for Tower 4', () => {
    for (const id of ['diplomat', 'npc:diplomat', 'envoy']) expect(avatarFor(id), id).toBeTruthy();
    for (const name of ['Diplomat', 'The Diplomat', 'Envoy']) expect(avatarForSpeaker(name), name).toBeTruthy();
  });

  it('every Tower 4 NPC and speaker has an avatar; the Reflection has its own', () => {
    for (const npc of TOWER_4_NPCS) expect(avatarFor(npc.id), npc.id).toBeTruthy();
    for (const name of ['Footman', 'Lorgnette', 'Reflet', 'Both', 'Fumée', 'Jester', 'Ambassador', 'Vex', 'Nobody', 'Reflection', 'Cloakroom attendant']) {
      expect(avatarForSpeaker(name), name).toBeTruthy();
    }
    expect(avatarForSpeaker('Reflection')).not.toBe(avatarForSpeaker('Viktor'));
  });

  it('has the Tower 5 Sanctum cast and staff', () => {
    for (const id of ['brother-pip', 'sister-crumb', 'ambrose-quill', 'doug', 'ruy-lopeck', 'geraldine', 'nimbus-pluvial', 'feral-choir', 'hildegard-plume', 'sid', 'pigeon-who-was-there', 'mrs-dumpling', 'wimbleton-coo', 'verger-pidgely', 'archdeacon-of-crumbs', 'ticket-inspector']) {
      expect(avatarFor(id), id).toBeTruthy();
    }
    for (const name of ['Brother Pip', 'Sister Crumb', 'Doug', 'Sid', 'Dr. Hildegard Plume', 'The Pigeon Who Was There', 'Ticket inspector', 'Registrar', 'Archdeacon', 'Verger', 'Quill', 'Choir']) expect(avatarForSpeaker(name), name).toBeTruthy();
  });

  it('story speakers map to avatars, narration does not', () => {
    for (const name of ['Viktor', 'Wren', 'Margaret', 'Coach Plover', 'Toby', 'Priya and Pim', 'Seller']) {
      expect(avatarForSpeaker(name), name).toBeTruthy();
    }
    expect(avatarForSpeaker(null)).toBeNull();
    expect(avatarForSpeaker('A passer-by')).toBeNull();
  });
});
