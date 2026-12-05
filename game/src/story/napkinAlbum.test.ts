import { beforeEach, describe, expect, it, vi } from 'vitest';
import { napkinsPlayedBy, readNapkinAlbum, recordNapkinsPlayed } from './napkinAlbum';
import { albumCount, albumNapkins, scrapbookPages } from '../components/Scrapbook/scrapbookView';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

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
