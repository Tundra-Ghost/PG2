import { describe, expect, it } from 'vitest';
import { MASTERY_LEVELS, QUIRK_LEVEL, quirkReady, quirksFor, STYLE_LEVEL, stylesFor, ALL_MODIFIERS, emptyMastery } from './gameCoreLite';
import {
  currentUnlocks,
  markPlaceSeen,
  MAX_TOASTS_AT_ONCE,
  noteUnlocks,
  readStoryUnlockInputs,
  readUnlockState,
  reseedUnlocks,
  unlockDots,
  unseenAt,
  writeUnlockState,
  type UnlockSources,
} from './unlocks';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

const styleCard = ALL_MODIFIERS.find(mod => stylesFor(mod.id).length > 0)!.id;
const quirkCard = ALL_MODIFIERS.find(mod => quirksFor(mod.id).some(q => quirkReady(q.id)))?.id;

function sources(overrides: Partial<UnlockSources> = {}): UnlockSources {
  return {
    titles: [{ id: 'title_street_pigeon', name: 'Street Pigeon', starter: true }],
    owned: ['avatar:rock_dove'],
    mastery: emptyMastery(),
    story: { runsPlayed: 0, cleared: [] },
    laterLessons: [],
    ...overrides,
  };
}

const atLevel = (cardId: string, level: number) => {
  const mastery = emptyMastery();
  mastery.cards[cardId] = { xp: MASTERY_LEVELS[level - 1] } as (typeof mastery.cards)[string];
  return mastery;
};

describe('currentUnlocks', () => {
  it('starter titles and starting items are not news', () => {
    expect(currentUnlocks(sources()).size).toBe(0);
  });

  it('finds titles, skins, items, Styles, Quirks, Rare Napkins and later lessons, each with its place', () => {
    const now = currentUnlocks(
      sources({
        titles: [{ id: 'title_knightmare', name: 'Knightmare', starter: false }],
        owned: ['board:playroom', 'trinket:warm_up', 'title:knightmare'],
        mastery: atLevel(quirkCard ?? styleCard, quirkCard ? QUIRK_LEVEL : STYLE_LEVEL),
        story: { runsPlayed: 2, cleared: [] },
        laterLessons: [{ id: 'later-online', title: 'Playing online' }],
      }),
    );
    expect(now.get('title:title_knightmare')).toMatchObject({ kind: 'title', place: 'profile', label: 'New title' });
    expect(now.get('item:board:playroom')).toMatchObject({ kind: 'skin', place: 'skins', label: 'New skin' });
    expect(now.get('item:trinket:warm_up')).toMatchObject({ kind: 'item', place: 'scrapbook' });
    // A title item counts once, as a title.
    expect(now.has('item:title:knightmare')).toBe(false);
    expect(now.get(`style:${quirkCard ?? styleCard}`)).toMatchObject({ kind: 'style', place: 'scrapbook' });
    if (quirkCard) expect(now.get(`quirk:${quirkCard}`)).toMatchObject({ kind: 'quirk', place: 'scrapbook' });
    expect([...now.values()].some(n => n.kind === 'napkin' && n.place === 'story')).toBe(true);
    expect(now.get('lesson:later-online')).toMatchObject({ kind: 'lesson', place: 'coach', name: 'Playing online' });
  });

  it('a Style opens at its Mastery level, not before', () => {
    expect(currentUnlocks(sources({ mastery: atLevel(styleCard, STYLE_LEVEL - 1) })).has(`style:${styleCard}`)).toBe(false);
    expect(currentUnlocks(sources({ mastery: atLevel(styleCard, STYLE_LEVEL) })).has(`style:${styleCard}`)).toBe(true);
  });
});

describe('noteUnlocks', () => {
  const skin = currentUnlocks(sources({ owned: ['board:playroom'] }));

  it('the first look takes everything as known: no flood of toasts for an existing player', () => {
    const { state, toasts } = noteUnlocks(null, skin);
    expect(toasts).toEqual([]);
    expect(state.unseen).toEqual([]);
    expect(state.known).toEqual(['item:board:playroom']);
  });

  it('a new unlock toasts once and leaves a dot until its place is seen', () => {
    const first = noteUnlocks(null, new Map()).state;
    const { state, toasts } = noteUnlocks(first, skin);
    expect(toasts.map(t => t.key)).toEqual(['item:board:playroom']);
    expect(unlockDots(state, skin)).toEqual(new Set(['skins']));
    expect(unseenAt(state, skin, 'skins')).toEqual(new Set(['item:board:playroom']));
    // Seen again (a reload): no second toast.
    expect(noteUnlocks(state, skin).toasts).toEqual([]);
    const looked = markPlaceSeen(state, skin, 'skins');
    expect(unlockDots(looked, skin).size).toBe(0);
    expect(markPlaceSeen(looked, skin, 'skins')).toBe(looked);
  });

  it('many at once (a sign-in): a few toasts, dots for all', () => {
    const many = currentUnlocks(sources({ owned: ['board:playroom', 'trinket:warm_up'], laterLessons: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }] }));
    const { state, toasts } = noteUnlocks({ known: [], unseen: [] }, many);
    expect(toasts).toHaveLength(MAX_TOASTS_AT_ONCE);
    expect(state.unseen).toHaveLength(many.size);
    expect(unlockDots(state, many)).toEqual(new Set(['skins', 'scrapbook', 'coach']));
  });

  it('a dot whose unlock is gone (item taken away) shows nowhere', () => {
    expect(unlockDots({ known: ['item:x'], unseen: ['item:x'] }, new Map()).size).toBe(0);
  });
});

describe('after a sign-in, sign-out or account switch', () => {
  const titles = (ids: string[]) => sources({ titles: ids.map(id => ({ id, name: id, starter: false })) });

  it('the first settled look records what the new player has, silently, and keeps waiting dots', () => {
    const before = { known: ['item:board:playroom'], unseen: ['item:board:playroom'] };
    // The account's titles arrive with the sign-in: not news.
    const now = currentUnlocks(titles(['title_a', 'title_b']));
    const seeded = reseedUnlocks(before, now);
    expect(seeded.unseen).toEqual(['item:board:playroom']);
    expect(noteUnlocks(seeded, now).toasts).toEqual([]);
    // A real unlock after that still toasts.
    const later = currentUnlocks(titles(['title_a', 'title_b', 'title_c']));
    expect(noteUnlocks(seeded, later).toasts.map(t => t.key)).toEqual(['title:title_c']);
  });

  it('a sign-out that keeps the account titles a moment: nothing toasts for the guest', () => {
    const guest = noteUnlocks(null, currentUnlocks(sources())).state;
    const lingering = currentUnlocks(titles(['title_a']));
    const seeded = reseedUnlocks(guest, lingering);
    expect(noteUnlocks(seeded, lingering).toasts).toEqual([]);
    expect(unlockDots(seeded, lingering).size).toBe(0);
  });

  it('each quiet look starts again from the baseline: what the last player left for a render is dropped', () => {
    const guest = noteUnlocks(null, currentUnlocks(sources())).state;
    // The render right after sign-out still shows the account's title...
    const first = reseedUnlocks(guest, currentUnlocks(titles(['title_account'])));
    expect(first.known).toContain('title:title_account');
    // ...the next look, from the same baseline, has the guest's own data only.
    const settled = reseedUnlocks(guest, currentUnlocks(sources()));
    expect(settled.known).not.toContain('title:title_account');
    // So when the guest earns it later, it is news.
    expect(noteUnlocks(settled, currentUnlocks(titles(['title_account']))).toasts.map(t => t.key)).toEqual(['title:title_account']);
  });

  it('with no stored state it starts one; with nothing new it changes nothing', () => {
    const now = currentUnlocks(titles(['title_a']));
    expect(reseedUnlocks(null, now)).toEqual({ known: ['title:title_a'], unseen: [] });
    const state = { known: ['title:title_a'], unseen: [] };
    expect(reseedUnlocks(state, now)).toBe(state);
  });
});

describe('storage', () => {
  it('round-trips, and survives junk or no storage', () => {
    const store = memory();
    expect(readUnlockState('guest', store)).toBeNull();
    writeUnlockState('guest', { known: ['a', 'b'], unseen: ['b'] }, store);
    expect(readUnlockState('guest', store)).toEqual({ known: ['a', 'b'], unseen: ['b'] });
    // Another player on this browser has their own.
    expect(readUnlockState('u_2', store)).toBeNull();
    store.setItem('pg2-unlock-notices:guest', '{oops');
    expect(readUnlockState('guest', store)).toBeNull();
    expect(readUnlockState('guest', null)).toBeNull();
  });

  it('reads the Story save for Rare Napkins without the Story code', () => {
    const store = memory();
    expect(readStoryUnlockInputs(store)).toEqual({ runsPlayed: 0, cleared: [] });
    store.setItem('pigeon-chess:story:v1', JSON.stringify({ runsPlayed: 3, cleared: [1], record: { big: true } }));
    expect(readStoryUnlockInputs(store)).toEqual({ runsPlayed: 3, cleared: [1] });
  });
});
