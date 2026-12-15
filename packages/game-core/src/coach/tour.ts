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

/**
 * A real 2v1 board shown with a step (L3), so the lesson shows the armies, not
 * just chips. Built by `buildTourBoard` (tourBoard.ts) from the 2v1 start.
 */
export interface TourBoard {
  /** Ranks that differ from the 2v1 start, by rank number: 12 letters, a to l. Upper case is the bot, '.' is empty. */
  rows?: Record<string, string>;
  /** Friends' pieces that sit on the other friend's files: square to seat. Others take the seat of their file. */
  seats?: Record<string, 'A' | 'B'>;
  /** Moves played from that position, in lesson notation ("c2c4"), so the board shows the last move and whose turn it is. */
  moves?: string[];
  /** Friends who are out: their pieces are frozen. */
  out?: ('A' | 'B')[];
  /** Cards each seat drafted. */
  cards?: { id: string; seat: 'A' | 'B' | 'bot' }[];
  /** What the board shows, for screen readers. */
  label?: string;
  /** Squares an item lights on the board while it is pointed at, hinted or just tapped: "e4", or "a1:f2" for a box. */
  marks?: Record<string, string[]>;
}

export interface TourStep {
  scene: Scene;
  /** A real board shown above the screen. */
  board?: TourBoard;
  /** What the coach says before the task. `{tap}` and `{hold}` read right on phones and desktops. */
  lines: string[];
  /** Items each line points at, by line. */
  points?: string[][];
  /** The goal, one line above the screen. */
  goalText: string;
  /** What the Coach says once Start is tapped (see taskLine). Defaults to the last talk line. */
  task?: string;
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
  track: 'later';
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

const FILES = 'abcdefghijkl';

/** "e4" stays "e4"; "a1:f2" is every square of that box. Anything else is dropped. */
export function expandSquares(specs: readonly string[]): string[] {
  const out: string[] = [];
  for (const spec of specs) {
    const box = /^([a-l])([1-8]):([a-l])([1-8])$/.exec(spec);
    if (box) {
      const [f1, f2] = [FILES.indexOf(box[1]), FILES.indexOf(box[3])].sort((x, y) => x - y);
      const [r1, r2] = [Number(box[2]), Number(box[4])].sort((x, y) => x - y);
      for (let r = r1; r <= r2; r++) for (let f = f1; f <= f2; f++) out.push(`${FILES[f]}${r}`);
    } else if (/^[a-l][1-8]$/.test(spec)) out.push(spec);
  }
  return [...new Set(out)];
}

/** The board squares lit for these items (the ones pointed at, hinted or just tapped). */
export function tourBoardMarks(step: TourStep, items: readonly (string | null)[]): string[] {
  const marks = step.board?.marks ?? {};
  return expandSquares(items.flatMap(id => (id ? marks[id] ?? [] : [])));
}
