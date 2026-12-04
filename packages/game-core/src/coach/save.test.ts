import { describe, expect, it } from 'vitest';
import { emptyProgression, mergeProgression, normalizeProgression } from '../collection/save';
import {
  emptyCoach,
  markLesson,
  markNudge,
  mergeCoach,
  migrateLegacyTutorial,
  nextLesson,
  normalizeCoach,
  setPlacement,
  skipTrack,
  suggestedTrack,
} from './save';
import { coachGraduationRewards } from './rewards';
import type { GameFacts } from '../achievements/facts';

const NOW = '2026-12-04T10:00:00.000Z';

describe('coach save', () => {
  it('keeps only known lessons, states and nudges', () => {
    const save = normalizeCoach({
      placement: 'yes',
      placedAt: '2026-12-01',
      lessons: { M1: { state: 'done', at: '2026-12-02' }, M99: { state: 'done' }, M2: { state: 'meh' }, M3: { state: 'skipped', at: 'nope' } },
      nudges: ['fog', 'party', 'fog'],
      handoff: 'yes',
      met: ['online', 'moon', 'online'],
    });
    expect(save).toEqual({
      placement: 'yes',
      placedAt: '2026-12-01',
      lessons: { M1: { state: 'done', at: '2026-12-02' }, M3: { state: 'skipped', at: new Date().toISOString().slice(0, 10) } },
      nudges: ['fog'],
      handoff: false,
      met: ['online'],
    });
    expect(normalizeCoach('junk')).toEqual(emptyCoach());
    // A date in the future (a wrong clock) is capped at today.
    const future = normalizeCoach({ placement: 'no', placedAt: '2099-01-01' });
    expect(future.placedAt! <= new Date().toISOString().slice(0, 10)).toBe(true);
  });

  it('is part of the progression save, and survives an untrusted copy', () => {
    const coach = setPlacement(markLesson(emptyCoach(), 'M1', 'done', NOW), 'little', NOW);
    const read = normalizeProgression({ ...emptyProgression(), coach }, { trusted: false });
    expect(read.coach).toEqual(coach);
    // A save from before the coach reads as an empty coach.
    expect(normalizeProgression({ found: {} }).coach).toEqual(emptyCoach());
  });

  it('merges: better state wins, newer placement wins, nudges join, handoff sticks', () => {
    const guest = { placement: 'no' as const, placedAt: '2026-12-03', lessons: { M1: { state: 'done' as const, at: '2026-12-03' }, M2: { state: 'skipped' as const, at: '2026-12-03' } }, nudges: ['check' as const], handoff: false, met: ['team' as const] };
    const account = { placement: 'yes' as const, placedAt: '2026-12-01', lessons: { M1: { state: 'skipped' as const, at: '2026-12-01' }, M2: { state: 'done' as const, at: '2026-12-02' } }, nudges: ['fog' as const], handoff: true, met: ['online' as const] };
    const merged = mergeCoach(account, guest);
    expect(merged.placement).toBe('no');
    expect(merged.lessons.M1).toEqual({ state: 'done', at: '2026-12-03' });
    expect(merged.lessons.M2).toEqual({ state: 'done', at: '2026-12-02' });
    expect(merged.nudges).toEqual(['fog', 'check']);
    expect(merged.handoff).toBe(true);
    expect(merged.met).toEqual(['online', 'team']);
    // Through the progression merge too.
    const joined = mergeProgression({ ...emptyProgression(), coach: account }, { ...emptyProgression(), coach: guest });
    expect(joined.coach).toEqual(merged);
    // An unanswered question never replaces an answer.
    expect(mergeCoach(account, emptyCoach()).placement).toBe('yes');
  });

  it('never turns a done lesson into skipped', () => {
    const done = markLesson(emptyCoach(), 'M3', 'done', NOW);
    expect(markLesson(done, 'M3', 'skipped', NOW)).toBe(done);
    expect(markLesson(done, 'M77', 'done', NOW)).toBe(done);
  });

  it('skip track marks only the open lessons', () => {
    const save = skipTrack(markLesson(emptyCoach(), 'M1', 'done', NOW), 'modifiers', NOW);
    expect(save.lessons.M1.state).toBe('done');
    expect(save.lessons.M10.state).toBe('skipped');
    expect(nextLesson(save, 'modifiers')).toBeNull();
  });

  it('Continue starts the first open lesson', () => {
    expect(nextLesson(emptyCoach(), 'modifiers')?.id).toBe('M1');
    expect(nextLesson(markLesson(emptyCoach(), 'M1', 'skipped', NOW), 'modifiers')?.id).toBe('M2');
    expect(markNudge(markNudge(emptyCoach(), 'fog'), 'fog').nudges).toEqual(['fog']);
  });

  it('suggests a track from the answer', () => {
    expect(suggestedTrack(setPlacement(emptyCoach(), 'yes', NOW))).toBe('modifiers');
    expect(suggestedTrack(setPlacement(emptyCoach(), 'no', NOW))).toBe('basics');
    expect(suggestedTrack(setPlacement(emptyCoach(), 'little', NOW))).toBe('basics');
  });

  it('migrates pg2-tutorial: done counts M2, M9, M10 as done; skipped as skipped; the question is not asked', () => {
    const done = migrateLegacyTutorial(emptyCoach(), 'done', NOW);
    expect(done.placement).toBe('yes');
    expect(Object.keys(done.lessons).sort()).toEqual(['M10', 'M2', 'M9']);
    expect(done.lessons.M9.state).toBe('done');
    const skipped = migrateLegacyTutorial(emptyCoach(), 'skipped', NOW);
    expect(skipped.placement).not.toBeNull();
    expect(skipped.lessons.M2.state).toBe('skipped');
    // A new player, or one already placed, is left alone.
    expect(migrateLegacyTutorial(emptyCoach(), null, NOW)).toEqual(emptyCoach());
    const placed = setPlacement(emptyCoach(), 'no', NOW);
    expect(migrateLegacyTutorial(placed, 'done', NOW)).toBe(placed);
  });
});

describe('coach rewards', () => {
  const facts: GameFacts = {
    gameId: 'g', opponent: 'bot', matchMode: 'quick', ranked: false, bot: 'chick', friendChallenge: false,
    result: 'loss', ending: 'checkmate', drawReason: null, myMoves: 20, piecesLost: 3, maxDeficit: 2, enPassant: 0,
    promotions: [], piecesLeft: 5, modifiers: ['MOD-C013'], drafted: ['MOD-C013'], draftCost: 2, usedRandom: false,
    fog: false, cursed: false, timeControl: 'untimed', clockLeftMs: null,
  };

  it('a finished graduation match vs Chick gives the title and that track whistle, win or lose', () => {
    expect(coachGraduationRewards({ ...facts, coachTrack: 'modifiers' })).toEqual(['title:graduate', 'frame:graduate', 'avatar:park_whistle']);
    expect(coachGraduationRewards({ ...facts, coachTrack: 'basics', modifiers: [], drafted: null })).toEqual(['title:graduate', 'frame:graduate', 'avatar:tin_whistle']);
  });

  it('nothing for other games', () => {
    expect(coachGraduationRewards(facts)).toEqual([]);
    expect(coachGraduationRewards({ ...facts, coachTrack: 'modifiers', bot: 'pigeon' })).toEqual([]);
    expect(coachGraduationRewards({ ...facts, coachTrack: 'modifiers', ending: 'abandoned' })).toEqual([]);
    expect(coachGraduationRewards({ ...facts, coachTrack: 'modifiers', myMoves: 2 })).toEqual([]);
    expect(coachGraduationRewards({ ...facts, coachTrack: 'modifiers', drafted: null })).toEqual([]);
    expect(coachGraduationRewards({ ...facts, coachTrack: 'basics' })).toEqual([]);
    expect(coachGraduationRewards({ ...facts, coachTrack: 'modifiers', opponent: 'online' })).toEqual([]);
  });
});
