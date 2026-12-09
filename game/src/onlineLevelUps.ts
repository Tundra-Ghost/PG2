import { useEffect, useMemo, useState } from 'react';
import type { MasteryGainView } from '@pigeon-chess/game-core';
import { levelUpRowsFromGain, type LevelUpRow } from './levelUps';
import { addNewPicks } from './newPicks';

/** Finished online games whose rows were handled, kept in localStorage: the room sends the same gain on every rejoin. */
const MARKED_KEY = 'pg2-mastery-rows-marked';
const LATER_KEY = 'pg2-mastery-rows-later';
/** Games kept per list, newest last. A game's result card is not shown again after this many more. */
const MAX_KEPT = 30;

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): Store | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export function readGameKeys(key: string, store: Store | null = storage()): string[] {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

/** Adds a game to a list. False when it was there already. */
export function addGameKey(key: string, gameKey: string, store: Store | null = storage()): boolean {
  const keys = readGameKeys(key, store);
  if (keys.includes(gameKey)) return false;
  try {
    store?.setItem(key, JSON.stringify([...keys, gameKey].slice(-MAX_KEPT)));
  } catch {
    // Storage blocked: the marks may come back on a rejoin, nothing worse.
  }
  return true;
}

/**
 * Card Mastery rows for an online or 2v1 result card (#990), from the gain the server sent this
 * seat. `gameKey` names the finished game. Cards that opened a Style or Quirk get their Scrapbook
 * "New pick" mark once per game, and Later hides the rows for that game, both across rejoins and
 * reloads, since the room sends the same gain every time.
 */
export function useOnlineLevelUps(gain: MasteryGainView | null, gameKey: string | null): { rows: LevelUpRow[]; later: () => void } {
  const rows = useMemo(() => levelUpRowsFromGain(gain), [gain]);
  const [hidden, setHidden] = useState(() => (gameKey ? readGameKeys(LATER_KEY).includes(gameKey) : false));
  useEffect(() => {
    setHidden(gameKey ? readGameKeys(LATER_KEY).includes(gameKey) : false);
  }, [gameKey]);
  useEffect(() => {
    if (gameKey === null || rows.length === 0) return;
    if (addGameKey(MARKED_KEY, gameKey)) addNewPicks(rows.filter(row => row.unlocked.length > 0).map(row => row.id));
  }, [rows, gameKey]);
  return {
    rows: hidden ? [] : rows,
    later: () => {
      if (gameKey) addGameKey(LATER_KEY, gameKey);
      setHidden(true);
    },
  };
}
