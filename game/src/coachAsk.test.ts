import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyProgression, type ProgressionSave } from './gameCoreLite';
import { coachActions, handoffDue, needsPlacement, readCoachMatch, setHandoffDue, writeCoachMatch } from './coach';

describe('the first question is asked once per browser', () => {
  beforeEach(() => {
    const store = () => {
      const map = new Map<string, string>();
      return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
    };
    vi.stubGlobal('localStorage', store());
    vi.stubGlobal('sessionStorage', store());
  });

  it('a sign-out (a fresh, empty guest save) does not ask again', () => {
    let save: ProgressionSave = emptyProgression();
    expect(needsPlacement(save)).toBe(true);
    coachActions(change => {
      save = change(save);
    }).place('yes');
    expect(needsPlacement(save)).toBe(false);
    // Signed out: the guest copy starts empty.
    expect(needsPlacement(emptyProgression())).toBe(false);
  });

  it('keeps the hand-off and the graduation match across a reload', () => {
    setHandoffDue(true);
    expect(handoffDue()).toBe(true);
    setHandoffDue(false);
    expect(handoffDue()).toBe(false);
    writeCoachMatch({ track: 'modifiers', gameId: 'g1' });
    expect(readCoachMatch()).toEqual({ track: 'modifiers', gameId: 'g1' });
    writeCoachMatch(null);
    expect(readCoachMatch()).toBeNull();
  });
});

describe('the first question opens the right place (first-time audit)', () => {
  it('"No" opens the first Basics lesson directly; the other answers open the list or nothing', async () => {
    const { placementLesson } = await import('./coach');
    const { getLesson } = await import('@pigeon-chess/game-core');
    expect(placementLesson('no')).toBe('B1');
    expect(getLesson('B1')?.track).toBe('basics');
    expect(placementLesson('yes')).toBeNull();
    expect(placementLesson('little')).toBeNull();
    expect(placementLesson('skip')).toBeNull();
  });
});

describe('the "New here?" tag shows until the first lesson or match (first-time audit)', () => {
  it('a fresh save with no games shows it; a done lesson or a finished match hides it for good', async () => {
    const { showNewHere } = await import('./coach');
    const fresh = emptyProgression();
    expect(showNewHere(fresh, false)).toBe(true);
    expect(showNewHere(fresh, true)).toBe(false);
    const learned = { ...fresh, coach: { ...fresh.coach, lessons: { B1: { state: 'done' as const, at: '2026-12-15' } } } };
    expect(showNewHere(learned as ProgressionSave, false)).toBe(false);
    const skipped = { ...fresh, coach: { ...fresh.coach, lessons: { B1: { state: 'skipped' as const, at: '2026-12-15' } } } };
    expect(showNewHere(skipped as ProgressionSave, false)).toBe(true);
    // A signed-in player on a new device: no local stats, but the synced Mastery history has games.
    const veteran = { ...fresh, mastery: { ...fresh.mastery, recentGames: ['g1'] } };
    expect(showNewHere(veteran as ProgressionSave, false)).toBe(false);
  });

  it('a match that was started but not finished does not count', async () => {
    const { hasFinishedAMatch, ensureProfile } = await import('./profile');
    const profile = ensureProfile();
    profile.stats.modes.quick.gamesPlayed = 1;
    expect(hasFinishedAMatch(profile)).toBe(false);
    profile.stats.modes.quick.losses = 1;
    expect(hasFinishedAMatch(profile)).toBe(true);
  });
});

describe('when the park shows the "New here?" sign', () => {
  it('waits for the save, hides while the first question is up, and shows after "Later"', async () => {
    const { newHereVisible } = await import('./coach');
    const fresh = emptyProgression();
    expect(newHereVisible(false, false, fresh, false)).toBe(false);
    expect(newHereVisible(true, true, fresh, false)).toBe(false);
    // "Later" closes the question for the session: the sign shows.
    expect(newHereVisible(true, false, fresh, false)).toBe(true);
    expect(newHereVisible(true, false, fresh, true)).toBe(false);
  });
});
