/**
 * The Coach's Modifiers section: one short lesson per card. Each card's
 * lesson is plain data in `data/card-lessons.json` (a board, the coach's lines,
 * the goal and the solution), played by the same runner as the board lessons
 * (lesson.ts). A new card only needs a spec there; the tests check every built
 * card has one and that each solution works in the engine.
 *
 * No engine import, so the menu can list the lessons.
 */
import cardLessonsJson from '../../data/card-lessons.json';
import { ALL_MODIFIERS } from '../modifiers/data';
import type { BoardLesson, LessonStage } from './lesson';

export interface CardLessonSpec {
  /** The card's id. The lesson's id and its save key are the same. */
  card: string;
  /**
   * The card's rules version this lesson was written for (engine/rulesVersions.ts).
   * Missing: 1. A test fails when the card gets a newer version, so the lesson
   * is read again and this is raised.
   */
  rules?: number;
  minutes?: number;
  /** One stage, sometimes two. Each stage has the card on. */
  stages: LessonStage[];
  /** Said when the lesson is done. */
  done: string;
}

/** In the order lessons were written: the most drafted cards first. */
export const CARD_LESSON_SPECS: readonly CardLessonSpec[] = (cardLessonsJson as unknown as { lessons: CardLessonSpec[] }).lessons;

/** Card ids that have a lesson. Also the save's known ids for them. */
export const CARD_LESSON_IDS: readonly string[] = CARD_LESSON_SPECS.map(spec => spec.card);

/** A card's lesson, ready for the board lesson runner. Its title is the card's name. */
export function cardLesson(cardId: string): BoardLesson | undefined {
  const spec = CARD_LESSON_SPECS.find(item => item.card === cardId);
  const card = ALL_MODIFIERS.find(item => item.id === cardId);
  if (!spec || !card) return undefined;
  return { id: spec.card, track: 'modifiers', title: card.name, minutes: spec.minutes ?? 1, kind: 'board', stages: spec.stages, done: spec.done };
}
