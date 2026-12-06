import lessonsJson from '../../data/coach-lessons.json';
import cardLessonsJson from '../../data/card-lessons.json';
import { LESSON_OPENERS, type LessonOpener } from './tour';

/**
 * The tutorial coach's save (docs/design/tutorial-coach.md section 6). It lives
 * in `ProgressionSave.coach`, so it syncs for accounts. Plain JSON, so the Godot
 * client can read it unchanged.
 *
 * This file only knows lesson ids and tracks, never the engine, so the menu can
 * read it without loading the game.
 */

export type CoachTrack = 'basics' | 'modifiers';
export const COACH_TRACKS: readonly CoachTrack[] = ['modifiers', 'basics'];

/** The answer to "Do you know chess?". `skip` keeps the coach on the Park map. */
export type CoachPlacement = 'yes' | 'little' | 'no' | 'skip';
const PLACEMENTS: readonly CoachPlacement[] = ['yes', 'little', 'no', 'skip'];

export type LessonState = 'done' | 'skipped';

export interface LessonMark {
  state: LessonState;
  /** ISO date (yyyy-mm-dd) the state was reached. */
  at: string;
}

/** One-time nudges during offline bot games (section 4.4). */
export const COACH_NUDGES = ['fog', 'check'] as const;
export type CoachNudge = (typeof COACH_NUDGES)[number];

export interface CoachSave {
  /** Null until the first-launch question was answered (or skipped). */
  placement: CoachPlacement | null;
  /** When `placement` was set, so the newer answer wins a merge. */
  placedAt?: string;
  lessons: Record<string, LessonMark>;
  /** Nudges already shown. */
  nudges: CoachNudge[];
  /** The hand-off to Story Tower 1 has played. */
  handoff: boolean;
  /** Systems the player has met, which open the later lessons (section 4.3). */
  met: LessonOpener[];
}

/** Tracks shown as a lesson list with Continue. Tactics has no graduation match. */
export type ListTrack = CoachTrack | 'tactics';

/** Lessons for the list tracks, and the later lessons that open in play. */
export type LessonTrack = ListTrack | 'later';

/** Lesson ids, tracks and lengths, read from the lesson file. */
export interface LessonSummary {
  id: string;
  track: LessonTrack;
  title: string;
  minutes: number;
  /** "for later" lessons are offered but never needed. */
  optional?: boolean;
  /** A later lesson: what opens it. */
  opens?: LessonOpener;
}

export const LESSON_SUMMARIES: readonly LessonSummary[] = (
  lessonsJson as { lessons: { id: string; track: LessonTrack; title: string; minutes: number; optional?: boolean; opens?: LessonOpener }[] }
).lessons.map(({ id, track, title, minutes, optional, opens }) => ({ id, track, title, minutes, ...(optional ? { optional } : {}), ...(opens ? { opens } : {}) }));

/** Track and later lessons, and the Modifiers section's card lessons (keyed by card id). */
const LESSON_IDS = new Set([...LESSON_SUMMARIES.map(lesson => lesson.id), ...(cardLessonsJson as { lessons: { card: string }[] }).lessons.map(lesson => lesson.card)]);

export function lessonsOf(track: LessonTrack): LessonSummary[] {
  return LESSON_SUMMARIES.filter(lesson => lesson.track === track);
}

/** The lesson that ends each track with a real match against Chick. */
export const GRADUATION: Readonly<Record<CoachTrack, string>> = { modifiers: 'M10', basics: 'B10' };

export function emptyCoach(): CoachSave {
  return { placement: null, lessons: {}, nudges: [], handoff: false, met: [] };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A real date, never later than today (a device with a wrong clock must not win every merge). */
function cleanDay(value: unknown, now = new Date().toISOString()): string | null {
  if (typeof value !== 'string' || value.length > 40) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return new Date(Math.min(time, Date.parse(now))).toISOString().slice(0, 10);
}

/** Keeps only known lessons, states and nudges. Never throws. */
export function normalizeCoach(raw: unknown): CoachSave {
  const save = emptyCoach();
  if (!isRecord(raw)) return save;
  if (PLACEMENTS.includes(raw.placement as CoachPlacement)) save.placement = raw.placement as CoachPlacement;
  const placedAt = cleanDay(raw.placedAt);
  if (save.placement && placedAt) save.placedAt = placedAt;
  if (isRecord(raw.lessons)) {
    for (const [id, mark] of Object.entries(raw.lessons)) {
      if (!LESSON_IDS.has(id) || !isRecord(mark)) continue;
      if (mark.state !== 'done' && mark.state !== 'skipped') continue;
      save.lessons[id] = { state: mark.state, at: cleanDay(mark.at) ?? new Date().toISOString().slice(0, 10) };
    }
  }
  if (Array.isArray(raw.nudges)) {
    save.nudges = COACH_NUDGES.filter(nudge => (raw.nudges as unknown[]).includes(nudge));
  }
  save.handoff = raw.handoff === true;
  if (Array.isArray(raw.met)) save.met = LESSON_OPENERS.filter(opener => (raw.met as unknown[]).includes(opener));
  return save;
}

const RANK: Record<LessonState, number> = { done: 2, skipped: 1 };

/**
 * Joins two coach saves (a guest's into an account). Each lesson keeps the
 * better state (done beats skipped) with that state's date; the newer
 * placement wins; nudges join; handoff is true if either is.
 */
export function mergeCoach(base: CoachSave, incoming: CoachSave): CoachSave {
  const lessons: Record<string, LessonMark> = { ...base.lessons };
  for (const [id, mark] of Object.entries(incoming.lessons)) {
    const have = lessons[id];
    if (!have || RANK[mark.state] > RANK[have.state] || (mark.state === have.state && mark.at < have.at)) lessons[id] = mark;
  }
  const incomingNewer = incoming.placement !== null && (base.placement === null || (incoming.placedAt ?? '') > (base.placedAt ?? ''));
  const placed = incomingNewer ? incoming : base;
  const merged: CoachSave = {
    placement: placed.placement,
    lessons,
    nudges: COACH_NUDGES.filter(nudge => base.nudges.includes(nudge) || incoming.nudges.includes(nudge)),
    handoff: base.handoff || incoming.handoff,
    met: LESSON_OPENERS.filter(opener => base.met.includes(opener) || incoming.met.includes(opener)),
  };
  if (placed.placedAt) merged.placedAt = placed.placedAt;
  return merged;
}

function today(now: string): string {
  return now.slice(0, 10);
}

/** Marks a lesson. A done lesson is never downgraded to skipped. */
export function markLesson(save: CoachSave, id: string, state: LessonState, now = new Date().toISOString()): CoachSave {
  if (!LESSON_IDS.has(id)) return save;
  const have = save.lessons[id];
  if (have && (have.state === 'done' || have.state === state)) return save;
  return { ...save, lessons: { ...save.lessons, [id]: { state, at: today(now) } } };
}

/** Skip track: every lesson of the track not yet done or skipped is marked skipped. */
export function skipTrack(save: CoachSave, track: ListTrack, now = new Date().toISOString()): CoachSave {
  let next = save;
  for (const lesson of lessonsOf(track)) if (!next.lessons[lesson.id]) next = markLesson(next, lesson.id, 'skipped', now);
  return next;
}

export function setPlacement(save: CoachSave, placement: CoachPlacement, now = new Date().toISOString()): CoachSave {
  return { ...save, placement, placedAt: today(now) };
}

/** The player met a system that opens a later lesson (a first visit to Online or 2v1, a card at Mastery 3). */
export function markMet(save: CoachSave, opener: LessonOpener): CoachSave {
  return save.met.includes(opener) ? save : { ...save, met: [...save.met, opener] };
}

export function markNudge(save: CoachSave, nudge: CoachNudge): CoachSave {
  return save.nudges.includes(nudge) ? save : { ...save, nudges: [...save.nudges, nudge] };
}

/**
 * The next lesson for the Continue button: the first in the track not done or
 * skipped. "A little" starts Chess Basics at B7 (earlier lessons are optional).
 * Null when the whole track is through.
 */
export function nextLesson(save: CoachSave, track: ListTrack): LessonSummary | null {
  const list = lessonsOf(track);
  const from = track === 'basics' && save.placement === 'little' ? list.findIndex(lesson => lesson.id === 'B7') : 0;
  return list.slice(Math.max(0, from)).find(lesson => !save.lessons[lesson.id] && !lesson.optional) ?? null;
}

/** The track the coach suggests from the placement answer. */
export function suggestedTrack(save: CoachSave): CoachTrack {
  return save.placement === 'little' || save.placement === 'no' ? 'basics' : 'modifiers';
}

/** Lessons of today's 9-step tour: the draft, the match screen and the Chick match. */
const LEGACY_LESSONS = ['M2', 'M9', 'M10'];

/**
 * Old players (section 6.1): `pg2-tutorial` "done" counts M2, M9 and M10 as done,
 * "skipped" as skipped. Either way the first-launch question is not asked.
 * Only runs on a save that has no placement yet.
 */
export function migrateLegacyTutorial(save: CoachSave, legacy: string | null, now = new Date().toISOString()): CoachSave {
  if (save.placement !== null || (legacy !== 'done' && legacy !== 'skipped')) return save;
  let next: CoachSave = { ...save, placement: 'yes', placedAt: today(now) };
  for (const id of LEGACY_LESSONS) next = markLesson(next, id, legacy, now);
  return next;
}
