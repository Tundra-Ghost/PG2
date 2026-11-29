import { useCallback, useEffect, useRef, useState } from 'react';
import { emptyProgress, mergeProgress, normalizeProgress, type AchievementProgress, type GameFacts } from './gameCoreLite';
import {
  newlyUnlocked,
  onAchievementEvent,
  readAchievements,
  recordLocalEvent,
  recordLocalGame,
  withProfile,
  writeAchievements,
} from './achievements';
import { fetchAchievements, mergeAchievements, sendAchievementGame, type Account } from './online/account';
import type { SyncState } from './online/useAccount';
import { setProfileAchievements, type LocalProfile } from './profile';

export interface AchievementControls {
  progress: AchievementProgress;
  /** Achievements unlocked this session and not yet announced, oldest first. */
  announce: string[];
  /** Drops the first announced id once its toast has shown. */
  dismiss(): void;
  /** Counts a finished bot or local game. */
  recordGame(facts: GameFacts): void;
  /** Reads the account's achievements again, e.g. after an online game the server judged. */
  refresh(): void;
}

/**
 * Keeps achievements in step (#275): this browser's copy for a guest, the
 * server's for an account. On sign-in the guest's progress is merged into the
 * account. Unlocks are copied onto the profile, which titles and level read.
 */
export function useAchievements(
  profile: LocalProfile | null,
  setProfile: (profile: LocalProfile) => void,
  account: Account | null,
  sync: SyncState,
): AchievementControls {
  const [state, setState] = useState(() => {
    const saved = readAchievements();
    return { progress: saved ?? emptyProgress(), firstRun: saved === null };
  });
  const [announce, setAnnounce] = useState<string[]>([]);
  const progressRef = useRef(state.progress);
  progressRef.current = state.progress;
  const signedIn = account !== null && sync === 'synced';
  const signedInRef = useRef(signedIn);
  signedInRef.current = signedIn;

  const commit = useCallback((next: AchievementProgress, { quiet = false } = {}) => {
    const fresh = newlyUnlocked(progressRef.current, next);
    progressRef.current = next;
    writeAchievements(next);
    setState({ progress: next, firstRun: false });
    if (!quiet && fresh.length > 0) setAnnounce(queue => [...queue, ...fresh.filter(id => !queue.includes(id))]);
  }, []);

  /**
   * Takes the account's progress from the server. Anything this browser has that
   * the server lacks (an offline game, an old unlock) is kept and sent up.
   */
  const adoptServer = useCallback(
    (saved: unknown, options: { quiet?: boolean } = {}) => {
      const server = normalizeProgress(saved);
      const merged = mergeProgress(server, progressRef.current).progress;
      commit(merged, options);
      if (aheadOf(server, merged)) void mergeAchievements(merged).catch(() => {});
    },
    [commit],
  );

  // Profile stats feed the starter achievements. The first run only takes over
  // what the old system had, without a toast for each.
  useEffect(() => {
    if (!profile) return;
    const update = withProfile(progressRef.current, profile);
    if (update.unlocked.length > 0 || state.firstRun || changedCounts(progressRef.current, update.progress)) {
      commit(update.progress, { quiet: state.firstRun });
    }
  }, [profile, commit, state.firstRun]);

  // Unlocks show on the profile (titles, level).
  useEffect(() => {
    if (!profile) return;
    const merged = { ...profile.unlockedAchievements, ...state.progress.unlocked };
    const next = setProfileAchievements(profile, merged);
    if (next !== profile) setProfile(next);
  }, [profile, state.progress, setProfile]);

  // Signing in joins this browser's progress into the account, quietly.
  const username = account?.username ?? null;
  useEffect(() => {
    if (!username || sync !== 'synced') return;
    let stale = false;
    mergeAchievements(progressRef.current)
      .then(saved => {
        if (!stale) adoptServer(saved, { quiet: true });
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [username, sync, adoptServer]);

  const recordGame = useCallback(
    (facts: GameFacts) => {
      const local = recordLocalGame(progressRef.current, facts).progress;
      if (!signedInRef.current) return commit(local);
      // The server's answer is the account's progress. If it can't be reached,
      // the game counts here and goes up with the next merge.
      sendAchievementGame(facts)
        .then(saved => adoptServer(saved))
        .catch(() => commit(local));
    },
    [commit, adoptServer],
  );

  const refresh = useCallback(() => {
    if (!signedInRef.current) return;
    fetchAchievements()
      .then(saved => adoptServer(saved))
      .catch(() => {});
  }, [adoptServer]);

  // Events such as a replay watched (#274).
  useEffect(
    () =>
      onAchievementEvent(key => {
        const local = recordLocalEvent(progressRef.current, key).progress;
        commit(local);
        if (signedInRef.current) void mergeAchievements(local).catch(() => {});
      }),
    [commit],
  );

  return {
    progress: state.progress,
    announce,
    dismiss: useCallback(() => setAnnounce(queue => queue.slice(1)), []),
    recordGame,
    refresh,
  };
}

/** The local copy has an unlock, count or list entry the server copy lacks. */
function aheadOf(server: AchievementProgress, merged: AchievementProgress): boolean {
  return (
    Object.keys(merged.unlocked).some(id => !server.unlocked[id]) ||
    changedCounts(server, merged) ||
    Object.entries(merged.sets).some(([key, values]) => values.length !== (server.sets[key]?.length ?? 0))
  );
}

function changedCounts(before: AchievementProgress, next: AchievementProgress): boolean {
  return Object.entries(next.counters).some(([key, value]) => before.counters[key] !== value);
}
