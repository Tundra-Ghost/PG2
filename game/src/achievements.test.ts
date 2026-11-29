import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS_KEY, newlyUnlocked, readAchievements, withProfile, writeAchievements } from './achievements';
import { emptyProgress } from './gameCoreLite';
import { ACHIEVEMENTS, createProfile } from './profile';

function memory() {
  const saved = new Map<string, string>();
  return { saved, getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
}

describe('browser achievements', () => {
  it('keeps unlocks from before the new system and its stats', () => {
    const profile = createProfile({ displayName: 'Gerald' });
    profile.unlockedAchievements = { ach_first_flight: '2026-01-01T00:00:00.000Z' };
    profile.stats.modes.story = { gamesPlayed: 5, wins: 3, losses: 2, draws: 0 };
    const { progress, unlocked } = withProfile(emptyProgress(), profile);
    expect(progress.unlocked.ach_first_flight).toBe('2026-01-01T00:00:00.000Z');
    expect(unlocked).toEqual(expect.arrayContaining(['ach_first_flight', 'ach_first_win', 'ach_story_runner', 'ach_three_wins']));
    expect(progress.counters).toMatchObject({ games: 5, wins: 3, storyGames: 5 });
  });

  it('reads back what it saved, and nothing the first time', () => {
    const store = memory();
    expect(readAchievements(store)).toBeNull();
    const progress = { ...emptyProgress(), unlocked: { ach_first_win: 'x' } };
    writeAchievements(progress, store);
    expect(store.saved.has(ACHIEVEMENTS_KEY)).toBe(true);
    expect(readAchievements(store)).toEqual(progress);
  });

  it('names only the new unlocks', () => {
    const before = { ...emptyProgress(), unlocked: { a: '1' } };
    expect(newlyUnlocked(before, { ...before, unlocked: { a: '1', b: '2' } })).toEqual(['b']);
  });

  it('lists the achievements a player can see on the profile', () => {
    expect(ACHIEVEMENTS.length).toBe(37);
    expect(ACHIEVEMENTS.some(def => def.comingSoon)).toBe(false);
  });
});
