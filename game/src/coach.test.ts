import { describe, expect, it, vi } from 'vitest';
import { emptyProgression } from './gameCoreLite';
import { coachActions, laterLessonWaiting, lessonIsOpen, openLessons, nudgeReturnLabels, coachMatchLeft, migrateLegacy, needsPlacement, nudgeAllowed, graduationLesson, graduationStep, readCoachMatch, writeCoachMatch, type ProgressionUpdate } from './coach';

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

describe('the graduation match is kept on the device (#587)', () => {
  function memoryStorage(): Storage {
    const data = new Map<string, string>();
    return {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, String(value)),
      removeItem: key => void data.delete(key),
      clear: () => data.clear(),
      key: i => [...data.keys()][i] ?? null,
      get length() {
        return data.size;
      },
    };
  }

  it('survives the tab closing, so a match resumed later still counts', () => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('sessionStorage', memoryStorage());
    try {
      writeCoachMatch({ track: 'basics', gameId: 'g1' });
      vi.stubGlobal('sessionStorage', memoryStorage());
      expect(readCoachMatch()).toEqual({ track: 'basics', gameId: 'g1' });
      writeCoachMatch(null);
      expect(readCoachMatch()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('still reads a graduation kept by the tab before this change', () => {
    const tab = memoryStorage();
    tab.setItem('pg2-coach-match', JSON.stringify({ track: 'modifiers', gameId: null }));
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('sessionStorage', tab);
    try {
      expect(readCoachMatch()).toEqual({ track: 'modifiers', gameId: null });
      writeCoachMatch({ track: 'modifiers', gameId: 'g2' });
      expect(tab.getItem('pg2-coach-match')).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('a won graduation completes the track (#587)', () => {
  it('a win in the graduation game marks M10 or B10 done', () => {
    // The graduation kept its game id while the player was on the Park.
    const kept = { track: 'basics' as const, gameId: 'g1' };
    expect(graduationLesson(kept, { id: 'g1', bot: 'chick', myMoves: 20 }, 5)).toBe('B10');
    expect(graduationLesson({ track: 'modifiers', gameId: 'g2' }, { id: 'g2', bot: 'chick', myMoves: 12 }, 5)).toBe('M10');
  });

  it('marks it done, which completes the track', () => {
    const h = harness();
    const lesson = graduationLesson({ track: 'basics', gameId: 'g1' }, { id: 'g1', bot: 'chick', myMoves: 9 }, 5);
    coachActions(h.update).mark(lesson!, 'done');
    expect(h.get().coach.lessons.B10?.state).toBe('done');
  });

  it('nothing for another game, another bot or a quick quit', () => {
    const g = { track: 'basics' as const, gameId: 'g1' };
    expect(graduationLesson(g, { id: 'other', bot: 'chick', myMoves: 20 }, 5)).toBeNull();
    expect(graduationLesson(g, { id: 'g1', bot: 'pigeon', myMoves: 20 }, 5)).toBeNull();
    expect(graduationLesson(g, { id: 'g1', bot: 'chick', myMoves: 4 }, 5)).toBeNull();
    expect(graduationLesson(null, { id: 'g1', bot: 'chick', myMoves: 20 }, 5)).toBeNull();
  });
});

describe('the graduation stays tied to its game (#587)', () => {
  const ids = { saveId: 'draft-1', gameId: null };

  it('ties to the draft when M10 opens it, and to the match when B10 starts', () => {
    expect(graduationStep({ gameId: null }, 'draft', false, ids)).toEqual({ tie: 'draft-1' });
    expect(graduationStep({ gameId: null }, 'game', false, { saveId: 'g1', gameId: 'g1' })).toEqual({ tie: 'g1' });
  });

  it('stays when the player leaves for the Park and resumes later', () => {
    const tied = { gameId: 'draft-1' };
    expect(graduationStep(tied, 'menu', false, ids)).toBe('stay');
    expect(graduationStep(tied, 'ongoing', false, ids)).toBe('stay');
    // Back to the draft list and a different draft: still tied to the first one.
    expect(graduationStep(tied, 'draft', false, { saveId: 'draft-2', gameId: null })).toBe('stay');
  });

  it('is forgotten when the player leaves before it has a game, but not during a reload', () => {
    expect(graduationStep({ gameId: null }, 'menu', false, { saveId: null, gameId: null })).toBe('forget');
    expect(graduationStep({ gameId: null }, 'menu', true, { saveId: null, gameId: null })).toBe('stay');
    expect(graduationStep(null, 'menu', false, ids)).toBe('stay');
  });

  it('opens a later lesson in play, and keeps it open once done or skipped', () => {
    const h = harness();
    const l1 = { id: 'L1', track: 'later' as const, title: 'Mastery and Trinkets', minutes: 2, opens: 'mastery3' as const };
    const base = openLessons(h.get()).length;
    expect(lessonIsOpen(l1, h.get())).toBe(false);
    expect(laterLessonWaiting(h.get())).toBe(false);
    // A card at Mastery 3 (45 XP) opens it.
    const mastered = { ...h.get(), mastery: { ...h.get().mastery, cards: { 'MOD-C013': { xp: 45, day: '2026-12-04', dayXp: 0 } } } };
    expect(lessonIsOpen(l1, mastered)).toBe(true);
    expect(openLessons(mastered).length).toBe(base + 1);
    expect(laterLessonWaiting(mastered)).toBe(true);
    // Skipped: still open to replay, no longer waiting.
    coachActions(h.update).mark('L1', 'skipped');
    expect(lessonIsOpen(l1, h.get())).toBe(true);
    expect(laterLessonWaiting(h.get())).toBe(false);
  });

  it('a first visit is saved through the actions', () => {
    const h = harness();
    coachActions(h.update).met('online');
    coachActions(h.update).met('online');
    expect(h.get().coach.met).toEqual(['online']);
  });
});

describe('the Coach dot and later lessons', () => {
  it('shows for an opened later lesson: old players, a new device, and Skip included', async () => {
    const { vi } = await import('vitest');
    const map = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) });
    const { coachDot, markCoachLessonsSeen, openLessons } = await import('./coach');
    // An old player who said Skip, with every track lesson waiting: no dot.
    map.set('pg2-tutorial', 'done');
    const base = emptyProgression();
    const skipped = { ...base, coach: { ...base.coach, placement: 'skip' as const } };
    expect(coachDot(skipped)).toBe(false);
    // A first visit to Online opens L2 (once it exists) or nothing; Mastery 3 opens L1: the dot shows.
    const mastered = { ...skipped, mastery: { ...skipped.mastery, cards: { 'MOD-C013': { xp: 45, day: '2026-12-04', dayXp: 0 } } } };
    expect(coachDot(mastered)).toBe(true);
    // Looking at the Coach clears it.
    markCoachLessonsSeen(openLessons(mastered).length);
    expect(coachDot(mastered)).toBe(false);
    vi.unstubAllGlobals();
  });
});

