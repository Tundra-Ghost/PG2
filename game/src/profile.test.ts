import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adoptProfile, botMatchMode, hasFinishedAMatch, recordProfileMatchCompletion, loadProfile, updateProfile, createProfile, getLockedTitles, getSelectedTitle, historyGroup, resumedBotMatchMode, getUnlockedTitles, setProfileElo, viktorRank } from './profile';

describe('server ELO on the profile', () => {
  const saved = new Map<string, string>();
  beforeEach(() => {
    saved.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("takes the server's rating and unlocks ELO titles from it", () => {
    const start = createProfile({ displayName: 'Gerald' });
    expect(start.elo).toBe(1200);
    const next = setProfileElo(start, 1412);
    expect(next.elo).toBe(1412);
    expect(JSON.parse(saved.get('pg2-profile')!).elo).toBe(1412);
    expect(getUnlockedTitles(next).map(title => title.id)).toContain('title_ladder_climber');
  });

  it('changes nothing when the rating is the same', () => {
    const start = createProfile({ displayName: 'Gerald' });
    expect(setProfileElo(start, 1200)).toBe(start);
    expect(saved.size).toBe(0);
  });

  it('drops an old uploaded photo avatar on load and keeps the rest', () => {
    const old = { ...createProfile({ displayName: 'Gerald', motto: 'Coo' }), elo: 1333, avatarDataUrl: 'data:image/png;base64,AAAA' };
    saved.set('pg2-profile', JSON.stringify(old));
    const loaded = loadProfile()!;
    expect(loaded).not.toHaveProperty('avatarDataUrl');
    expect(loaded.displayName).toBe('Gerald');
    expect(loaded.motto).toBe('Coo');
    expect(loaded.elo).toBe(1333);
    expect(JSON.parse(saved.get('pg2-profile')!)).not.toHaveProperty('avatarDataUrl');
  });

  it('drops a photo avatar from a profile the account sends', () => {
    const adopted = adoptProfile({ ...createProfile({ displayName: 'Gerald' }), avatarDataUrl: 'data:image/png;base64,AAAA' })!;
    expect(adopted).not.toHaveProperty('avatarDataUrl');
  });
});

describe('bot match mode (#298)', () => {
  it('records every Play-card bot game as quick, never story', () => {
    expect(botMatchMode()).toBe('quick');
  });
});

describe('resumed bot games and match history (#298)', () => {
  it('finishes an old story-mode save as a bot game', () => {
    expect(resumedBotMatchMode('story')).toBe('quick');
    expect(resumedBotMatchMode('quick')).toBe('quick');
  });

  it('shows story and quick games in the offline history, online games apart', () => {
    const history = [{ mode: 'story' as const }, { mode: 'quick' as const }, { mode: 'online' as const }];
    expect(historyGroup(history, 'offline').map(m => m.mode)).toEqual(['story', 'quick']);
    expect(historyGroup(history, 'online').map(m => m.mode)).toEqual(['online']);
  });
});

describe('Story tower titles (#476)', () => {
  beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined }));
  afterEach(() => vi.unstubAllGlobals());

  it('beating the Flock unlocks the World Champion title and makes Viktor World Champion', () => {
    const start = createProfile({ displayName: 'Viktor' });
    expect(getUnlockedTitles(start).map(t => t.id)).not.toContain('title:world_champion');
    expect(viktorRank(start)).toBe('Grandmaster');
    const won = { ...start, unlockedAchievements: { ach_tower_5: '2026-12-03T00:00:00.000Z' } };
    expect(getUnlockedTitles(won).find(t => t.id === 'title:world_champion')?.name).toBe('World Champion');
    expect(viktorRank(won)).toBe('World Champion');
  });

  it('each tower boss win from Tower 2 to 5 unlocks its title', () => {
    const start = createProfile({ displayName: 'Viktor' });
    const at = '2026-12-03T00:00:00.000Z';
    const won = { ...start, unlockedAchievements: { ach_tower_2: at, ach_tower_3: at, ach_tower_4: at, ach_tower_5: at } };
    const names = getUnlockedTitles(won).map(t => t.name);
    for (const name of ['On Schedule', 'Green Fingers', 'Plenipotentiary', 'World Champion']) expect(names).toContain(name);
  });

  it('an old save that cleared Tower 5 without the achievement still gets World Champion (the Story clear owns the title)', () => {
    const store = new Map<string, string>([['pigeon-chess:story:v1', JSON.stringify({ cleared: [1, 2, 3, 4, 5] })]]);
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    const profile = createProfile({ displayName: 'Viktor' });
    const names = getUnlockedTitles(profile).map(t => t.name);
    for (const name of ['Bird-Approved', 'On Schedule', 'Green Fingers', 'Plenipotentiary', 'World Champion']) expect(names).toContain(name);
    expect(viktorRank(profile)).toBe('World Champion');
    // Someone else's profile never shows this browser's items.
    expect(getUnlockedTitles(profile, new Set()).map(t => t.name)).not.toContain('World Champion');
  });

  it('every collection title shows: owned ones unlocked, the rest locked with their hint', () => {
    const profile = createProfile({ displayName: 'Viktor' });
    const owned = new Set(['title:card_shark']);
    expect(getUnlockedTitles(profile, owned).map(t => t.id)).toContain('title:card_shark');
    const locked = getLockedTitles(profile, owned).find(t => t.id === 'title:knightmare');
    expect(locked?.unlockText).toBeTruthy();
  });

  it('a title picked under its old id (#483) still shows', () => {
    const profile = { ...createProfile({ displayName: 'Viktor' }), selectedTitleId: 'title_world_champion' };
    expect(getSelectedTitle(profile).name).toBe('World Champion');
  });

  it('signing in on a new device keeps a chosen collection title before its items load', () => {
    const profile = { ...createProfile({ displayName: 'Viktor' }), selectedTitleId: 'title:bird_approved' };
    // Nothing owned in this browser yet: the choice must not reset (it would be uploaded).
    expect(adoptProfile(profile)?.selectedTitleId).toBe('title:bird_approved');
    // Saving an edit before the items load keeps it too.
    expect(updateProfile(profile, { motto: 'Coo.' }).selectedTitleId).toBe('title:bird_approved');
    // An unknown title still falls back.
    expect(adoptProfile({ ...profile, selectedTitleId: 'title_nope' })?.selectedTitleId).toBe('title_street_pigeon');
  });
});

describe('hasFinishedAMatch (the park shows the week\'s card after the first match)', () => {
  const saved = new Map<string, string>();
  beforeEach(() => {
    saved.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is false for a new player and true once a match is finished', () => {
    const start = createProfile({ displayName: 'Gerald' });
    expect(hasFinishedAMatch(null)).toBe(false);
    expect(hasFinishedAMatch(start)).toBe(false);
    const mode = Object.keys(start.stats.modes)[0] as Parameters<typeof recordProfileMatchCompletion>[1]['mode'];
    const after = recordProfileMatchCompletion(start, {
      matchId: 'm1', playedAt: new Date().toISOString(), mode, opponentName: 'Egg', opponentType: 'bot',
      result: 'loss', outcome: 'checkmate', moveCount: 4, draftedModifierIds: [],
    });
    expect(hasFinishedAMatch(after)).toBe(true);
    // Stats alone count too (a profile from the server with no local history).
    expect(hasFinishedAMatch({ ...after, matchHistory: [] })).toBe(true);
  });
});
