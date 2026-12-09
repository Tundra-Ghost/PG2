import type { MoveRecord } from '@pigeon-chess/game-core';

/** The board sounds a move can make (sound.ts: playMove, playCapture, playCastle). */
export type BoardSound = 'move' | 'capture' | 'castle';

/** Most moves sounded for one update: a bot's extra turn plays two, a long catch-up stays quiet. */
const MAX_SOUNDS = 2;

export interface MoveSoundTracker {
  gameId: string | null;
  plies: number;
}

export function createMoveSoundTracker(): MoveSoundTracker {
  return { gameId: null, plies: 0 };
}

export interface MoveSoundUpdate {
  gameId: string;
  history: readonly MoveRecord[];
  /** Replays and other boards that make no sound. */
  silent: boolean;
  /**
   * The ply (1-based) this player's own input just made and already sounded when it was
   * played, so it is not heard twice. Null when there is none.
   */
  ownPly: number | null;
  /** Moves this player may not see (fog, hidden pieces): only a plain tap, never a capture. */
  hidden: (record: MoveRecord) => boolean;
}

/** The sound for one move as this player may know it. */
export function soundForRecord(record: MoveRecord, hidden: boolean): BoardSound {
  if (hidden || record.hidden) return 'move';
  if (record.move.isCastle) return 'castle';
  return record.pieceCaptured ? 'capture' : 'move';
}

/**
 * The board sounds for moves that just arrived: the opponent's, the bot's, a 2v1 friend's.
 * Moves this player played sound at once when played (Board.tsx), so they are skipped here.
 * Nothing on the first look at a game (a loaded or rejoined game), after an undo, or when silent.
 */
export function moveSoundsForUpdate(tracker: MoveSoundTracker, update: MoveSoundUpdate): BoardSound[] {
  const plies = update.history.length;
  const fresh = tracker.gameId === update.gameId && plies > tracker.plies;
  const from = tracker.plies;
  tracker.gameId = update.gameId;
  tracker.plies = plies;
  if (!fresh || update.silent) return [];
  const sounds: BoardSound[] = [];
  for (let index = from; index < plies; index++) {
    if (index + 1 === update.ownPly) continue;
    const record = update.history[index]!;
    sounds.push(soundForRecord(record, update.hidden(record)));
  }
  return sounds.slice(-MAX_SOUNDS);
}
