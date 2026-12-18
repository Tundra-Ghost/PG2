import { afterEach, describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createProfile, type MatchRecord } from '../../profile';
import ProfileSetup from './ProfileSetup';
import { cityFromArchive, fieldsChanged, localCity, staleProfile, visibleMatches } from './profileReview';
import { DeviceCity } from './DeviceCity';
import { MatchHistory } from './MatchHistory';

const profile = createProfile({ displayName: 'Pip' });
const archive = {
  version: 2,
  slots: { campaign: { mode: 'campaign', wins: 7, phase: 'fight' } },
  meta: { roster: [0, 1], best: 11, clears: 0, wins: 22 },
};
const record: MatchRecord = {
  id: '1',
  mode: 'online',
  playedAt: '2026-02-01T10:00:00Z',
  opponentName: 'Pip',
  opponentType: 'player',
  result: 'win',
  outcome: 'resigned',
  moveCount: 1,
  draftedModifierIds: [],
};
const noop = () => {};
afterEach(() => vi.unstubAllGlobals());

describe('Local campaign and classic matches', () => {
  it('summarises the device library without opening any battle or rewriting storage', () => {
    const storage = { getItem: vi.fn(() => JSON.stringify(archive)), setItem: vi.fn() };
    vi.stubGlobal('localStorage', storage);
    const city = localCity();
    expect(storage.getItem).toHaveBeenCalledWith('pigeon-chess:roost:1');
    expect(city).toEqual({ wins: 22, best: 11, clears: 0, campaign: { wins: 7, status: 'Saved campaign' } });
    const html = renderToStaticMarkup(<DeviceCity city={city!} />);
    expect(html).toContain('On this device');
    expect(html).toContain('7 of 60 battles won');
    expect(storage.setItem).not.toHaveBeenCalled();
  });
  it('leaves malformed, missing, future, blocked and empty data alone', () => {
    for (const raw of [
      null,
      'not json',
      'null',
      '{}',
      JSON.stringify({ ...archive, version: 3 }),
      JSON.stringify({ ...archive, meta: { ...archive.meta, wins: -1 } }),
      JSON.stringify({ ...archive, slots: {}, meta: { roster: [0], wins: 0, best: 0, clears: 0 } }),
    ]) {
      expect(cityFromArchive(raw)).toBeNull();
    }
    vi.stubGlobal('localStorage', {
      getItem() {
        throw Error('blocked');
      },
    });
    expect(localCity()).toBeNull();
  });
  it('keeps defeated campaigns separate from victories and ignores invalid counts', () => {
    const parse = (phase: string, wins: number) =>
      cityFromArchive(JSON.stringify({ ...archive, slots: { campaign: { mode: 'campaign', phase, wins } } }))
        ?.campaign;
    expect(parse('defeated', 7)).toEqual({ wins: 7, status: 'Campaign ended' });
    expect(parse('victory', 60)).toEqual({ wins: 60, status: 'Campaign won' });
    expect(parse('fight', 61)).toBeUndefined();
    expect(parse('fight', -1)).toBeUndefined();
  });
  it('does not show the local campaign or reversible portrait on a match overlay or opponent', () => {
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (k === 'pigeon-chess:roost:1' ? JSON.stringify(archive) : null),
    });
    const render = (parkSkin: boolean, notMine: boolean, signedIn = false) =>
      renderToStaticMarkup(
        <ProfileSetup
          profile={profile}
          onBack={noop}
          editable={false}
          parkSkin={parkSkin}
          notMine={notMine}
          serverStats={{ signedIn }}
        />,
      );
    expect(render(true, false)).toContain('Rule the Roost');
    expect(render(true, false)).toContain('Turn over');
    for (const output of [render(false, false), render(true, true)]) {
      expect(output).not.toContain('Rule the Roost');
      expect(output).not.toContain('Turn over');
    }
    const signedIn = render(true, false, true);
    expect(signedIn).toContain('Rule the Roost');
    expect(signedIn).not.toContain('No games finished');
    expect(signedIn).not.toContain('matches will appear');
  });
  it('intersects result and mode filters in recorded order', () => {
    const games: MatchRecord[] = [
      record,
      { ...record, id: '2', mode: 'quick' },
      { ...record, id: '3', result: 'draw' },
      { ...record, id: '4', mode: 'story' },
    ];
    expect(visibleMatches(games, { mode: 'online', result: 'win' })).toEqual([record]);
    expect(visibleMatches(games, { mode: 'quick', result: 'draw' })).toEqual([]);
    expect(visibleMatches(games, { mode: 'all', result: 'win' }).map(g => g.id)).toEqual(['1', '2', '4']);
    expect(visibleMatches(games, { mode: 'all', result: 'all' })).toEqual(games);
  });
  it('renders a short first page and an honest empty state', () => {
    const games = Array.from({ length: 30 }, (_, i) => ({ ...record, id: String(i) }));
    const html = renderToStaticMarkup(<MatchHistory games={games} mine hasCity={false} />);
    expect(html).toContain('8 of 30 matches');
    expect(html).toContain('1 move</span>');
    expect(html.match(/data-result="win"/g)).toHaveLength(8);
    const empty = renderToStaticMarkup(<MatchHistory games={[]} mine hasCity />);
    expect(empty).toContain('Rule the Roost progress is under Stats');
    expect(empty).not.toContain('Online games are not recorded');
  });
});

describe('Profile draft safety', () => {
  it('refreshes account details without dropping edits on XP and rating updates', () => {
    expect(fieldsChanged(profile, { ...profile, elo: 1770, updatedAt: 'later' })).toBe(false);
    expect(fieldsChanged(profile, { ...profile, displayName: 'Pearl' })).toBe(true);
    expect(fieldsChanged(profile, { ...profile, createdAt: 'different' })).toBe(true);
    expect(fieldsChanged(profile, { ...profile, motto: 'A new motto' })).toBe(true);
  });
  it('spots a newer storage write from another tab without merging or overwriting either', () => {
    const getItem = vi.fn(() => JSON.stringify(profile));
    vi.stubGlobal('localStorage', { getItem });
    expect(staleProfile(profile)).toBe(false);
    getItem.mockReturnValue(JSON.stringify({ ...profile, elo: 1740, updatedAt: 'later' }));
    expect(staleProfile(profile)).toBe(true);
    expect(getItem).toHaveBeenCalledWith('pg2-profile');
  });
  it('links the active tab to one panel and keeps one tab stop', () => {
    const html = renderToStaticMarkup(
      <ProfileSetup profile={profile} guest onBack={noop} initialTab="edit" />,
    );
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-selected="true" data-tab="edit"');
    expect(html.match(/role="tab"[^>]+tabindex="0"/gi)).toHaveLength(1);
    expect(html).toContain('aria-invalid="false"');
  });
});
