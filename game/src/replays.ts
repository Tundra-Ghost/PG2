import type { BoonPick, Color, GameState, ReplayAction } from '@pigeon-chess/game-core';
import { REPLAY_VERSION, gameRules, isMatchRecord, matchWinner, type MatchRecord, type SkinChoice, type TimeControlId } from './gameCoreLite';

/**
 * Finished games kept on this device to watch again (#274). Bot and local
 * games are recorded here when they end. Online games are kept on the server
 * and copied here once they end, so the Replays list works offline too.
 * Each record is a seed, the drafted cards and the actions, never positions.
 */
const REPLAYS_KEY = 'pigeon-chess-replays';
/** Newest games kept, not counting Story matches or pinned replays. */
export const MAX_REPLAYS = 40;
/** Newest Story matches kept, in a bucket of their own, so long runs never push out other games. */
export const MAX_STORY_REPLAYS = 60;
/** Pinned replays are never pruned. At most this many. */
export const MAX_PINS = 20;
const PINS_KEY = 'pigeon-chess-replays-pinned';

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

/** Pinned replay ids, oldest pin first. */
export function readPins(store: KeyValueStore | null = storage()): string[] {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(PINS_KEY) ?? '[]');
    return Array.isArray(parsed) ? [...new Set(parsed.filter((id): id is string => typeof id === 'string'))].slice(0, MAX_PINS) : [];
  } catch {
    return [];
  }
}

function writePins(ids: string[], store: KeyValueStore | null): void {
  try {
    store?.setItem(PINS_KEY, JSON.stringify(ids));
  } catch {
    // Not kept: the replay just stays unpinned.
  }
}

/** Pins or unpins a replay. Returns the reason when it cannot be pinned, else null. */
export function pinReplay(id: string, pinned: boolean, store: KeyValueStore | null = storage()): string | null {
  // Pins whose replay is gone (a reset, a full store, an old version) never count against the cap.
  const kept = new Set(readReplays(store).map(r => r.id));
  const pins = readPins(store).filter(pin => pin !== id && kept.has(pin));
  if (pinned) {
    if (pins.length >= MAX_PINS) return `You can pin up to ${MAX_PINS} replays. Unpin one first.`;
    pins.push(id);
  }
  writePins(pins, store);
  return null;
}

/**
 * Which replays stay: every pinned one, the newest MAX_STORY_REPLAYS Story
 * matches and the newest MAX_REPLAYS other games. Newest first.
 */
export function pruneReplays(records: MatchRecord[], pins: readonly string[]): MatchRecord[] {
  const newest = [...records].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  const pinned = new Set(pins);
  const other = newest.filter(r => !pinned.has(r.id) && !r.story).slice(0, MAX_REPLAYS);
  // Story matches go whole runs at a time, newest run first, so a run is never cut part-way.
  const story: MatchRecord[] = [];
  const runs = new Map<string, MatchRecord[]>();
  for (const r of newest) if (!pinned.has(r.id) && r.story) runs.set(r.story.runId, [...(runs.get(r.story.runId) ?? []), r]);
  for (const run of runs.values()) {
    if (story.length + run.length > MAX_STORY_REPLAYS) {
      // The newest run alone is longer than the bucket: keep its newest matches.
      if (story.length === 0) story.push(...run.slice(0, MAX_STORY_REPLAYS));
      break;
    }
    story.push(...run);
  }
  const keep = new Set([...story, ...other].map(r => r.id));
  return newest.filter(r => pinned.has(r.id) || keep.has(r.id));
}

/** Whether a replay would stay once unpinned (it is inside its bucket's newest). */
export function keptWithoutPin(id: string, store: KeyValueStore | null = storage()): boolean {
  const pins = readPins(store).filter(pin => pin !== id);
  return pruneReplays(readReplays(store), pins).some(r => r.id === id);
}

function write(records: MatchRecord[], store: KeyValueStore | null): void {
  // Storage full: drop the oldest unpinned until it fits. The game itself is never affected.
  const pinned = new Set(readPins(store));
  records = [...records.filter(r => pinned.has(r.id)), ...records.filter(r => !pinned.has(r.id))];
  for (let keep = records.length; keep >= 0; keep -= 1) {
    try {
      store?.setItem(REPLAYS_KEY, JSON.stringify(records.slice(0, keep)));
      return;
    } catch {
      if (keep === 0) return;
    }
  }
}

/** Adds or replaces a replay, then prunes (pins, Story and other games each keep their own room). */
export function saveReplay(record: MatchRecord, store: KeyValueStore | null = storage()): MatchRecord[] {
  const rest = readReplays(store).filter(saved => saved.id !== record.id);
  const next = pruneReplays([record, ...rest], readPins(store));
  write(next, store);
  return next;
}

/** Removes a replay, and its pin. */
export function removeReplay(id: string, store: KeyValueStore | null = storage()): MatchRecord[] {
  const next = readReplays(store).filter(saved => saved.id !== id);
  write(next, store);
  if (readPins(store).includes(id)) pinReplay(id, false, store);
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
