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
