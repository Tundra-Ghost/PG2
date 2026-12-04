import { describe, expect, it } from 'vitest';
import { emptyProgression } from './gameCoreLite';
import { coachActions, migrateLegacy, needsPlacement, nudgeAllowed, type ProgressionUpdate } from './coach';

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
