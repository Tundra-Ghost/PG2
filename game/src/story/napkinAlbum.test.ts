import { beforeEach, describe, expect, it, vi } from 'vitest';
import { replayRun } from '@pigeon-chess/game-core';
import { napkinsPlayedBy, readNapkinAlbum, recordNapkinsPlayed } from './napkinAlbum';
import { albumCount, albumNapkins, scrapbookPages } from '../components/Scrapbook/scrapbookView';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

vi.mock('../online/account', () => ({ syncStoryRun: () => Promise.resolve(null) }));

describe('Napkin Album', () => {
  beforeEach(() => store.clear());

  it('finds the Napkins a run choice plays: a Map Napkin, or one in a match proof', () => {
    expect(napkinsPlayedBy({ t: 'napkin', napkinId: 'napkin:ration-card' })).toEqual(['napkin:ration-card']);
    expect(napkinsPlayedBy({ t: 'match', proof: { actions: [{ t: 'move' }, { t: 'napkin', id: 'napkin:pep-talk' }] } })).toEqual(['napkin:pep-talk']);
    expect(napkinsPlayedBy({ t: 'pickNapkin', napkinId: 'napkin:coupon' })).toEqual([]);
    expect(napkinsPlayedBy({ t: 'match' })).toEqual([]);
  });

  it('keeps the first date a Napkin was played', () => {
    recordNapkinsPlayed(['napkin:pep-talk'], '2026-12-01T10:00:00.000Z');
    recordNapkinsPlayed(['napkin:pep-talk', 'napkin:coupon'], '2026-12-05T10:00:00.000Z');
    expect(readNapkinAlbum()).toEqual({ 'napkin:pep-talk': '2026-12-01T10:00:00.000Z', 'napkin:coupon': '2026-12-05T10:00:00.000Z' });
  });

  it('ignores a damaged album', () => {
    store.set('pigeon-chess:napkin-album:v1', '{"napkin:x": 3, "card:y": "2026", "napkin:ok": "2026-12-05"}');
    expect(readNapkinAlbum()).toEqual({ 'napkin:ok': '2026-12-05' });
    store.set('pigeon-chess:napkin-album:v1', 'not json');
    expect(readNapkinAlbum()).toEqual({});
  });

  it('shows the page only once a Napkin is played, played ones first', () => {
    expect(scrapbookPages({}).some(p => p.id === 'napkins')).toBe(false);
    const album = { 'napkin:coupon': '2026-12-05T10:00:00.000Z', 'napkin:pep-talk': '2026-12-01T10:00:00.000Z' };
    const pages = scrapbookPages(album);
    expect(pages[pages.length - 1].id).toBe('napkins');
    expect(albumNapkins(album).slice(0, 2).map(n => n.napkin.id)).toEqual(['napkin:pep-talk', 'napkin:coupon']);
    const { found, total } = albumCount(album);
    expect(found).toBe(2);
    // Built Napkins only: Early Warning is not built.
    expect(albumNapkins(album).some(n => n.napkin.id === 'napkin:early-warning')).toBe(false);
    expect(total).toBeGreaterThan(20);
  });
});

describe('Napkin Album from run choices', () => {
  beforeEach(() => store.clear());

  it('records a played Map Napkin, and nothing for a choice the run turns down', async () => {
    const { applyRunAction, writeStorySave } = await import('./storySave');
    const { devStorySave } = await import('./devStory');
    // A pack with a Ration Card, which plays anywhere on the map.
    let save = devStorySave({ record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null }, { tower: 1, to: 'start', shop: true });
    for (let i = 0; i < 200; i++) {
      const fresh = devStorySave({ record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null }, { tower: 1, to: 'start', shop: true });
      const pick = replayRun(fresh.record!).session.pending;
      save = applyRunAction(fresh, { t: 'start', cardId: pick.t === 'startPick' ? pick.offer[0] : '' }).save;
      if (replayRun(save.record!).session.run.napkins?.includes('napkin:ration-card')) break;
    }
    writeStorySave(save);
    const hand = replayRun(save.record!).session.run.napkins ?? [];
    expect(hand).toContain('napkin:ration-card');
    // Not in hand: turned down, nothing recorded.
    const missing = ['napkin:coupon', 'napkin:scout-note', 'napkin:spa-voucher'].find(id => !hand.includes(id))!;
    expect(applyRunAction(save, { t: 'napkin', napkinId: missing }).error).not.toBeNull();
    expect(readNapkinAlbum()).toEqual({});
    // Played: recorded.
    expect(applyRunAction(save, { t: 'napkin', napkinId: 'napkin:ration-card' }).error).toBeNull();
    expect(Object.keys(readNapkinAlbum())).toEqual(['napkin:ration-card']);
  });
});
