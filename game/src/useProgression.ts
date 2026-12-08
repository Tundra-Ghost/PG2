import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyMasteryGame,
  COACH_REWARDS,
  COACH_TRACKS,
  coachGraduationRewards,
  GRADUATION,
  duplicateDrop,
  emptyProgression,
  type GameFacts,
  grantItems,
  storyClearRewards,
  storyDrop,
  mergeProgression,
  normalizeProgression,
  ownedItems,
  type MasterySave,
  type ProgressionSave,
  serverOnlyClearItem,
} from './gameCoreLite';
import { onItemsFound, onStoryDrop, readProgression, storyClearItems, writeProgression } from './progression';
import { fetchProgression, mergeProgressionSave, type Account } from './online/account';
import type { SyncState } from './online/useAccount';
import { serverNowMs } from './online/weeklyCard';

/**
 * Joins the server's save with this browser's. Mastery is the server's alone: it counts an account's games.
 * So are Story clear titles, Gerald skins and frames (serverOnlyClearItem): one the server did not
 * give is dropped from this copy, so the account never shows what it does not own.
 */
function adopt(server: ProgressionSave, local: ProgressionSave): ProgressionSave {
  const found = Object.fromEntries(Object.entries(local.found).filter(([id]) => !serverOnlyClearItem(id) || id in server.found));
  return { ...mergeProgression(server, { ...local, found }), mastery: server.mastery };
}

export interface ProgressionControls {
  save: ProgressionSave;
  /** Item id -> ISO date found, for everything owned. Starter items have an empty date. */
  owned: Record<string, string>;
  /** Item ids found this session and not yet announced. */
  announce: string[];
  dismiss(): void;
  /** Counts a finished bot or local game for Mastery. Returns the XP each card gained and the Mastery after, or null when the game does not count. */
  recordGame(facts: GameFacts): { gained: Record<string, number>; mastery: MasterySave } | null;
  /** Reads the account's save again, e.g. after an online game the server judged. */
  refresh(): void;
  /** False while a signed-in account's save is still on its way (the Coach's first question waits for it). */
  loaded: boolean;
  /** Replaces the save after a local change (e.g. Mastery from a game) and sends it up. */
  update(change: (save: ProgressionSave) => ProgressionSave): void;
}

interface AccountState {
  account: Account | null;
  ready: boolean;
  sync: SyncState;
}

/**
 * Keeps the progression save in step, the same way achievements are: this
 * browser's copy for a guest, the server's for an account. Owned items are the
 * save plus achievement rewards, worked out from `unlocked`.
 */
export function useProgression(unlocked: Record<string, string>, { account, ready, sync }: AccountState): ProgressionControls {
  const [state, setState] = useState(() => {
    const saved = readProgression();
    return { owner: saved?.owner ?? null, save: saved?.save ?? emptyProgression(), firstRun: saved === null };
  });
  const [announce, setAnnounce] = useState<string[]>([]);
  /** The account whose save has arrived from the server. */
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const saveRef = useRef(state.save);
  const ownerRef = useRef(state.owner);
  const username = account?.username ?? null;
  const signedIn = username !== null && sync === 'synced';
  const signedInRef = useRef(signedIn);
  signedInRef.current = signedIn;

  const commit = useCallback((next: ProgressionSave) => {
    saveRef.current = next;
    writeProgression({ owner: ownerRef.current, save: next });
    setState(current => ({ ...current, owner: ownerRef.current, save: next }));
  }, []);

  const push = useCallback(
    (next: ProgressionSave) => {
      if (!signedInRef.current) return;
      const owner = ownerRef.current;
      mergeProgressionSave(next)
        .then(reply => {
          // Signed out or switched account meanwhile: this reply is not for the current save.
          if (ownerRef.current !== owner) return;
          commit(adopt(normalizeProgression(reply.save), saveRef.current));
          if (owner) setLoadedFor(owner);
        })
        .catch(() => {});
    },
    [commit],
  );

  const update = useCallback(
    (change: (save: ProgressionSave) => ProgressionSave) => {
      const next = change(saveRef.current);
      if (next === saveRef.current) return;
      commit(next);
      push(next);
    },
    [commit, push],
  );

  const find = useCallback(
    (ids: string[], { quiet = false } = {}) => {
      // An account's clear titles, Gerald skins and frames come from the server, which checks the run.
      const result = grantItems(saveRef.current, signedInRef.current ? ids.filter(id => !serverOnlyClearItem(id)) : ids);
      if (result.added.length === 0) return;
      commit(result.save);
      push(result.save);
      if (!quiet) setAnnounce(queue => [...queue, ...result.added.filter(id => !queue.includes(id))]);
    },
    [commit, push],
  );

  // Tower clears from this browser's Story save. It belongs to the browser, not an
  // account, so only a new guest copy takes them all. Later loads only top up Towers
  // this copy already holds (clear items added later, like Coo-rporate Gerald), so a
  // signed-out account's clears never pass to the fresh guest copy.
  const firstRun = state.firstRun && state.owner === null;
  const guest = state.owner === null;
  useEffect(() => {
    if (firstRun) return find(storyClearItems(), { quiet: true });
    if (!guest) return;
    const cleared = new Set(storyClearItems());
    const topUp = [1, 2, 3, 4, 5].map(t => storyClearRewards(t))
      .filter(items => items.length > 0 && items.every(id => cleared.has(id)) && items.some(id => saveRef.current.found[id]))
      .flat();
    // Track rewards added after a guest graduated (the Graduate Frame) follow from the lesson, as on the server.
    for (const track of COACH_TRACKS) {
      if (saveRef.current.coach.lessons[GRADUATION[track]]?.state === 'done') topUp.push(...COACH_REWARDS[track].filter(id => !saveRef.current.found[id]));
    }
    if (topUp.length) find(topUp, { quiet: true });
  }, [firstRun, guest, find]);
  useEffect(() => onItemsFound(ids => find(ids)), [find]);
  // A Story drop: a new Trinket is kept; one already owned turns into Mastery XP for its card.
  useEffect(
    () =>
      onStoryDrop(({ seed, match, tower }) => {
        const trinket = storyDrop(seed, match, tower);
        // An account's drops come from the server, which checks the run first (storyRuns.ts).
        if (!trinket || signedInRef.current) return;
        if (!saveRef.current.found[trinket]) return find([trinket]);
        const update = duplicateDrop(saveRef.current, seed, match, undefined, tower);
        if (update && update.save !== saveRef.current.mastery) commit({ ...saveRef.current, mastery: update.save });
      }),
    [find, commit],
  );

  // Signing in: a guest's save (or this account's own copy) joins the account.
  useEffect(() => {
    if (!username || sync !== 'synced') return;
    let stale = false;
    const mine = ownerRef.current === null || ownerRef.current === username;
    ownerRef.current = username;
    // Loaded again only once this sign-in's answer is here (signing back in to the same account too).
    setLoadedFor(null);
    // Another account's copy must not be written or sent under this one.
    if (!mine) commit(emptyProgression());
    const request = mine ? mergeProgressionSave(saveRef.current) : fetchProgression();
    request
      .then(reply => {
        if (!stale && ownerRef.current === username) {
          commit(mine ? adopt(normalizeProgression(reply.save), saveRef.current) : normalizeProgression(reply.save));
          setLoadedFor(username);
        }
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [username, sync, commit]);

  // Signed out: start a guest copy, so the account's save can't join the next account.
  useEffect(() => {
    if (!ready || username || ownerRef.current === null) return;
    ownerRef.current = null;
    commit(emptyProgression());
  }, [ready, username, commit]);

  const recordGame = useCallback(
    (facts: GameFacts) => {
      // The Coach's track rewards. An account's come from the server (it sees the same game), so
      // only a guest's copy gives them here; on sign-in the server grants them again from the lesson.
      const coachRewards = coachGraduationRewards(facts);
      if (coachRewards.length > 0) {
        if (signedInRef.current) window.setTimeout(() => refreshRef.current(), 2000);
        else find(coachRewards);
      }
      // The server's clock, as far as we know it, so the Modifier of the Week bonus goes to the card the banner shows.
      const result = applyMasteryGame(saveRef.current.mastery, facts, new Date(serverNowMs()).toISOString());
      if (result.save === saveRef.current.mastery) return null;
      // Shown at once. For an account the server counts the game too (sent with
      // achievements), and its copy replaces this one on the next refresh.
      commit({ ...saveRef.current, mastery: result.save });
      if (signedInRef.current) window.setTimeout(() => refreshRef.current(), 2000);
      return { gained: result.gained, mastery: result.save };
    },
    [commit, find],
  );

  const refresh = useCallback(() => {
    if (!signedInRef.current) return;
    const owner = ownerRef.current;
    fetchProgression()
      .then(reply => {
        if (ownerRef.current !== owner) return;
        commit(adopt(normalizeProgression(reply.save), saveRef.current));
        // A sign-in fetch that failed is settled by this later good answer.
        if (owner) setLoadedFor(owner);
      })
      .catch(() => {});
  }, [commit]);

  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const owned = useMemo(() => ownedItems(state.save, unlocked), [state.save, unlocked]);

  return {
    save: state.save,
    // An account whose sync failed counts as loaded too: what is here is all there will be.
    loaded: username === null || loadedFor === username || sync === 'offline',
    owned,
    announce,
    dismiss: useCallback(() => setAnnounce(queue => queue.slice(1)), []),
    update,
    recordGame,
    refresh,
  };
}
