import type { Color, Move, Square, TimeControlId } from '@pigeon-chess/game-core';
import type { BotId } from './opponents';
import type { MatchMode } from './profile';
import { gameRules, isRulesVersions, type RulesVersions } from './gameCoreLite';

/**
 * Bot games in progress, kept in localStorage so a reload or a closed tab
 * does not lose them. We save the seed, the draft and the list of actions,
 * then rebuild the state through game-core (`savedBotReplay.ts`, loaded with the game). A raw state blob could drift
 * between builds; a replay stays exact.
 */
const SAVED_KEY = 'pigeon-chess-bot-games';
/** Bump when the saved shape or the replay rules change. Older saves are dropped. */
export const SAVE_VERSION = 1;
export const MAX_SAVED_GAMES = 20;

const BOT_IDS: readonly BotId[] = ['egg', 'chick', 'pigeon', 'magnus'];

export type BotSelectMode = 'run' | 'quick' | 'practice';

/** One thing a player did to the board. Replayed in order to rebuild the game. */
export type SavedAction =
  | { t: 'move'; move: Move }
  | { t: 'shoo' }
  /** MOD-D007 Recalculating… (rules version 2): a fake dot picked, the turn passes. */
  | { t: 'recalc'; from: Square; to: Square }
  | { t: 'touch'; square: Square }
  /** MOD-C015 Ctrl+Z: undo the last round. */
  | { t: 'undo' }
  /** The chess clock ran out for this side (#255). Ends the game. */
  | { t: 'flag'; color: Color }
  /** Story bosses: a choice made outside the rules, e.g. the Archivist's Script. */
  | { t: 'bossChoice'; choice: { id: string; data: unknown } }
  /** Story: Viktor plays a Match Napkin before his move (engine/napkins.ts). */
  | { t: 'napkin'; id: string; targets: Square[] };

export type DraftTurn = 'player' | 'opponent' | 'done';

/** The modifier draft so far. The random source is a seed plus how many draws it has made. */
export interface DraftSnapshot {
  playerIds: string[];
  botIds: string[];
  turn: DraftTurn;
  randomLocked: boolean;
  seed: number;
  draws: number;
}

export interface SavedMatch {
  prngSeed: number;
  playerModifierIds: string[];
  botModifierIds: string[];
  actions: SavedAction[];
  /** The chess clock when last saved (#312). Missing: the game plays untimed. */
  clock?: SavedClock;
  /** Relics and Trinkets the player brought. Missing: none. */
  relics?: string[];
  /** The capture streak rules the game started with. Missing: off. */
  streak?: 'show' | 'on';
  /** Card rules versions the game is played under (docs/replays.md). Missing: today's. */
  rules?: RulesVersions;
}

/** Time left per side when the game was saved. Time does not count while the game is closed. */
export interface SavedClock {
  control: TimeControlId;
  remaining: Record<Color, number>;
}

const TIMED_CONTROLS: readonly string[] = ['bullet', 'blitz', 'rapid'];

function isClock(value: unknown): value is SavedClock {
  const clock = value as SavedClock | null;
  const ms = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  return (
    !!clock &&
    typeof clock === 'object' &&
    TIMED_CONTROLS.includes(clock.control) &&
    ms(clock.remaining?.white) &&
    ms(clock.remaining?.black)
  );
}

export interface SavedBotGame {
  v: typeof SAVE_VERSION;
  /** Also the game state's id once the match starts. */
  id: string;
  bot: BotId;
  mode: BotSelectMode;
  matchMode: MatchMode;
  startedAt: string;
  updatedAt: string;
  /** Set while the draft runs. */
  draft?: DraftSnapshot;
  /** Set once the match has started. */
  match?: SavedMatch;
  /** Your side, chosen when the bot was picked. Missing: White (every save before the colour choice). */
  color?: 'black';
  /** For the Ongoing games list only. The replay never reads it. */
  summary?: SavedSummary;
}

export interface SavedSummary {
  turn: 'white' | 'black';
  /** Moves played so far (plies). */
  moves: number;
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): KeyValueStore | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string');

function isAction(value: unknown): value is SavedAction {
  const action = value as SavedAction | null;
  if (!action || typeof action !== 'object') return false;
  if (action.t === 'shoo' || action.t === 'undo') return true;
  if (action.t === 'touch') return typeof action.square === 'string';
  if (action.t === 'recalc') return typeof action.from === 'string' && typeof action.to === 'string';
  if (action.t === 'move') {
    const move = action.move as Move | undefined;
    return typeof move?.from === 'string' && typeof move?.to === 'string' && typeof move?.playerColor === 'string';
  }
  return false;
}

function isDraft(value: unknown): value is DraftSnapshot {
  const draft = value as DraftSnapshot | null;
  return (
    !!draft &&
    isStringList(draft.playerIds) &&
    isStringList(draft.botIds) &&
    (draft.turn === 'player' || draft.turn === 'opponent' || draft.turn === 'done') &&
    typeof draft.randomLocked === 'boolean' &&
    Number.isInteger(draft.seed) &&
    Number.isInteger(draft.draws) &&
    draft.draws >= 0
  );
}

function isMatch(value: unknown): value is SavedMatch {
  const match = value as SavedMatch | null;
  return (
    !!match &&
    Number.isInteger(match.prngSeed) &&
    isStringList(match.playerModifierIds) &&
    isStringList(match.botModifierIds) &&
    Array.isArray(match.actions) &&
    match.actions.every(isAction) &&
    (match.clock === undefined || isClock(match.clock)) &&
    (match.relics === undefined || isStringList(match.relics)) &&
    (match.streak === undefined || match.streak === 'show' || match.streak === 'on') &&
    (match.rules === undefined || isRulesVersions(match.rules))
  );
}

/** A save from this build, well formed. Anything else (an older version, a hand edit) is dropped. */
function isSavedGame(value: unknown): value is SavedBotGame {
  const game = value as SavedBotGame | null;
  if (!game || typeof game !== 'object') return false;
  if (game.v !== SAVE_VERSION) return false;
  if (typeof game.id !== 'string' || !BOT_IDS.includes(game.bot)) return false;
  if (game.mode !== 'run' && game.mode !== 'quick' && game.mode !== 'practice') return false;
  if (game.matchMode !== 'story' && game.matchMode !== 'quick') return false;
  if (typeof game.startedAt !== 'string' || typeof game.updatedAt !== 'string') return false;
  if (game.match !== undefined) return isMatch(game.match);
  return isDraft(game.draft);
}

/** Saved games, last played first. */
export function readSavedGames(store: KeyValueStore | null = storage()): SavedBotGame[] {
  try {
    const raw = store?.getItem(SAVED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedGame).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

function write(games: SavedBotGame[], store: KeyValueStore | null): void {
  try {
    store?.setItem(SAVED_KEY, JSON.stringify(games));
  } catch {
    // Storage full or blocked: the game still plays, it just can't be resumed.
  }
}

/**
 * Adds or replaces a save. Keeps the newest MAX_SAVED_GAMES and returns the
 * ones pushed out, so a started match that is dropped can still count as abandoned.
 */
export function saveGame(game: SavedBotGame, store: KeyValueStore | null = storage()): SavedBotGame[] {
  const rest = readSavedGames(store).filter(saved => saved.id !== game.id);
  const all = [game, ...rest];
  write(all.slice(0, MAX_SAVED_GAMES), store);
  return all.slice(MAX_SAVED_GAMES);
}

/** Updates only the clock of a saved match, e.g. after a move's increment or when the tab closes. */
export function saveClock(id: string, clock: SavedClock, store: KeyValueStore | null = storage()): void {
  const save = findSavedGame(id, store);
  if (!save?.match) return;
  saveGame({ ...save, match: { ...save.match, clock } }, store);
}

export function removeSavedGame(id: string, store: KeyValueStore | null = storage()): SavedBotGame[] {
  const next = readSavedGames(store).filter(saved => saved.id !== id);
  write(next, store);
  return next;
}

export function findSavedGame(id: string, store: KeyValueStore | null = storage()): SavedBotGame | null {
  return readSavedGames(store).find(saved => saved.id === id) ?? null;
}

/**
 * The saved draft under `id`, if it is still a draft (not yet a match).
 * Browser Back into a left draft reopens this instead of starting a second one.
 */
export function findSavedDraft(id: string | null, store: KeyValueStore | null = storage()): SavedBotGame | null {
  if (!id) return null;
  const save = findSavedGame(id, store);
  return save?.draft && !save.match ? save : null;
}

/** A short random id that works without crypto.randomUUID (plain http on a phone). */
export function newSaveId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

/** The card rules versions to keep with a save, so it resumes under the rules it started with. */
export function savedRules(state: { rules?: RulesVersions }, cards: string[]): { rules?: RulesVersions } {
  const rules = gameRules(state, cards);
  return rules ? { rules } : {};
}
