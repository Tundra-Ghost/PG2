import { describe, expect, it } from 'vitest';
import { emptyProgression } from './gameCoreLite';
import { coachActions, nudgeReturnLabels, coachMatchLeft, migrateLegacy, needsPlacement, nudgeAllowed, type ProgressionUpdate } from './coach';

function harness() {
  let save = emptyProgression();
  const update: ProgressionUpdate = change => {
    save = change(save);
  };
  return { update, get: () => save };
}

describe('coach in the browser', () => {
  it('asks a new player once; an answer or the old tour stops it', () => {
    const h = harness();
    expect(needsPlacement(h.get(), null, false)).toBe(true);
    expect(needsPlacement(h.get(), 'skipped', false)).toBe(false);
    coachActions(h.update).place('skip');
    expect(needsPlacement(h.get(), null, false)).toBe(false);
  });

  it('counts the old tour as lessons', () => {
    const h = harness();
    migrateLegacy(h.update, 'done');
    expect(h.get().coach.lessons.M9.state).toBe('done');
    // Nothing to read: no change at all.
    const before = h.get();
    migrateLegacy(h.update, null);
    expect(h.get()).toBe(before);
  });

  it('marks lessons, nudges and the hand-off', () => {
    const h = harness();
    const actions = coachActions(h.update);
    actions.mark('M1', 'done');
    actions.nudged('fog');
    actions.handedOff();
    expect(h.get().coach.lessons.M1.state).toBe('done');
    expect(h.get().coach.nudges).toEqual(['fog']);
    expect(h.get().coach.handoff).toBe(true);
  });

  it('nudges only in offline, untimed bot games outside Story and the tour, with the setting on', () => {
    const base = { on: true, vsBot: true, story: false, timed: false, touring: false };
    expect(nudgeAllowed(base)).toBe(true);
    expect(nudgeAllowed({ ...base, on: false })).toBe(false);
    expect(nudgeAllowed({ ...base, vsBot: false })).toBe(false);
    expect(nudgeAllowed({ ...base, story: true })).toBe(false);
    expect(nudgeAllowed({ ...base, timed: true })).toBe(false);
    expect(nudgeAllowed({ ...base, touring: true })).toBe(false);
  });
});

describe('the Coach dot on the Park', () => {
  it('shows for a new player until the Coach is opened, never for an old player, and again for new lessons', async () => {
    const { vi } = await import('vitest');
    const map = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) });
    const { coachLessonsNew, markCoachLessonsSeen } = await import('./coach');
    // An old player: the old tour was seen, the question never asked.
    map.set('pg2-tutorial', 'done');
    expect(coachLessonsNew(20)).toBe(false);
    map.clear();
    // A new player who answered the question.
    map.set('pg2-coach-asked', '1');
    expect(coachLessonsNew(20)).toBe(true);
    markCoachLessonsSeen(20);
    expect(coachLessonsNew(20)).toBe(false);
    expect(coachLessonsNew(23)).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('the way back from a nudge lesson (#567)', () => {
  it('names the draft or the match the nudge was shown in', () => {
    expect(nudgeReturnLabels('draft')).toEqual({ label: 'Back to your draft', short: 'Your draft' });
    expect(nudgeReturnLabels('game')).toEqual({ label: 'Back to your match', short: 'Your match' });
  });
});

describe('the graduation match across a reload (#565)', () => {
  it('is kept on its path and while a reload brings the match back', () => {
    expect(coachMatchLeft('game', false)).toBe(false);
    expect(coachMatchLeft('draft', false)).toBe(false);
    expect(coachMatchLeft('settings', false)).toBe(false);
    expect(coachMatchLeft('menu', true)).toBe(false);
  });

  it('is forgotten when the player leaves for the menu or another mode', () => {
    expect(coachMatchLeft('menu', false)).toBe(true);
    expect(coachMatchLeft('story', false)).toBe(true);
  });
});
