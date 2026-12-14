import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProfile, getProfileLevel, type LocalProfile } from './profile';
import { levelRaised, noteLevel, resetLevelMoment, ROOST_PULSE_KEY, takeRoostPulse } from './levelMoment';

/** A profile with this many quick-play wins (each game and win adds level XP). */
function withWins(wins: number): LocalProfile {
  const p = createProfile({ displayName: 'Tester' });
  return { ...p, stats: { modes: { ...p.stats.modes, quick: { ...p.stats.modes.quick, wins } } } };
}

/** The fewest wins that reach the next level from `wins`. */
function nextLevelWins(wins: number): number {
  const level = getProfileLevel(withWins(wins));
  let n = wins;
  while (getProfileLevel(withWins(n)) === level) n += 1;
  return n;
}

describe('the level-up moment', () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    resetLevelMoment();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('names the new level only when a match raised it', () => {
    const up = nextLevelWins(0);
    expect(levelRaised(withWins(up - 1), withWins(up))).toBe(getProfileLevel(withWins(up)));
    expect(levelRaised(withWins(up), withWins(up))).toBeNull();
    expect(levelRaised(null, withWins(up))).toBeNull();
  });

  it('asks the Roost for one pulse after a level-up, and only once', () => {
    const up = nextLevelWins(0);
    noteLevel('g1', withWins(up - 1), withWins(up));
    expect(store.get(ROOST_PULSE_KEY)).toBe(String(getProfileLevel(withWins(up))));
    expect(takeRoostPulse()).toBe(true);
    expect(takeRoostPulse()).toBe(false);
  });

  it('notes one match once: the same note again (a StrictMode re-run) asks for no second pulse', () => {
    const up = nextLevelWins(0);
    noteLevel('g3', withWins(up - 1), withWins(up));
    expect(takeRoostPulse()).toBe(true);
    noteLevel('g3', withWins(up - 1), withWins(up));
    expect(takeRoostPulse()).toBe(false);
  });

  it('asks for nothing when the level stayed the same', () => {
    noteLevel('g2', withWins(0), withWins(0));
    expect(takeRoostPulse()).toBe(false);
  });
});
