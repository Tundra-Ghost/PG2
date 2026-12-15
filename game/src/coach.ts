import {
  LESSON_SUMMARIES,
  cardsAtLevel,
  lessonOpen,
  markLesson,
  markMet,
  nextLesson,
  suggestedTrack,
  markNudge,
  migrateLegacyTutorial,
  setPlacement,
  skipTrack,
  type CoachNudge,
  type CoachPlacement,
  type CoachSave,
  type CoachTrack,
  type ListTrack,
  type LessonOpener,
  type LessonState,
  type LessonSummary,
  type ProgressionSave,
} from './gameCoreLite';

/**
 * The tutorial coach in the browser (docs/design/tutorial-coach.md). Its save
 * lives in the progression save (`save.coach`), so it syncs for accounts.
 * Every change goes through the progression's `update`.
 */
export type ProgressionUpdate = (change: (save: ProgressionSave) => ProgressionSave) => void;

/** Today's 9-step tour wrote this. Read once, to count old players' lessons (section 6.1). */
export const LEGACY_TUTORIAL_KEY = 'pg2-tutorial';

export function readLegacyTutorial(): string | null {
  try {
    return localStorage.getItem(LEGACY_TUTORIAL_KEY);
  } catch {
    return null;
  }
}

export interface CoachActions {
  place(placement: CoachPlacement): void;
  mark(id: string, state: LessonState): void;
  skipTrack(track: ListTrack): void;
  nudged(nudge: CoachNudge): void;
  handedOff(): void;
  /** The player met a system that opens a later lesson. */
  met(opener: LessonOpener): void;
}

export function coachActions(update: ProgressionUpdate): CoachActions {
  const coach = (change: (coach: CoachSave) => CoachSave) =>
    update(save => {
      const next = change(save.coach);
      return next === save.coach ? save : { ...save, coach: next };
    });
  return {
    place: placement => {
      markAsked();
      coach(save => setPlacement(save, placement));
    },
    mark: (id, state) => coach(save => markLesson(save, id, state)),
    skipTrack: track => coach(save => skipTrack(save, track)),
    nudged: nudge => coach(save => markNudge(save, nudge)),
    handedOff: () => coach(save => (save.handoff ? save : { ...save, handoff: true })),
    met: opener => coach(save => markMet(save, opener)),
  };
}

/** Old players: counts the old tour as lessons, so they are never asked the first question. */
export function migrateLegacy(update: ProgressionUpdate, legacy = readLegacyTutorial()): void {
  if (legacy === null) return;
  update(save => {
    const coach = migrateLegacyTutorial(save.coach, legacy);
    return coach === save.coach ? save : { ...save, coach };
  });
}

const ASKED_KEY = 'pg2-coach-asked';

/** This browser has shown the first question. A sign-out starts an empty guest save; it must not ask again. */
export function askedHere(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) !== null;
  } catch {
    return true;
  }
}

function markAsked(): void {
  try {
    localStorage.setItem(ASKED_KEY, '1');
  } catch {
    // Storage blocked: the account's save still holds the answer.
  }
}

/** The first-launch question shows to a player who has never answered it, here or on their account. */
export function needsPlacement(save: ProgressionSave, legacy = readLegacyTutorial(), asked = askedHere()): boolean {
  return save.coach.placement === null && legacy === null && !asked;
}

/**
 * The lesson the Coach opens straight away after the first question (first-time audit): a
 * player who does not know how the pieces move starts on the first Basics lesson, not the list.
 */
export function placementLesson(answer: 'yes' | 'little' | 'no' | 'skip'): string | null {
  return answer === 'no' ? 'B1' : null;
}

/**
 * The park's "New here?" sign on the Coach (first-time audit): shown until the first lesson is done
 * or the first match is finished, whichever comes first. Both stay true once true, so the sign never
 * comes back. `finishedAMatch` comes from the local profile and counts ended matches, not started ones;
 * the synced Mastery history covers a signed-in player on a new device.
 */
export function showNewHere(save: ProgressionSave, finishedAMatch: boolean): boolean {
  if (finishedAMatch || save.mastery.recentGames.length > 0) return false;
  return !Object.values(save.coach.lessons).some(lesson => lesson?.state === 'done');
}

/**
 * Whether the park shows the "New here?" sign right now: once the save has loaded, never while the
 * first-visit question is on screen (a "Later" answer clears it for the session), then showNewHere.
 */
export function newHereVisible(saveSettled: boolean, questionShowing: boolean, save: ProgressionSave, finishedAMatch: boolean): boolean {
  return saveSettled && !questionShowing && showNewHere(save, finishedAMatch);
}

const HANDOFF_KEY = 'pg2-coach-handoff-due';

/** A graduation finished and the hand-off has not played yet. Kept across a reload; shown on the menu. */
export function handoffDue(): boolean {
  try {
    return localStorage.getItem(HANDOFF_KEY) !== null;
  } catch {
    return false;
  }
}

export function setHandoffDue(due: boolean): void {
  try {
    if (due) localStorage.setItem(HANDOFF_KEY, '1');
    else localStorage.removeItem(HANDOFF_KEY);
  } catch {
    // Storage blocked: the hand-off plays this visit only.
  }
}

const MATCH_KEY = 'pg2-coach-match';

/**
 * The graduation match in play. Kept on the device, not just the tab, so a match left on the
 * Park and resumed later (even after the app was closed) still counts when it ends (#587).
 */
export function readCoachMatch(): { track: CoachTrack; gameId: string | null } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(MATCH_KEY) ?? sessionStorage.getItem(MATCH_KEY) ?? 'null') as { track?: unknown; gameId?: unknown } | null;
    if (!raw || (raw.track !== 'modifiers' && raw.track !== 'basics')) return null;
    return { track: raw.track, gameId: typeof raw.gameId === 'string' ? raw.gameId : null };
  } catch {
    return null;
  }
}

export function writeCoachMatch(match: { track: CoachTrack; gameId: string | null } | null): void {
  try {
    // The tab copy is from before #587: it goes either way.
    sessionStorage.removeItem(MATCH_KEY);
    if (match) localStorage.setItem(MATCH_KEY, JSON.stringify(match));
    else localStorage.removeItem(MATCH_KEY);
  } catch {
    // Storage blocked: leaving the match forgets the graduation.
  }
}

/**
 * The lesson a finished game completes: M10 or B10 when it is the graduation's own game, against
 * Chick, with enough moves to be a real game (the rule the rewards use, coach/rewards.ts).
 * Win, loss or draw all count. Null for any other game.
 */
export function graduationLesson(
  graduation: { track: CoachTrack; gameId: string | null } | null,
  game: { id: string; bot: string | null; myMoves: number },
  minMoves: number,
): 'M10' | 'B10' | null {
  if (!graduation || graduation.gameId !== game.id) return null;
  if (game.bot !== 'chick' || game.myMoves < minMoves) return null;
  return graduation.track === 'modifiers' ? 'M10' : 'B10';
}

/**
 * What the graduation does on a screen change (#587): tie itself to the draft's save or the
 * match's id when one opens, be forgotten when the player leaves before it has a game, or stay.
 * Once tied, it stays: leaving for the Park and resuming the same game still counts.
 */
export function graduationStep(
  graduation: { gameId: string | null } | null,
  screen: string,
  reloading: boolean,
  ids: { saveId: string | null; gameId: string | null },
): { tie: string } | 'forget' | 'stay' {
  if (!graduation || graduation.gameId !== null) return 'stay';
  const id = screen === 'draft' ? ids.saveId : screen === 'game' ? ids.gameId : null;
  if (id) return { tie: id };
  return coachMatchLeft(screen, reloading) ? 'forget' : 'stay';
}

/**
 * The graduation match is forgotten when the player leaves its path (the menu, another mode).
 * A reload opens the menu for a moment while the match comes back: that is not leaving (#565).
 */
export function coachMatchLeft(screen: string, reloading: boolean): boolean {
  return !reloading && !['draft', 'game', 'settings'].includes(screen);
}

const CAMEO_KEY = 'pg2-coach-cameo';

/** The Pigeon's Tower 1 cameo plays once, the first time he is met after the hand-off. */
export function cameoSeen(): boolean {
  try {
    return localStorage.getItem(CAMEO_KEY) !== null;
  } catch {
    return true;
  }
}

export function markCameoSeen(): void {
  try {
    localStorage.setItem(CAMEO_KEY, '1');
  } catch {
    // Storage blocked: the cameo may play again.
  }
}

/** A nudge's line and the lesson its Show me opens (section 4.4). */
export const NUDGES = {
  fog: { line: 'Fog is tricky. One minute?', lesson: 'M7' },
  check: { line: 'Stuck? There are three ways out.', lesson: 'B7' },
} as const;

/** The way back from a nudge's lesson to the draft or match it was shown in (#567). */
export function nudgeReturnLabels(from: 'draft' | 'game'): { label: string; short: string } {
  return from === 'draft' ? { label: 'Back to your draft', short: 'Your draft' } : { label: 'Back to your match', short: 'Your match' };
}

/** Nudges only happen in offline bot games: never online, ranked, timed or Story. */
export function nudgeAllowed(opts: { on: boolean; vsBot: boolean; story: boolean; timed: boolean; touring: boolean }): boolean {
  return opts.on && opts.vsBot && !opts.story && !opts.timed && !opts.touring;
}

const SEEN_KEY = 'pg2-coach-lessons-seen';

/**
 * The Park's Coach dot (section 5.3): lessons opened since the player last looked at the Coach.
 * A player who answered the first question here starts at none seen. Anyone else (an old player,
 * or an account on a new device) starts at `baseline` seen, so the dot only marks lessons opened
 * beyond it, such as a later lesson.
 */
export function coachLessonsNew(total: number, baseline = total): boolean {
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    if (seen === null) return (askedHere() && localStorage.getItem(LEGACY_TUTORIAL_KEY) === null) || total > baseline;
    return total > Number(seen);
  } catch {
    return false;
  }
}

export function markCoachLessonsSeen(total: number): void {
  try {
    localStorage.setItem(SEEN_KEY, String(total));
  } catch {
    // Storage blocked: no dot.
  }
}

/** Is this lesson open? Track lessons always are; a later lesson opens in play (section 4.3). */
export function lessonIsOpen(lesson: LessonSummary, save: ProgressionSave): boolean {
  if (!lesson.opens) return true;
  // A lesson already done or skipped stays open, so it can be replayed.
  if (save.coach.lessons[lesson.id]) return true;
  return lessonOpen(lesson.opens, { mastery3: cardsAtLevel(save.mastery, 3).length > 0, met: save.coach.met });
}

/** Lessons the player can open now. The Park dot counts these. */
export function openLessons(save: ProgressionSave): LessonSummary[] {
  return LESSON_SUMMARIES.filter(lesson => lessonIsOpen(lesson, save));
}

/** A later lesson that is open and not yet done or skipped. */
export function laterLessonWaiting(save: ProgressionSave): boolean {
  return LESSON_SUMMARIES.some(lesson => lesson.opens && !save.coach.lessons[lesson.id] && lessonIsOpen(lesson, save));
}

/**
 * Does the Coach on the Park show a dot? When lessons opened since the last look, and one of them
 * is waiting: the next lesson of the suggested track (unless the player said Skip), or an open
 * later lesson (design section 4.3, whatever the first answer was).
 */
export function coachDot(save: ProgressionSave): boolean {
  const trackLessons = LESSON_SUMMARIES.filter(lesson => !lesson.opens).length;
  if (!coachLessonsNew(openLessons(save).length, trackLessons)) return false;
  const trackWaiting =
    save.coach.placement !== 'skip' && (nextLesson(save.coach, suggestedTrack(save.coach)) !== null || nextLesson(save.coach, 'tactics') !== null);
  return trackWaiting || laterLessonWaiting(save);
}
