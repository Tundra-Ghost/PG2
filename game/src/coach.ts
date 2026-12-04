import {
  markLesson,
  markNudge,
  migrateLegacyTutorial,
  setPlacement,
  skipTrack,
  type CoachNudge,
  type CoachPlacement,
  type CoachSave,
  type CoachTrack,
  type LessonState,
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
  skipTrack(track: CoachTrack): void;
  nudged(nudge: CoachNudge): void;
  handedOff(): void;
}

export function coachActions(update: ProgressionUpdate): CoachActions {
  const coach = (change: (coach: CoachSave) => CoachSave) =>
    update(save => {
      const next = change(save.coach);
      return next === save.coach ? save : { ...save, coach: next };
    });
  return {
    place: placement => coach(save => setPlacement(save, placement)),
    mark: (id, state) => coach(save => markLesson(save, id, state)),
    skipTrack: track => coach(save => skipTrack(save, track)),
    nudged: nudge => coach(save => markNudge(save, nudge)),
    handedOff: () => coach(save => (save.handoff ? save : { ...save, handoff: true })),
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

/** The first-launch question shows to a player who has never answered it. */
export function needsPlacement(save: ProgressionSave, legacy = readLegacyTutorial()): boolean {
  return save.coach.placement === null && legacy === null;
}
