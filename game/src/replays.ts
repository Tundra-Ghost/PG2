import type { BoonPick, Color, GameState, ReplayAction } from '@pigeon-chess/game-core';
import { REPLAY_VERSION, gameRules, isMatchRecord, matchWinner, type MatchRecord, type SkinChoice, type TimeControlId } from './gameCoreLite';

/**
 * Finished games kept on this device to watch again (#274). Bot and local
 * games are recorded here when they end. Online games are kept on the server
 * and copied here once they end, so the Replays list works offline too.
 * Each record is a seed, the drafted cards and the actions, never positions.
 */
const REPLAYS_KEY = 'pigeon-chess-replays';
export const MAX_REPLAYS = 40;

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): KeyValueStore | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Kept replays, newest first. Records from another version are dropped. */
export function readReplays(store: KeyValueStore | null = storage()): MatchRecord[] {
  try {
    const raw = store?.getItem(REPLAYS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMatchRecord).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  } catch {
    return [];
  }
}

function write(records: MatchRecord[], store: KeyValueStore | null): void {
  // Storage full: drop the oldest until it fits. The game itself is never affected.
  for (let keep = records.length; keep >= 0; keep -= 1) {
    try {
      store?.setItem(REPLAYS_KEY, JSON.stringify(records.slice(0, keep)));
      return;
    } catch {
      if (keep === 0) return;
    }
  }
}

/** Adds or replaces a replay. Keeps the newest MAX_REPLAYS. */
export function saveReplay(record: MatchRecord, store: KeyValueStore | null = storage()): MatchRecord[] {
  const rest = readReplays(store).filter(saved => saved.id !== record.id);
  const next = [record, ...rest].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)).slice(0, MAX_REPLAYS);
  write(next, store);
  return next;
}

export function removeReplay(id: string, store: KeyValueStore | null = storage()): MatchRecord[] {
  const next = readReplays(store).filter(saved => saved.id !== id);
  write(next, store);
  return next;
}

export function findReplay(id: string, store: KeyValueStore | null = storage()): MatchRecord | null {
  return readReplays(store).find(saved => saved.id === id) ?? null;
}

export function hasReplay(id: string, store: KeyValueStore | null = storage()): boolean {
  return findReplay(id, store) !== null;
}

/** Online replay ids already copied here, so one removed or pushed out is not fetched again. */
const FETCHED_KEY = 'pigeon-chess-replays-fetched';
const MAX_FETCHED = 200;

function readFetched(store: KeyValueStore | null): string[] {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(FETCHED_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** True if this online replay should be fetched: never fetched before and not already here. */
export function needsReplay(id: string, store: KeyValueStore | null = storage()): boolean {
  return !readFetched(store).includes(id) && !hasReplay(id, store);
}

export function markReplayFetched(id: string, store: KeyValueStore | null = storage()): void {
  const next = [id, ...readFetched(store).filter(saved => saved !== id)].slice(0, MAX_FETCHED);
  try {
    store?.setItem(FETCHED_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: at worst the replay is fetched again.
  }
}

export interface FinishedLocalGame {
  /** Bot or a two-player game on one device. */
  kind: 'bot' | 'local';
  state: Pick<GameState, 'id' | 'prngSeed' | 'status' | 'turn' | 'resignedBy' | 'timedOut' | 'streak' | 'rules' | 'napkins'>;
  actions: ReplayAction[];
  startedAt: string;
  finishedAt: string;
  players: Record<Color, string>;
  modifiers: Record<Color, string[]>;
  timeControl: TimeControlId;
  bot?: string;
  /** The player's skin packs (#245). One device played, so both sides wore them. */
  skins?: SkinChoice;
  /** Story matches: the relics the player brought, so the replay rebuilds them. */
  relics?: string[];
  /** Story matches: the opponent's match relics (a named opponent's fixed Quirk), so the replay plays the same. */
  opponentRelics?: string[];
  /** Story matches: the player's match Boons, targets as White. */
  boons?: BoonPick[];
  /** The side this device played in a bot game: White, or Black in a Story match from Tower 2. */
  seat?: Color;
}

/**
 * The record for a bot or local game that just ended, or null if it is still
 * running or had no action. In a bot game this device played `seat` (White by default).
 */
export function recordFinishedGame(game: FinishedLocalGame): MatchRecord | null {
  if (game.state.status === 'active' || game.state.status === 'draft' || game.actions.length === 0) return null;
  return {
    v: REPLAY_VERSION,
    id: game.state.id,
    kind: game.kind,
    startedAt: game.startedAt,
    finishedAt: game.finishedAt,
    players: { ...game.players },
    seat: game.kind === 'bot' ? game.seat ?? 'white' : null,
    prngSeed: game.state.prngSeed,
    modifiers: { white: [...game.modifiers.white], black: [...game.modifiers.black] },
    actions: [...game.actions],
    status: game.state.status,
    winner: matchWinner(game.state),
    timeControl: game.timeControl,
    ...(game.bot ? { bot: game.bot } : {}),
    ...(game.skins ? { skins: { white: { ...game.skins }, black: { ...game.skins } } } : {}),
    ...recordRelics(game.seat ?? 'white', game.relics, game.opponentRelics),
    ...(game.boons?.length ? { boons: { [game.seat ?? 'white']: game.boons.map(b => ({ ...b })) } } : {}),
    ...(game.state.streak ? { streak: game.state.streak.rules } : {}),
    ...(game.state.napkins ? { napkins: { side: game.state.napkins.side, ...(game.state.napkins.boss ? { boss: true } : {}) } } : {}),
    ...withRules(game.state, [...game.modifiers.white, ...game.modifiers.black]),
  };
}

/** Each side's match relics: the player's on their seat, the opponent's on the other. */
function recordRelics(seat: Color, mine: readonly string[] = [], theirs: readonly string[] = []): { relics?: MatchRecord['relics'] } {
  const other: Color = seat === 'white' ? 'black' : 'white';
  const relics: Partial<Record<Color, string[]>> = {
    ...(mine.length ? { [seat]: [...mine] } : {}),
    ...(theirs.length ? { [other]: [...theirs] } : {}),
  };
  return Object.keys(relics).length ? { relics } : {};
}

/** The card rules versions to keep with a record (docs/replays.md), so it replays the same after a card changes. */
function withRules(state: Pick<GameState, 'rules'>, cards: string[]): { rules?: MatchRecord['rules'] } {
  const rules = gameRules(state, cards);
  return rules ? { rules } : {};
}
