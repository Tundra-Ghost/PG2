import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProgressionSave } from './gameCoreLite';
import { LESSON_SUMMARIES } from './gameCoreLite';
import { lessonIsOpen } from './coach';
import { getUnlockedTitles, type LocalProfile } from './profile';
import { storyClearItems } from './progression';
import type { Screen } from './routes';
import {
  currentUnlocks,
  markPlaceSeen,
  noteUnlocks,
  readStoryUnlockInputs,
  readUnlockState,
  reseedUnlocks,
  unlockDots,
  unseenAt,
  writeUnlockState,
  type UnlockNotice,
  type UnlockPlace,
  type UnlockState,
} from './unlocks';

/** How long after the first settled look changes are still taken as data arriving, not unlocks. */
const QUIET_MS = 3000;

/** The screen each place is. Opening it clears that place's dots. */
export const PLACE_SCREEN: Record<UnlockPlace, Screen> = {
  profile: 'profile',
  skins: 'skins',
  scrapbook: 'scrapbook',
  story: 'story',
  coach: 'coach',
};

export interface UnlockNotices {
  /** The toast showing now, or null. */
  toast: UnlockNotice | null;
  /** The toast has gone: the next one. */
  dismiss: () => void;
  /** Places with a dot. */
  dots: ReadonlySet<UnlockPlace>;
  /** What was new when the player opened this place, for marks on the page and its items. */
  newHere: (place: UnlockPlace) => UnlockNotice[];
}

interface Inputs {
  /** Achievements unlocked, newest copy: the profile only catches up a render later. Titles read these too. */
  unlockedAchievements: Record<string, string>;
  /** Whose notices: the account id, or "guest". */
  owner: string;
  profile: LocalProfile;
  save: ProgressionSave;
  owned: Record<string, string>;
  /** The account's save has arrived (or there is none): before that, nothing is compared. */
  settled: boolean;
  /** The screen under Settings. */
  screen: Screen;
  /** Toasts wait while this is true: a match in play, another popup up. */
  hold: boolean;
}

/**
 * New-unlock toasts and dots (unlocks.ts). Watches the save; anything newly unlocked
 * gets a toast (a few at most at once) and a dot on the place it lives until that
 * place is opened.
 */
export function useUnlockNotices({ owner, unlockedAchievements, profile, save, owned, settled, screen, hold }: Inputs): UnlockNotices {
  const [state, setState] = useState<UnlockState | null>(() => readUnlockState(owner));
  const [queue, setQueue] = useState<UnlockNotice[]>([]);
  /** Marks shown on a place's items while it is open: what was new when it was opened. */
  const [opened, setOpened] = useState<{ place: UnlockPlace; keys: ReadonlySet<string> } | null>(null);

  const now = useMemo(() => {
    const ownedIds = Object.keys(owned);
    const withLatest = { ...profile, unlockedAchievements: { ...profile.unlockedAchievements, ...unlockedAchievements } };
    const titles = getUnlockedTitles(withLatest, new Set([...ownedIds, ...storyClearItems()])).map(title => ({
      id: title.id,
      name: title.name,
      starter: title.unlock.type === 'starter',
    }));
    return currentUnlocks({
      titles,
      owned: ownedIds,
      mastery: save.mastery,
      // The Story save changes during a run; it is read again when the screen changes.
      story: readStoryUnlockInputs(),
      laterLessons: LESSON_SUMMARIES.filter(lesson => lesson.opens && lessonIsOpen(lesson, save)).map(({ id, title }) => ({ id, title })),
    });
    // `screen` is here so the Story save is read again after a run.
  }, [profile, unlockedAchievements, owned, save, screen]); // eslint-disable-line react-hooks/exhaustive-deps

  const stateRef = useRef(state);
  stateRef.current = state;
  const ownerRef = useRef(owner);
  const commit = useCallback((next: UnlockState) => {
    stateRef.current = next;
    setState(next);
    writeUnlockState(ownerRef.current, next);
  }, []);
  /**
   * When the page opens, and after a sign-in, sign-out or account switch, the first settled
   * looks (for QUIET_MS) only record what is there. The new player's data arrives in stages, and the last player's can linger a moment
   * (a sign-out keeps the profile's titles): none of that is news.
   */
  const reseed = useRef(true);
  /**
   * The stored state when the page opened or the player changed. Each quiet look starts again from
   * it, so whatever the last player left on screen for a render (a sign-out) does not stay known.
   */
  const baseline = useRef<UnlockState | null>(state);
  /** Until then, every look is a silent re-seed too: the last parts (titles from the server's achievements) land a render or two later. */
  const quietUntil = useRef(0);
  // Another player: their own notices, and nothing queued from the last one.
  useEffect(() => {
    if (ownerRef.current === owner) return;
    ownerRef.current = owner;
    const theirs = readUnlockState(owner);
    baseline.current = theirs;
    stateRef.current = theirs;
    setState(theirs);
    setQueue([]);
    reseed.current = true;
  }, [owner]);

  // Compare once the save has settled, so a sign-in's first load is not taken for new unlocks.
  useEffect(() => {
    if (!settled) return;
    if (reseed.current || Date.now() < quietUntil.current) {
      if (reseed.current) quietUntil.current = Date.now() + QUIET_MS;
      reseed.current = false;
      const next = reseedUnlocks(baseline.current, now);
      // Dots the player has cleared meanwhile stay cleared.
      const seen = new Set(stateRef.current?.unseen ?? next.unseen);
      commit({ ...next, unseen: next.unseen.filter(key => seen.has(key)) });
      return;
    }
    const { state: next, toasts } = noteUnlocks(stateRef.current, now);
    if (next !== stateRef.current) commit(next);
    if (toasts.length) setQueue(q => [...q, ...toasts.filter(t => !q.some(o => o.key === t.key))]);
  }, [now, settled, commit]);

  // Opening a place clears its dots. Its items keep their marks while it stays open.
  useEffect(() => {
    const place = (Object.keys(PLACE_SCREEN) as UnlockPlace[]).find(p => PLACE_SCREEN[p] === screen);
    if (!place) {
      setOpened(null);
      return;
    }
    const current = stateRef.current;
    if (!current) return;
    setOpened({ place, keys: unseenAt(current, now, place) });
    const next = markPlaceSeen(current, now, place);
    if (next !== current) commit(next);
    // Only when the screen changes: new unlocks arriving while it is open keep their dot.
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  const dismiss = useCallback(() => setQueue(q => q.slice(1)), []);
  const dots = useMemo(() => unlockDots(state, now), [state, now]);
  const newHere = useCallback(
    (place: UnlockPlace): UnlockNotice[] =>
      opened?.place === place ? [...opened.keys].map(key => now.get(key)).filter((n): n is UnlockNotice => Boolean(n)) : [],
    [opened, now],
  );

  return { toast: hold ? null : queue[0] ?? null, dismiss, dots, newHere };
}
