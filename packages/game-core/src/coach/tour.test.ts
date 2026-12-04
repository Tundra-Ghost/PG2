import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS } from '../modifiers/data';
import { COACH_LESSONS } from './lesson';
import { LESSON_SUMMARIES, emptyCoach, lessonsOf, markMet, mergeCoach, nextLesson } from './save';
import { judgeTap, lessonOpen, startTour, tourHint, tourPoints, type ScreenLesson, type TourRun, type TourStep } from './tour';

const screenLessons = COACH_LESSONS.filter((lesson): lesson is ScreenLesson => lesson.kind === 'screen');
const steps = screenLessons.flatMap(lesson => lesson.steps.map((step, i) => ({ name: `${lesson.id} step ${i + 1}`, step })));
const ids = (step: TourStep) => step.scene.groups.flatMap(group => group.items.map(item => item.id));

function solve(step: TourStep): TourRun {
  let run = startTour();
  step.answer.forEach((id, i) => {
    const verdict = judgeTap(step, run, id);
    expect(verdict.kind, id).toBe('ok');
    if (verdict.kind !== 'ok') return;
    expect(verdict.done).toBe(i === step.answer.length - 1);
    run = verdict.run;
  });
  return run;
}

describe('later lessons (screen lessons)', () => {
  it('are the later track, short, and each opens in play', () => {
    expect(screenLessons.length).toBeGreaterThan(0);
    for (const lesson of screenLessons) {
      expect(lesson.track, lesson.id).toBe('later');
      expect(lesson.steps.length, lesson.id).toBeGreaterThanOrEqual(3);
      expect(lesson.steps.length, lesson.id).toBeLessThanOrEqual(6);
      expect(['mastery3', 'online', 'team']).toContain(lesson.opens);
      expect(LESSON_SUMMARIES.find(summary => summary.id === lesson.id)?.opens).toBe(lesson.opens);
    }
    expect(lessonsOf('later').map(lesson => lesson.id)).toEqual(screenLessons.map(lesson => lesson.id));
  });

  it('never enter a track: Continue and Skip track ignore them', () => {
    expect(lessonsOf('modifiers').some(lesson => lesson.id.startsWith('L'))).toBe(false);
    expect(lessonsOf('basics').some(lesson => lesson.id.startsWith('L'))).toBe(false);
    expect(nextLesson(emptyCoach(), 'modifiers')?.id).toBe('M1');
  });

  it('name only items that are on the screen, and only built cards', () => {
    for (const { name, step } of steps) {
      const here = new Set(ids(step));
      expect(new Set(ids(step)).size, `${name}: unique ids`).toBe(ids(step).length);
      for (const id of step.answer) expect(here.has(id), `${name}: answer ${id}`).toBe(true);
      for (const id of (step.points ?? []).flat()) expect(here.has(id), `${name}: point ${id}`).toBe(true);
      // A wrong line may name a later answer tapped too early, never the first one.
      for (const id of Object.keys(step.wrong ?? {})) expect(here.has(id) && step.answer[0] !== id, `${name}: wrong ${id}`).toBe(true);
      for (const id of Object.keys(step.after ?? {})) expect(step.answer.includes(id), `${name}: after ${id}`).toBe(true);
      expect(step.points?.length ?? 0, `${name}: points by line`).toBeLessThanOrEqual(step.lines.length);
      for (const group of step.scene.groups) {
        for (const item of group.items) if (item.card) expect(ALL_MODIFIERS.some(card => card.id === item.card), item.card).toBe(true);
      }
    }
  });

  it('keeps coach lines short', () => {
    for (const { name, step } of steps) {
      expect(step.lines.length, name).toBeLessThanOrEqual(3);
      for (const line of [...step.lines, ...Object.values(step.wrong ?? {}), ...Object.values(step.after ?? {}), step.praise ?? '']) {
        expect(line.length, `${name}: ${line}`).toBeLessThanOrEqual(130);
      }
      expect(step.goalText.length, name).toBeLessThanOrEqual(64);
    }
  });

  it('every step is solved by its answer, in order', () => {
    for (const { step } of steps) expect(tourHint(step, solve(step))).toBeNull();
  });

  it('a wrong tap says why and counts toward the hint; the hint is the next right item', () => {
    for (const { name, step } of steps) {
      const wrongId = ids(step).find(id => !step.answer.includes(id));
      if (!wrongId) continue;
      let run = startTour();
      for (let i = 0; i < 2; i++) {
        const verdict = judgeTap(step, run, wrongId);
        expect(verdict.kind, name).toBe('wrong');
        if (verdict.kind !== 'wrong') return;
        expect(verdict.line, name).toBe(step.wrong?.[wrongId] ?? step.wrongLine ?? 'Not that one. Look again.');
        run = verdict.run;
      }
      expect(run.wrongTries).toBe(2);
      expect(run.tapped).toEqual([]);
      expect(tourHint(step, run)).toBe(step.answer[0]);
    }
  });

  it('taps out of order are wrong, and a tapped item or a done step ignores taps', () => {
    const step = steps.find(({ step }) => step.answer.length > 1)?.step;
    expect(step).toBeDefined();
    if (!step) return;
    expect(judgeTap(step, startTour(), step.answer[1]).kind).toBe('wrong');
    const first = judgeTap(step, startTour(), step.answer[0]);
    expect(first.kind).toBe('ok');
    if (first.kind !== 'ok') return;
    expect(judgeTap(step, first.run, step.answer[0]).kind).toBe('ignore');
    expect(judgeTap(step, solve(step), ids(step)[0]).kind).toBe('ignore');
    expect(judgeTap(step, startTour(), 'nothing-here').kind).toBe('ignore');
  });

  it('points by line', () => {
    const { step } = steps.find(({ step }) => (step.points?.[0] ?? []).length > 0)!;
    expect(tourPoints(step, 0)).toEqual(step.points![0]);
    expect(tourPoints(step, 99)).toEqual([]);
  });

  it('has no em dashes in player text', () => {
    expect(JSON.stringify(screenLessons)).not.toMatch(/—/);
  });
});

describe('opening the later lessons', () => {
  it('Mastery 3 opens L1; a first visit opens Online and 2v1', () => {
    expect(lessonOpen('mastery3', { mastery3: false, met: [] })).toBe(false);
    expect(lessonOpen('mastery3', { mastery3: true, met: [] })).toBe(true);
    expect(lessonOpen('online', { mastery3: true, met: [] })).toBe(false);
    expect(lessonOpen('online', { mastery3: false, met: ['online'] })).toBe(true);
    expect(lessonOpen('team', { mastery3: false, met: ['online'] })).toBe(false);
    expect(lessonOpen('team', { mastery3: false, met: ['team'] })).toBe(true);
  });

  it('a visit is saved once and survives a merge', () => {
    const once = markMet(emptyCoach(), 'online');
    expect(markMet(once, 'online')).toBe(once);
    expect(mergeCoach(emptyCoach(), markMet(emptyCoach(), 'team')).met).toEqual(['team']);
  });
});

describe('tapped items', () => {
  it('show their tapped look only once tapped right', async () => {
    const { shownItem } = await import('./tour');
    const item = { id: 'x', label: 'Upgraded Cards', tag: 'Off', tapped: { tag: 'On' } };
    expect(shownItem(item, startTour()).tag).toBe('Off');
    expect(shownItem(item, { tapped: ['x'], wrongTries: 0 }).tag).toBe('On');
  });
});

describe('a later answer tapped too early', () => {
  it('gets its own line', () => {
    const found = steps.flatMap(({ step }) => step.answer.slice(1).filter(id => step.wrong?.[id]).map(id => ({ step, id })))[0];
    expect(found).toBeDefined();
    if (!found) return;
    const verdict = judgeTap(found.step, startTour(), found.id);
    expect(verdict.kind === 'wrong' && verdict.line).toBe(found.step.wrong![found.id]);
  });
});
