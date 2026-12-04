import { describe, expect, it } from 'vitest';
import { COLLECTION, DEFAULT_ITEM_IDS, MASTERY_LEVELS, emptyProgression } from '../../gameCoreLite';
import { SCRAPBOOK_PAGES, cardMastery, foundCount, pageCount, pageItems, socket, tabItems } from './scrapbookView';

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

describe('Scrapbook pages', () => {
  it('puts every catalog item on one section page, besides Mythics and Story finds', () => {
    const sections = SCRAPBOOK_PAGES.filter(page => page.has && page.id !== 'mythics' && page.id !== 'story');
    for (const item of COLLECTION) expect(sections.filter(page => page.has!(item)).map(p => p.id)).toHaveLength(1);
  });

  it('counts found items per page and lists owned first', () => {
    const boards = SCRAPBOOK_PAGES.find(page => page.id === 'boards')!;
    const count = pageCount(boards, starter)!;
    expect(count.found).toBeGreaterThan(0);
    expect(count.total).toBeGreaterThan(count.found);
    const items = pageItems(boards, starter);
    expect(items[0].owned).toBe(true);
    expect(items[items.length - 1].owned).toBe(false);
  });

  it('gathers coach whistles, Mythics and Story finds', () => {
    const coach = pageItems(SCRAPBOOK_PAGES.find(page => page.id === 'coach')!, starter).map(v => v.item.id);
    expect(coach).toContain('avatar:park_whistle');
    expect(coach).toContain('avatar:tin_whistle');
    expect(pageItems(SCRAPBOOK_PAGES.find(page => page.id === 'mythics')!, starter).every(v => v.item.rarity === 'mythic')).toBe(true);
    expect(pageItems(SCRAPBOOK_PAGES.find(page => page.id === 'story')!, starter).every(v => v.item.source.type === 'story')).toBe(true);
    expect(pageCount(SCRAPBOOK_PAGES.find(page => page.id === 'cards')!, starter)).toBeNull();
  });
});
