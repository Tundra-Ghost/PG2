import { describe, expect, it } from 'vitest';
import lessonsJson from '../../data/coach-lessons.json';
import cardLessonsJson from '../../data/card-lessons.json';
import coachIndex from '../../data/coach-index.json';

describe('data/coach-index.json', () => {
  it('matches the lesson files (rebuild it with: pnpm --filter @pigeon-chess/game-core coach:index)', () => {
    type Lesson = { id: string; track: string; title: string; minutes: number; optional?: boolean; opens?: unknown };
    const lessons = (lessonsJson as { lessons: Lesson[] }).lessons.map(({ id, track, title, minutes, optional, opens }) => ({ id, track, title, minutes, ...(optional ? { optional } : {}), ...(opens ? { opens } : {}) }));
    const cards = (cardLessonsJson as { lessons: { card: string }[] }).lessons.map(lesson => lesson.card);
    expect(coachIndex.lessons).toEqual(lessons);
    expect(coachIndex.cards).toEqual(cards);
  });
});
