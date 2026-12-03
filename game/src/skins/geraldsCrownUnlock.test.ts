import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, emptyProgression, ownedItems, ownedSkins, getItem } from '../gameCoreLite';
import { setsFor, withPick } from '../components/Scrapbook/SetBuilder';
import { pieceSvgMarkup } from './pieceSvg';
import { GERALDS_CROWN_KING } from './pigeonArt';
import { pieceSvg } from './pieceSvg';

const CROWN = 'piece:geralds_crown:king';

describe("Gerald's Crown (tower-5.md section 11)", () => {
  it('is the Quorum achievement\'s reward: beat the Flock with every bloc holding a voter', () => {
    expect(ACHIEVEMENTS.find(a => a.id === 'ach_quorum')?.reward).toBe(CROWN);
    expect(getItem(CROWN)).toMatchObject({ kind: 'piece', rarity: 'rare', name: "Gerald's Crown" });
    expect(CROWN in ownedItems(emptyProgression(), {})).toBe(false);
    expect(CROWN in ownedItems(emptyProgression(), { ach_quorum: '2026-12-03T00:00:00Z' })).toBe(true);
  });

  it('goes in your set as the King only, drawn with its own art', () => {
    const owned = ownedItems(emptyProgression(), { ach_quorum: '2026-12-03T00:00:00Z' });
    expect(setsFor('king', owned)).toContain('geralds_crown');
    expect(setsFor('queen', owned)).not.toContain('geralds_crown');
    const choice = withPick({ pieces: 'classic' }, 'king', 'geralds_crown', owned);
    expect(choice.mix.king).toBe('geralds_crown');
    // The server keeps it for an owner, and drops it for anyone else.
    expect(ownedSkins({ pieces: 'classic', board: 'harbour', move: 'glide', mix: { king: 'geralds_crown' } }, owned).mix?.king).toBe('geralds_crown');
    expect(ownedSkins({ pieces: 'classic', board: 'harbour', move: 'glide', mix: { king: 'geralds_crown' } }, ownedItems(emptyProgression(), {})).mix).toBeUndefined();
    expect(pieceSvg('geralds_crown', 'king')).toBe(GERALDS_CROWN_KING);
    expect(pieceSvgMarkup('geralds_crown', 'king', 'black', 64)).not.toMatch(/var\(|currentColor/);
  });
});
