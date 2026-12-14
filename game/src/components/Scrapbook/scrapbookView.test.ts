import { describe, expect, it } from 'vitest';
import { COLLECTION, DEFAULT_ITEM_IDS, MASTERY_LEVELS, emptyProgression } from '../../gameCoreLite';
import { SCRAPBOOK_PAGES, cardMastery, firstNewPage, foundCount, newFindsPage, pageCount, pageItems, pick, socket, tabItems } from './scrapbookView';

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

  it('opens the Style at Mastery 2 and the Quirk at Mastery 4; picker Quirks and Tailor\'s Choice are ready', () => {
    const at = (level: number) => ({ ...emptyProgression(), mastery: { ...emptyProgression().mastery, cards: { [YEET]: { xp: MASTERY_LEVELS[level - 1], day: '', dayXp: 0 } } } });
    const two = cardMastery(at(2), starter).find(card => card.id === YEET)!;
    expect(two.style?.open).toBe(true);
    expect(two.quirk?.open).toBe(false);
    const four = cardMastery(at(4), starter).find(card => card.id === YEET)!;
    expect(four.quirk?.open).toBe(true);
    expect(four.quirk?.options.map(o => o.ready)).toEqual([true, true, true]);
    const hatoful = cardMastery(at(4), starter).find(card => card.id === 'MOD-E001')!;
    expect(hatoful.quirk?.options.find(o => o.quirk.id === 'quirk:hatoful_carrier')?.ready).toBe(true);
    const cloak = cardMastery(at(4), starter).find(card => card.id === 'MOD-D009')!;
    expect(cloak.quirk?.options.find(o => o.quirk.id === 'quirk:cloak_tailors_choice')?.ready).toBe(true);
    expect(cloak.quirk?.options.some(o => o.quirk.id === 'quirk:cloak_short')).toBe(false);
  });

  it('picks and clears a Style or Quirk, keeping an empty pick so a sync cannot bring it back', () => {
    let save = pick(emptyProgression(), YEET, 'quirk', 'quirk:yeet_side_arm');
    save = pick(save, YEET, 'style', 'style:yeet_barge');
    expect(save.picks[YEET]).toEqual({ quirk: 'quirk:yeet_side_arm', style: 'style:yeet_barge' });
    save = pick(pick(save, YEET, 'quirk', null), YEET, 'style', null);
    expect(save.picks[YEET]).toEqual({});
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

describe('Scrapbook page for new finds (#1161)', () => {
  const at = (id: string) => SCRAPBOOK_PAGES.findIndex(p => p.id === id);
  const trinket = COLLECTION.find(item => item.kind === 'trinket')!;
  const mythic = COLLECTION.find(item => item.rarity === 'mythic' && item.kind === 'board');

  it("finds an item's own page before Mythics or Story finds", () => {
    expect(firstNewPage(SCRAPBOOK_PAGES, [`item:${trinket.id}`])).toBe(at('trinkets'));
    expect(mythic).toBeDefined();
    expect(firstNewPage(SCRAPBOOK_PAGES, [`item:${mythic!.id}`])).toBe(at('boards'));
    expect(firstNewPage(SCRAPBOOK_PAGES, ['quirk:MOD-A003'])).toBe(at('cards'));
    expect(firstNewPage(SCRAPBOOK_PAGES, ['napkin:x', 'item:nope'])).toBeNull();
  });

  it('waits for the finds App sends after mount, then decides once', () => {
    const keys = [`item:${trinket.id}`];
    // First render: App has not filled newHere yet.
    let step = newFindsPage(SCRAPBOOK_PAGES, [], false, false);
    expect(step).toEqual({ decided: false, page: null });
    // Next render: the finds arrive.
    step = newFindsPage(SCRAPBOOK_PAGES, keys, step.decided, false);
    expect(step).toEqual({ decided: true, page: at('trinkets') });
    // Later renders never move the page again.
    expect(newFindsPage(SCRAPBOOK_PAGES, keys, step.decided, false).page).toBeNull();
  });

  it('leaves the page alone after a page turn or a level-up card', () => {
    const keys = [`item:${trinket.id}`];
    expect(newFindsPage(SCRAPBOOK_PAGES, keys, true, false).page).toBeNull();
    expect(newFindsPage(SCRAPBOOK_PAGES, keys, false, true)).toEqual({ decided: true, page: null });
  });
});
