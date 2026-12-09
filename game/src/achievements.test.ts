import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS_KEY, newlyUnlocked, readAchievements, withProfile, writeAchievements } from './achievements';
import { LIVE_FEATURES, emptyProgress } from './gameCoreLite';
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
    expect(progress.counters).toMatchObject({ ach_ten_games: 5, ach_three_wins: 3, ach_story_runner: 5 });
  });

  it('counts First Flight only once a match has ended', () => {
    const profile = createProfile({ displayName: 'Gerald' });
    // A match has started (gamesPlayed went up) but not finished.
    profile.stats.modes.quick = { gamesPlayed: 1, wins: 0, losses: 0, draws: 0 };
    expect(withProfile(emptyProgress(), profile).progress.unlocked.ach_first_flight).toBeUndefined();
    profile.stats.modes.quick = { gamesPlayed: 1, wins: 0, losses: 1, draws: 0 };
    expect(withProfile(emptyProgress(), profile).progress.unlocked.ach_first_flight).toBeDefined();
  });

  it('reads back what it saved, and nothing the first time', () => {
    const store = memory();
    expect(readAchievements(store)).toBeNull();
    const saved = { owner: 'gerald', progress: { ...emptyProgress(), unlocked: { ach_first_win: 'x' } } };
    writeAchievements(saved, store);
    expect(store.saved.has(ACHIEVEMENTS_KEY)).toBe(true);
    expect(readAchievements(store)).toEqual(saved);
  });

  it('names only the new unlocks', () => {
    const before = { ...emptyProgress(), unlocked: { a: '1' } };
    const next = { ...before, unlocked: { a: '1', b: '2', c: '3' } };
    expect(newlyUnlocked(before, next)).toEqual(['b', 'c']);
    // Already on the profile: earned before, so no popup.
    expect(newlyUnlocked(before, next, { c: '0' })).toEqual(['b']);
  });

  it('lists the achievements a player can see on the profile', () => {
    // Instant Replay joined when replays shipped (#274), the 2v1 cards when 2v1 did (#256).
    // Mastery and Collection cards joined with progression (docs/progression.md section 6).
    // Fridge Worthy joined when the Crayon set's art shipped.
    // Ten Story run achievements joined with docs/story/README.md section 10.
    // Sixteen more joined for the Coach, 2v1, piece sets, the Scrapbook, Mastery, ranked, puzzles and replays.
    // Two capture streak cards joined (docs/design/tactical-nuke.md section 5).
    expect(ACHIEVEMENTS.length).toBe(105);
    expect(ACHIEVEMENTS.every(def => !def.comingSoon || LIVE_FEATURES[def.comingSoon])).toBe(true);
    expect(ACHIEVEMENTS.some(def => def.id === 'ach_instant_replay')).toBe(true);
    expect(ACHIEVEMENTS.some(def => def.id === 'ach_dynamic_duo')).toBe(true);
  });
});

describe('events outside a game', () => {
  it('remembers each replay or puzzle once, even across reloads', async () => {
    const { rememberOnce, recordLocalEvent } = await import('./achievements');
    const store = memory();
    expect(rememberOnce('k', 'a', store)).toEqual({ added: true, count: 1 });
    expect(rememberOnce('k', 'a', store)).toEqual({ added: false, count: 1 });
    expect(rememberOnce('k', 'b', store)).toEqual({ added: true, count: 2 });
    // A stat event with a value raises the stat to it; without one it adds one.
    expect(recordLocalEvent(emptyProgress(), 'puzzlesSolved', 4).progress.counters.puzzlesSolved).toBe(4);
    expect(recordLocalEvent(emptyProgress(), 'replaysWatched').progress.counters.replaysWatched).toBe(1);
  });
});

describe('solved puzzles for Next puzzle', () => {
  it('remembers any puzzle once, reads the built-in list too, and forgets a changed one', async () => {
    const { rememberPuzzleDone, readPuzzlesDone, forgetPuzzleDone, rememberOnce, PUZZLES_SOLVED_KEY } = await import('./achievements');
    const store = memory();
    rememberPuzzleDone('mine-1', store);
    rememberPuzzleDone('mine-1', store);
    // A built-in puzzle solved before this list existed, kept by the achievements.
    rememberOnce(`${PUZZLES_SOLVED_KEY}:guest`, 'starter-back-rank', store);
    expect([...readPuzzlesDone(store)].sort()).toEqual(['mine-1', 'starter-back-rank']);
    forgetPuzzleDone('mine-1', store);
    expect([...readPuzzlesDone(store)]).toEqual(['starter-back-rank']);
  });

  it('reads a damaged list as empty', async () => {
    const { readPuzzlesDone, PUZZLES_DONE_KEY } = await import('./achievements');
    const store = memory();
    store.setItem(`${PUZZLES_DONE_KEY}:guest`, '{not json');
    expect(readPuzzlesDone(store).size).toBe(0);
  });
});

