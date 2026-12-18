import type { GameState, Move, MoveRecord } from '@pigeon-chess/game-core';

/** The board sounds a move can make (sound.ts: playMove, playCapture, playCastle). */
export type BoardSound = 'move' | 'capture' | 'castle';

/** Most moves sounded for one update: a bot's extra turn plays two; a longer catch-up (a reconnect) stays quiet. */
const MAX_SOUNDS = 2;

export interface MoveSoundTracker {
  gameId: string | null;
  plies: number;
}

export function createMoveSoundTracker(): MoveSoundTracker {
  return { gameId: null, plies: 0 };
}

/** A move played here: its ply (1-based) and squares. */
export interface OwnMove {
  ply: number;
  from: string;
  to: string;
}

export interface MoveSoundUpdate {
  gameId: string;
  history: readonly MoveRecord[];
  /** Replays and other boards that make no sound. */
  silent: boolean;
  /**
   * The move this player's own input just made, already sounded when it was played, so it is
   * not heard twice. Matched by ply and squares: a different move at that ply still sounds.
   */
  own: OwnMove | null;
  /** Moves this player may not see (fog, hidden pieces): only a plain tap, never a capture. */
  hidden: (record: MoveRecord) => boolean;
}

/** Classic moves can sound immediately. In a card game, occupancy alone
 * can mean a hidden blocker, a shove or a swap. Wait for the public result
 * there instead of guessing or playing a speculative capture. */
export function soundForInput(state: Pick<GameState, 'pieces' | 'activeModifiers'>, move: Move): BoardSound | null {
  if (move.ability || move.nuke || state.activeModifiers.length) return null;
  if (move.isCastle) return 'castle';
  return move.isEnPassant || state.pieces.has(move.to) ? 'capture' : 'move';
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
  if (plies - from > MAX_SOUNDS) return [];
  const own = update.own;
  const sounds: BoardSound[] = [];
  for (let index = from; index < plies; index++) {
    const record = update.history[index]!;
    if (own && index + 1 === own.ply && record.move.from === own.from && record.move.to === own.to) continue;
    sounds.push(soundForRecord(record, update.hidden(record)));
  }
  return sounds;
}
