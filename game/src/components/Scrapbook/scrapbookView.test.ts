import { describe, expect, it } from 'vitest';
import { DEFAULT_ITEM_IDS, MASTERY_LEVELS, emptyProgression } from '../../gameCoreLite';
import { cardMastery, foundCount, socket, tabItems } from './scrapbookView';

const starter = Object.fromEntries(DEFAULT_ITEM_IDS.map(id => [id, '']));
const YEET = 'MOD-C009';

describe('Scrapbook view', () => {
  it('lists owned items first on each tab and counts what is found', () => {
    const pieces = tabItems('pieces', starter);
    expect(pieces[0].owned).toBe(true);
    expect(pieces.some(view => !view.owned)).toBe(true);
    const { found, total } = foundCount(starter);
    expect(found).toBe(DEFAULT_ITEM_IDS.length);
    expect(total).toBeGreaterThan(found);
  });

  it('shows Mastery and opens slots by level', () => {
    const save = { ...emptyProgression(), mastery: { ...emptyProgression().mastery, cards: { [YEET]: { xp: MASTERY_LEVELS[2], day: '', dayXp: 0 } } } };
    const yeet = cardMastery(save, { ...starter, 'trinket:warm_up': 'x' }).find(card => card.id === YEET)!;
    expect(yeet.level).toBe(3);
    expect(yeet.slots.map(s => s.open)).toEqual([true, false]);
    expect(yeet.slots[0].choices.map(t => t.id)).toEqual(['trinket:warm_up']);
  });

  it('sockets a Trinket in one place only', () => {
    let save = socket(emptyProgression(), YEET, 1, 'trinket:warm_up');
    save = socket(save, YEET, 0, 'trinket:warm_up');
    expect(save.sockets[YEET]).toEqual(['trinket:warm_up', null]);
    expect(socket(save, YEET, 0, null).sockets).toEqual({ [YEET]: [null, null] });
  });
});
