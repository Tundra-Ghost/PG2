import { useEffect, useMemo } from 'react';
import type { GameState } from '@pigeon-chess/game-core';
import { report } from './reporter';
import { file } from './ledger';
import { articles } from './stories';
import { Seal } from './Seal';
import s from './Dispatch.module.css';

/** This passive clipping goes after the last table setting. No sounds,
 * live announcements, focus changes or controls compete with a live clock. */
export default function Dispatch({ game }: { game: GameState }) {
  const items = useMemo(() => report(game), [game]);
  useEffect(() => file(items), [items]);
  const latest = items[items.length - 1];
  if (!latest) return null;
  return (
    <div className={s.dispatch} key={latest}>
      <Seal />
      <div>
        <small>Pigeon Post</small>
        <p>{articles[latest].title}</p>
        <span>Read in More › Replays</span>
      </div>
    </div>
  );
}
