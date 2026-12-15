import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProfile, getProfileLevel, getProfileXp, levelUpNote, PROFILE_LEVEL_XP, TITLE_DEFINITIONS, type LocalProfile } from './profile';
import { levelNoteFor, levelRaised, noteLevel, resetLevelMoment, ROOST_PULSE_KEY, takeRoostPulse } from './levelMoment';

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

describe('the line under the level-up badge', () => {
  it('names the title a level opens, from the title table', () => {
    expect(levelUpNote(4, 3 * PROFILE_LEVEL_XP)).toBe('New title: Rooftop Rival');
    expect(levelUpNote(7, 6 * PROFILE_LEVEL_XP)).toBe('New title: Clocktower Keeper');
    expect(levelUpNote(10, 9 * PROFILE_LEVEL_XP)).toBe('New title: Skyline Tactician');
  });

  it('names the next level title otherwise', () => {
    expect(levelUpNote(2, PROFILE_LEVEL_XP)).toBe('Rooftop Rival title at Level 4');
    expect(levelUpNote(5, 4 * PROFILE_LEVEL_XP + 30)).toBe('Clocktower Keeper title at Level 7');
    expect(levelUpNote(9, 8 * PROFILE_LEVEL_XP)).toBe('Skyline Tactician title at Level 10');
  });

  it('names a title passed on the way when one match raises two levels', () => {
    expect(levelUpNote(5, 4 * PROFILE_LEVEL_XP, 3)).toBe('New title: Rooftop Rival');
    expect(levelUpNote(11, 10 * PROFILE_LEVEL_XP, 9)).toBe('New title: Skyline Tactician');
    expect(levelUpNote(6, 5 * PROFILE_LEVEL_XP, 4)).toBe('Clocktower Keeper title at Level 7');
  });

  it('shows the XP to the next level once no title is left', () => {
    expect(levelUpNote(11, 10 * PROFILE_LEVEL_XP + 60)).toBe(`60 / ${PROFILE_LEVEL_XP} XP to Level 12`);
  });

  it('agrees with every level title in the table', () => {
    for (const title of TITLE_DEFINITIONS) {
      if (title.unlock.type !== 'level') continue;
      expect(levelUpNote(title.unlock.level, 0)).toBe(`New title: ${title.name}`);
    }
  });
});

describe('the stored level-up note', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    resetLevelMoment();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the note for its match only, and updates it when more XP lands at the same level', () => {
    // Past the last level title, so the note is the XP line.
    const up = nextLevelWins(20);
    const before = withWins(up - 1);
    const after = withWins(up);
    noteLevel('m1', before, after);
    const level = getProfileLevel(after);
    expect(levelNoteFor('m1')).toBe(levelUpNote(level, getProfileXp(after), getProfileLevel(before)));
    expect(levelNoteFor('other')).toBeNull();
    // An achievement lands after the result: same level, more XP, a fresh note.
    const later = { ...after, unlockedAchievements: { ach_extra: '2026-12-15' } };
    noteLevel('m1', before, later);
    expect(getProfileLevel(later)).toBe(level);
    expect(levelNoteFor('m1')).not.toBe(levelUpNote(level, getProfileXp(after), getProfileLevel(before)));
    expect(levelNoteFor('m1')).toBe(levelUpNote(getProfileLevel(later), getProfileXp(later), getProfileLevel(before)));
  });
});
