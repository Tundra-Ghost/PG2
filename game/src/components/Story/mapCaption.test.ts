import { describe, expect, it } from 'vitest';
import { TOWER_1_NPCS, TOWER_2_NPCS, TOWER_3_NPCS, TOWER_4_NPCS, TOWER_5_NPCS } from '@pigeon-chess/game-core';
import { captionName, fitWords, maskCaption, npcCardNames, overgrownCaption } from './mapCaption';

describe('Tower map captions', () => {
  it('drop a title after a comma, and prefer a short name', () => {
    expect(captionName({ name: 'Ambrose Quill, Notary Public' })).toBe('Ambrose Quill');
    expect(captionName({ name: 'Doug' })).toBe('Doug');
    expect(captionName({ name: 'Reginald Beak, Chief Critic', short: 'Reginald' })).toBe('Reginald');
  });

  it('give every real opponent a short, non-empty caption, different within each Tower', () => {
    for (const npcs of [TOWER_1_NPCS, TOWER_2_NPCS, TOWER_3_NPCS, TOWER_4_NPCS, TOWER_5_NPCS]) {
      const seen = new Map<string, string>();
      for (const npc of npcs) {
        const caption = captionName(npc);
        expect(caption.length).toBeGreaterThan(0);
        expect(caption.length).toBeLessThanOrEqual(24);
        const other = seen.get(caption);
        // Two roster entries may share a caption only when they are the same character (same name).
        if (other !== undefined) expect(other).toBe(npc.name);
        seen.set(caption, npc.name);
      }
    }
  });

  it('keep the Masked and Overgrown lines short', () => {
    expect(maskCaption(true)).toBe('+15 Feathers');
    expect(maskCaption(false)).toBe('Masked +15');
    expect(overgrownCaption(null)).toBe('+1 board card');
    for (const line of [maskCaption(true), maskCaption(false), overgrownCaption(null)]) expect(line.length).toBeLessThanOrEqual(14);
  });

  it('shrink a label with a long single word, never below 0.7em, and leave short ones alone', () => {
    expect(fitWords('Match')).toBeUndefined();
    expect(fitWords('The Cloakroom')).toEqual({ fontSize: '0.89em' });
    // A floor: card names never go below 0.84em (9.6 px of 0.72rem), however long the word.
    expect(fitWords('Recalculating…', 10, 0.84)).toEqual({ fontSize: '0.84em' });
    expect(fitWords('Recalculating…', 10)).toEqual({ fontSize: '0.71em' });
    expect(fitWords('Bandersnatchingly')).toEqual({ fontSize: '0.70em' });
    // A hyphen is a fair break, so its parts count apart.
    expect(fitWords('Carl-seed')).toBeUndefined();
  });
});

describe('npcCardNames', () => {
  it('never shows a boss rules card by its raw id (Archivist, Groundskeeper)', () => {
    const all = [...TOWER_1_NPCS, ...TOWER_2_NPCS, ...TOWER_3_NPCS, ...TOWER_4_NPCS, ...TOWER_5_NPCS];
    for (const npc of all) expect(npcCardNames(npc.cards, id => id)).not.toMatch(/BOSS-/);
    expect(npcCardNames(['BOSS-archivist', 'x'], id => id.toUpperCase())).toBe('X');
  });
});
