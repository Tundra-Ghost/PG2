import { useSyncExternalStore } from 'react';
import { getProfileLevel, getProfileXp, levelUpNote, type LocalProfile } from './profile';

/**
 * The level-up moment: when a match result raises the player's level, the result card shows a
 * "Level 5!" badge (LevelBadge) and the Level chip on the Roost pulses once the next time it shows.
 */

/** The new level when recording a match raised it, else null. */
export function levelRaised(before: LocalProfile | null | undefined, after: LocalProfile): number | null {
  if (!before) return null;
  const was = getProfileLevel(before);
  const now = getProfileLevel(after);
  return now > was ? now : null;
}

/** Saved so the Roost's chip pulses once, even after a reload: the level it should pulse for. */
export const ROOST_PULSE_KEY = 'pg2-level-pulse';

let latest: { key: string; level: number; note: string } | null = null;
const listeners = new Set<() => void>();

/**
 * Called wherever a match is recorded on the profile (`key` names the match, as the result card
 * knows it). Notes a level-up for that match's card and for the Roost.
 */
export function noteLevel(key: string, before: LocalProfile | null | undefined, after: LocalProfile): void {
  const level = levelRaised(before, after);
  if (level === null) return;
  const note = levelUpNote(level, getProfileXp(after), before ? getProfileLevel(before) : level - 1);
  // Recording can run twice for one match (a React state update in StrictMode): the same note again changes nothing.
  // Achievement XP can land later at the same level: the XP line then updates.
  if (latest?.key === key && latest.level === level && latest.note === note) return;
  latest = { key, level, note };
  try {
    localStorage.setItem(ROOST_PULSE_KEY, String(level));
  } catch {
    // No storage: the card still shows it; the Roost just does not pulse.
  }
  // Later, never now: this can run inside a React state update (the online result), and telling the
  // result card then would update another component mid-render.
  queueMicrotask(() => {
    for (const listener of listeners) listener();
  });
}

/** The level this match (`key`) raised the player to, or null. */
export function useLevelUp(key: string | null | undefined): number | null {
  const snapshot = useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => latest,
    () => null,
  );
  return key && snapshot?.key === key ? snapshot.level : null;
}

/** The line under the badge for this match's level-up (profile.ts levelUpNote), or null. */
export function useLevelUpNote(key: string | null | undefined): string | null {
  const snapshot = useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => latest,
    () => null,
  );
  return key && snapshot?.key === key ? snapshot.note : null;
}

/** True once after a level-up: the Roost's chip pulses, then the flag is gone. */
export function takeRoostPulse(): boolean {
  try {
    const due = localStorage.getItem(ROOST_PULSE_KEY);
    if (due === null) return false;
    localStorage.removeItem(ROOST_PULSE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** The note stored for this match (`key`), as useLevelUpNote reads it. */
export function levelNoteFor(key: string): string | null {
  return latest?.key === key ? latest.note : null;
}

/** Tests only. */
export function resetLevelMoment(): void {
  latest = null;
}
