import { useEffect, useMemo, useRef, useState } from 'react';
import type { MasteryGainView } from '@pigeon-chess/game-core';
import { levelUpRowsFromGain, type LevelUpRow } from './levelUps';
import { addNewPicks } from './newPicks';

/**
 * Card Mastery rows for an online or 2v1 result card (#990), from the gain the server sent this
 * seat. `gameKey` names the finished game, so Later hides the rows for that game only. Cards that
 * opened a Style or Quirk get their "New pick" mark in the Scrapbook, as after a bot match.
 */
export function useOnlineLevelUps(gain: MasteryGainView | null, gameKey: string | null): { rows: LevelUpRow[]; later: () => void } {
  const rows = useMemo(() => levelUpRowsFromGain(gain), [gain]);
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  // Once per game: every later snapshot carries the same gain, and a mark the player already
  // cleared in the Scrapbook must not come back.
  const marked = useRef<string | null>(null);
  useEffect(() => {
    if (gameKey === null || marked.current === gameKey || rows.length === 0) return;
    marked.current = gameKey;
    addNewPicks(rows.filter(row => row.unlocked.length > 0).map(row => row.id));
  }, [rows, gameKey]);
  return {
    rows: gameKey !== null && hiddenFor === gameKey ? [] : rows,
    later: () => setHiddenFor(gameKey),
  };
}
