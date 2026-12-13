import { useCallback, useEffect, useRef, useState } from 'react';
import { applyStats as applyStatsTo, emptyProgress, mergeProgress, normalizeProgress, type AchievementProgress, type GameFacts, type StatKey } from './gameCoreLite';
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
  /** This player's achievements are here: a guest's at once, an account's once the server answered (or could not). */
  loaded: boolean;
  progress: AchievementProgress;
  /** Achievements unlocked this session and not yet announced, oldest first. */
  announce: string[];
  /** Drops the first announced id once its popup has shown. */
  dismiss(): void;
  /** Queues a popup without unlocking anything: the dev-only `?devToast=` check (friendAchievements.ts). */
  preview(id: string): void;
  /** Counts a finished bot or local game. */
  recordGame(facts: GameFacts): void;
  /** Reads the account's achievements again, e.g. after an online game the server judged. */
  refresh(): void;
  /** Mastery and Collection stats from the progression save. For an account the server reads its own. */
  applyStats(stats: Partial<Record<StatKey, number>>): void;
}

interface AccountState {
  account: Account | null;
  /** False until a saved session has been checked. */
  ready: boolean;
  sync: SyncState;
}

/**
 * Keeps achievements in step (#275): this browser's copy for a guest, the
 * server's for an account. On sign-in a guest's progress is merged into the
 * account; another account's saved copy never is. Unlocks are copied onto the
 * profile, which titles and level read.
 */
export function useAchievements(
  profile: LocalProfile | null,
  setProfile: (profile: LocalProfile) => void,
  { account, ready, sync }: AccountState,
): AchievementControls {
  const [state, setState] = useState(() => {
    const saved = readAchievements();
    return { owner: saved?.owner ?? null, progress: saved?.progress ?? emptyProgress(), firstRun: saved === null };
  });
  const [announce, setAnnounce] = useState<string[]>([]);
  const progressRef = useRef(state.progress);
  const ownerRef = useRef(state.owner);
  const username = account?.username ?? null;
  const signedIn = username !== null && sync === 'synced';
  /** The account whose sign-in fetch has finished, either way. */
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const signedInRef = useRef(signedIn);
  signedInRef.current = signedIn;

  const commit = useCallback(
    (next: AchievementProgress, { quiet = false, known = {} as Record<string, string> } = {}) => {
      const fresh = quiet ? [] : newlyUnlocked(progressRef.current, next, known);
      progressRef.current = next;
      writeAchievements({ owner: ownerRef.current, progress: next });
      setState({ owner: ownerRef.current, progress: next, firstRun: false });
      if (fresh.length > 0) setAnnounce(queue => [...queue, ...fresh.filter(id => !queue.includes(id))]);
    },
    [],
  );

  /**
   * Takes the account's progress from the server. Anything this browser has that
   * the server lacks (a game played while offline) is kept and sent up.
   */
  const adoptServer = useCallback(
    (saved: unknown, options: { quiet?: boolean } = {}) => {
      const server = normalizeProgress(saved);
      // Untrusted: server-only cards and counts this browser worked out as a guest stay out.
      const merged = mergeProgress(server, progressRef.current, { trusted: false }).progress;
      commit(merged, options);
      // The server's copy is here: this account's achievements count as loaded.
      if (ownerRef.current) setLoadedFor(ownerRef.current);
      if (aheadOf(server, merged)) void mergeAchievements(merged).catch(() => {});
    },
    [commit],
  );

  // Profile stats feed the starter achievements. Unlocks the profile already
  // holds were earned before (old system, another device): no popup for those.
  useEffect(() => {
    if (!profile) return;
    const update = withProfile(progressRef.current, profile);
    if (update.unlocked.length > 0 || state.firstRun || changedCounts(progressRef.current, update.progress)) {
      commit(update.progress, { quiet: state.firstRun, known: profile.unlockedAchievements });
    }
  }, [profile, commit, state.firstRun]);

  // Unlocks show on the profile (titles, level).
  useEffect(() => {
    if (!profile) return;
    const next = setProfileAchievements(profile, { ...profile.unlockedAchievements, ...state.progress.unlocked });
    if (next !== profile) setProfile(next);
  }, [profile, state.progress, setProfile]);

  // Signing in: a guest's progress (or this account's own copy) joins the account.
  // Another account's copy is dropped for the server's.
  useEffect(() => {
    if (!username || sync !== 'synced') return;
    let stale = false;
    const mine = ownerRef.current === null || ownerRef.current === username;
    ownerRef.current = username;
    // Loaded again only once this sign-in's answer is here (signing back in to the same account too).
    setLoadedFor(null);
    const request = mine ? mergeAchievements(progressRef.current) : fetchAchievements();
    request
      .then(saved => {
        if (stale) return;
        if (mine) adoptServer(saved, { quiet: true });
        else commit(normalizeProgress(saved), { quiet: true });
        setLoadedFor(username);
      })
      // A failed fetch is not "loaded": a later good answer (a refresh, a game) settles it.
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [username, sync, adoptServer, commit]);

  // Signed out (or a saved account session has ended): start a guest copy, so
  // the account's progress can't be merged into the next account.
  useEffect(() => {
    if (!ready || username || ownerRef.current === null) return;
    ownerRef.current = null;
    commit(profile ? withProfile(emptyProgress(), profile).progress : emptyProgress(), { quiet: true });
  }, [ready, username, profile, commit]);

  const recordGame = useCallback(
    (facts: GameFacts) => {
      if (!signedInRef.current) return commit(recordLocalGame(progressRef.current, facts).progress);
      // The server's answer is the account's progress. If it can't be reached,
      // the game counts here and goes up with the next merge.
      const owner = ownerRef.current;
      sendAchievementGame(facts)
        .then(saved => {
          // Signed out or switched account meanwhile: this answer is not for the current copy.
          if (ownerRef.current === owner) adoptServer(saved);
        })
        .catch(() => {
          if (ownerRef.current === owner) commit(recordLocalGame(progressRef.current, facts).progress);
        });
    },
    [commit, adoptServer],
  );

  const refresh = useCallback(() => {
    if (!signedInRef.current) return;
    const owner = ownerRef.current;
    fetchAchievements()
      .then(saved => {
        if (ownerRef.current === owner) adoptServer(saved);
      })
      .catch(() => {});
  }, [adoptServer]);

  const applyStats = useCallback(
    (stats: Partial<Record<StatKey, number>>) => {
      // An account's stats are the server's: it works them out on every game and merge.
      if (signedInRef.current) return;
      const update = applyStatsTo(progressRef.current, stats);
      if (update.unlocked.length > 0 || changedCounts(progressRef.current, update.progress)) commit(update.progress);
    },
    [commit],
  );

  // Events such as a replay watched (#274).
  useEffect(
    () =>
      onAchievementEvent(({ key, value }) => {
        const local = recordLocalEvent(progressRef.current, key, value).progress;
        commit(local);
        if (signedInRef.current) void mergeAchievements(local).catch(() => {});
      }),
    [commit],
  );

  return {
    loaded: ready && (username === null || loadedFor === username || sync === 'offline'),
    progress: state.progress,
    announce,
    dismiss: useCallback(() => setAnnounce(queue => queue.slice(1)), []),
    preview: useCallback((id: string) => setAnnounce(queue => (queue.includes(id) ? queue : [...queue, id])), []),
    recordGame,
    refresh,
    applyStats,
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
