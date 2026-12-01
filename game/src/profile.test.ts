import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { botMatchMode, createProfile, historyGroup, resumedBotMatchMode, getUnlockedTitles, setProfileElo } from './profile';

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
