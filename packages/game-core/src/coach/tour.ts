/**
 * Screen lessons (docs/design/tutorial-coach.md section 4.3): the later lessons
 * about Mastery and Trinkets, Online and 2v1. They teach screens, not a board,
 * so each step shows a scripted copy of the screen and the player taps the
 * right thing on it. Nothing goes over the network and nothing is saved but
 * the lesson's tick.
 *
 * Plain data and pure functions, with no engine import, so the menu can read
 * them and the Godot port can use the same file.
 */
import type { CoachTrack } from './save';

/** Something on a scripted screen: a row, a button, a chip, a chat line. */
export interface SceneItem {
  /** Names it in `answer`, `points`, `hint` and `wrong`. */
  id: string;
  label: string;
  /** A smaller second line. */
  detail?: string;
  /** A short tag on the right ("Ranked", "Mastery 3"). */
  tag?: string;
  /** A progress bar from 0 to 1 (an XP bar, an HP bar). */
  bar?: number;
  /** A modifier card id whose icon shows on the left. */
  card?: string;
  /** How it looks: a list row (default), a button, a small chip, a slot, a chat line, or plain text. */
  look?: 'row' | 'button' | 'chip' | 'slot' | 'chat' | 'note';
  /** Who it belongs to, for colour: you, a friend, the other side. */
  side?: 'you' | 'friend' | 'them';
  /** What it shows once tapped right (a switch reads "On"). */
  tapped?: { label?: string; detail?: string; tag?: string };
}

/** How an item reads now: its tapped look once the player tapped it right. */
export function shownItem(item: SceneItem, run: TourRun): SceneItem {
  return run.tapped.includes(item.id) && item.tapped ? { ...item, ...item.tapped } : item;
}

/** A scripted copy of a screen. */
export interface Scene {
  /** The screen's title bar ("Scrapbook · Cards"). */
  title: string;
  /** Groups of items. Each group is a list, a row of chips, or a grid. */
  groups: { label?: string; layout?: 'list' | 'row' | 'grid'; items: SceneItem[] }[];
}

export interface TourStep {
  scene: Scene;
  /** What the coach says before the task. `{tap}` and `{hold}` read right on phones and desktops. */
  lines: string[];
  /** Items each line points at, by line. */
  points?: string[][];
  /** The goal, one line above the screen. */
  goalText: string;
  /** Items to tap, in order. */
  answer: string[];
  /** What happens after each right tap, by item: a scripted line ("Chick: gg"). */
  after?: Record<string, string>;
  /** Lines for particular wrong taps. */
  wrong?: Record<string, string>;
  /** The line for any other wrong tap. */
  wrongLine?: string;
  /** Said when the step is done. */
  praise?: string;
}

/** What opens a later lesson: a card at Mastery 3, the first visit to Online, the first visit to 2v1. */
export type LessonOpener = 'mastery3' | 'online' | 'team';
export const LESSON_OPENERS: readonly LessonOpener[] = ['mastery3', 'online', 'team'];

export interface ScreenLesson {
  id: string;
  track: CoachTrack | 'later';
  title: string;
  minutes: number;
  kind: 'screen';
  /** When the lesson opens (section 4.3). */
  opens: LessonOpener;
  /** Said when the lesson is done. */
  done: string;
  steps: TourStep[];
}

/** Where the player is in a step. */
export interface TourRun {
  /** Items tapped right so far, in order. */
  tapped: string[];
  wrongTries: number;
}

export function startTour(): TourRun {
  return { tapped: [], wrongTries: 0 };
}

export function tourDone(step: TourStep, run: TourRun): boolean {
  return run.tapped.length >= step.answer.length;
}

export type TapVerdict =
  | { kind: 'ok'; run: TourRun; done: boolean; line: string | null }
  | { kind: 'wrong'; run: TourRun; line: string }
  /** Already tapped, or not on the screen: nothing happens. */
  | { kind: 'ignore' };

const DEFAULT_WRONG = 'Not that one. Look again.';

function itemIds(step: TourStep): Set<string> {
  return new Set(step.scene.groups.flatMap(group => group.items.map(item => item.id)));
}

/** Judges one tap. The right item is the next one in `answer`. */
export function judgeTap(step: TourStep, run: TourRun, id: string): TapVerdict {
  if (tourDone(step, run) || !itemIds(step).has(id) || run.tapped.includes(id)) return { kind: 'ignore' };
  if (step.answer[run.tapped.length] !== id) {
    return { kind: 'wrong', run: { ...run, wrongTries: run.wrongTries + 1 }, line: step.wrong?.[id] ?? step.wrongLine ?? DEFAULT_WRONG };
  }
  const next = { ...run, tapped: [...run.tapped, id] };
  return { kind: 'ok', run: next, done: tourDone(step, next), line: step.after?.[id] ?? null };
}

/** The item ringed after two wrong tries, and the one Show me taps after three. */
export function tourHint(step: TourStep, run: TourRun): string | null {
  return tourDone(step, run) ? null : step.answer[run.tapped.length] ?? null;
}

/** The items the coach's line `line` points at. */
export function tourPoints(step: TourStep, line: number): string[] {
  return step.points?.[line] ?? [];
}

/** Has the player met the system that opens this lesson? */
export interface LessonOpenFacts {
  /** A card has reached Mastery 3. */
  mastery3: boolean;
  /** Screens visited, from the coach save (`met`). */
  met: readonly string[];
}

export function lessonOpen(opens: LessonOpener, facts: LessonOpenFacts): boolean {
  return opens === 'mastery3' ? facts.mastery3 || facts.met.includes('mastery3') : facts.met.includes(opens);
}
