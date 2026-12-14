import type { StreakRules } from '../engine/streak';
import type { Color, GameState, Move, Square } from '../engine/types';
import type { TimeControlId } from '../clock/clock';
import type { SkinChoice } from '../cosmetics/skins';
import { isRulesVersions, type RulesVersions } from '../engine/rulesVersions';
import type { BoonPick } from '../engine/boons';

/**
 * Match replays (#274). A finished game is kept as its seed, its drafted
 * cards and every action, then played again through the engine. A replay
 * never stores positions, so it shows exactly what the rules did.
 *
 * This file holds the record shape only, with no engine, so the menu can read
 * the Replays list without loading the game (#243). The replay itself is in `replay.ts`.
 */

/** One thing that changed the game. Replayed in order to rebuild it. */
export type ReplayAction =
  | { t: 'move'; move: Move }
  | { t: 'shoo' }
  /** MOD-D007 Recalculating… (rules version 2): a fake dot picked, the turn passes. */
  | { t: 'recalc'; from: Square; to: Square }
  | { t: 'touch'; square: Square }
  /** MOD-C015 Ctrl+Z: undo the last round. */
  | { t: 'undo' }
  /** The chess clock ran out for this side (#255). Ends the game. */
  | { t: 'flag'; color: Color }
  | { t: 'resign'; color: Color }
  /** Both players agreed to a draw. */
  | { t: 'draw' }
  /** Online: the game sat untouched until it expired. The side to move loses. */
  | { t: 'abandon' }
  /** Story bosses: a choice made outside the rules, e.g. the Archivist's Script (engine/bossChoice.ts). */
  | { t: 'bossChoice'; choice: { id: string; data: unknown } }
  /** Story: Viktor plays a Match Napkin before his move (engine/napkins.ts). */
  | { t: 'napkin'; id: string; targets: Square[] };

export type ReplayKind = 'bot' | 'local' | 'online';

/** Bump when the shape or the replay rules change. Older records are dropped. */
export const REPLAY_VERSION = 1;

/** A finished game, ready to watch again. */
export interface MatchRecord {
  v: typeof REPLAY_VERSION;
  id: string;
  kind: ReplayKind;
  /** ISO times. */
  startedAt: string;
  finishedAt: string;
  /** Display names. */
  players: Record<Color, string>;
  /** The seat this device played. Null for a local game, where one device played both. */
  seat: Color | null;
  prngSeed: number;
  /** Drafted cards, by the side that drafted them. */
  modifiers: Record<Color, string[]>;
  actions: ReplayAction[];
  status: GameState['status'];
  winner: Color | 'draw' | null;
  timeControl: TimeControlId;
  /** Bot games: which bot. */
  bot?: string;
  /** Each side's skin packs (#245) when the game was played, so the replay looks the same. Looks only. */
  skins?: Partial<Record<Color, SkinChoice>>;
  /** Story matches: the match relics each side brought (engine/relics.ts). */
  relics?: Partial<Record<Color, string[]>>;
  /** Story matches: the match Boons each side brought, targets from White's side (engine/boons.ts). */
  boons?: Partial<Record<Color, BoonPick[]>>;
  /** Story matches: the run it belongs to, so the Replays list can group a run's matches. */
  story?: StoryReplayTag;
  /** Story matches on a version 3 run: Napkins were on for this side (engine/napkins.ts). */
  napkins?: { side: Color; boss?: boolean };
  /** The capture streak rules the game played with (engine/streak.ts). Missing: off. */
  streak?: StreakRules;
  /**
   * Card rules versions the game was played under (engine/rulesVersions.ts), so it
   * replays the same after a card changes. Missing on records from before versions.
   */
  rules?: RulesVersions;
  /**
   * Timed games: each side's clock (ms left) right after each action, one entry per
   * action (null where no clock ran yet). Missing on older records and untimed games.
   */
  clocks?: (ClockStamp | null)[];
}

/** Each side's time left (ms) at one point of a game. */
export type ClockStamp = Record<Color, number>;

/** Which Story run and floor a replay comes from. */
export interface StoryReplayTag {
  runId: string;
  tower: number;
  /** Missing on a match saved mid-play by an older build. */
  floor?: number;
  /** The Tower's boss fight. */
  boss?: boolean;
  /** Set on the match that ended the run: the boss beaten, or the run lost. */
  end?: 'cleared' | 'lost';
}

function isStoryTag(value: unknown): value is StoryReplayTag {
  const tag = value as StoryReplayTag | null;
  if (!tag || typeof tag !== 'object') return false;
  if (typeof tag.runId !== 'string' || !tag.runId || tag.runId.length > 80) return false;
  if (!Number.isInteger(tag.tower) || (tag.floor !== undefined && !Number.isInteger(tag.floor))) return false;
  if (tag.boss !== undefined && typeof tag.boss !== 'boolean') return false;
  return tag.end === undefined || tag.end === 'cleared' || tag.end === 'lost';
}

const COLORS = ['white', 'black'] as const;
const STATUSES: readonly GameState['status'][] = ['active', 'checkmate', 'draw', 'resigned', 'abandoned', 'timeout'];
const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string');
const isColor = (value: unknown): value is Color => value === 'white' || value === 'black';

const isBoonPick = (value: unknown): value is BoonPick => {
  const pick = value as BoonPick | null;
  return !!pick && typeof pick === 'object' && typeof pick.id === 'string' && pick.id.length <= 60
    && (pick.target === undefined || (typeof pick.target === 'string' && /^[a-l]([1-9]|10)$/.test(pick.target)));
};

/** Match Boons per side, well formed (engine/boons.ts). */
export function isBoonLists(value: unknown): value is Partial<Record<Color, BoonPick[]>> {
  const boons = value as Partial<Record<Color, unknown>> | null;
  if (!boons || typeof boons !== 'object') return false;
  return COLORS.every(c => boons[c] === undefined || (Array.isArray(boons[c]) && (boons[c] as unknown[]).length <= 20 && (boons[c] as unknown[]).every(isBoonPick)));
}

export function isReplayAction(value: unknown): value is ReplayAction {
  const action = value as ReplayAction | null;
  if (!action || typeof action !== 'object') return false;
  switch (action.t) {
    case 'shoo':
    case 'undo':
    case 'draw':
    case 'abandon':
      return true;
    case 'touch':
      return typeof action.square === 'string';
    case 'recalc':
      return typeof action.from === 'string' && typeof action.to === 'string';
    case 'flag':
    case 'resign':
      return isColor(action.color);
    case 'move': {
      const move = action.move as Move | undefined;
      return typeof move?.from === 'string' && typeof move?.to === 'string' && isColor(move?.playerColor);
    }
    case 'napkin':
      return typeof action.id === 'string' && action.id.length <= 60 && Array.isArray(action.targets) && action.targets.length <= 4
        && action.targets.every(sq => typeof sq === 'string' && sq.length <= 4);
    case 'bossChoice': {
      const choice = action.choice as { id?: unknown; data?: unknown } | undefined;
      if (!choice || typeof choice.id !== 'string' || choice.id.length > 60) return false;
      try {
        const json = JSON.stringify(choice.data);
        return json !== undefined && json.length <= 4000;
      } catch {
        return false;
      }
    }
    default:
      return false;
  }
}

/** A record from this build, well formed. Anything else is dropped. */
export function isMatchRecord(value: unknown): value is MatchRecord {
  const record = value as MatchRecord | null;
  if (!record || typeof record !== 'object' || record.v !== REPLAY_VERSION) return false;
  if (typeof record.id !== 'string' || !record.id) return false;
  if (record.kind !== 'bot' && record.kind !== 'local' && record.kind !== 'online') return false;
  if (typeof record.startedAt !== 'string' || typeof record.finishedAt !== 'string') return false;
  if (!record.players || !COLORS.every(c => typeof record.players[c] === 'string')) return false;
  if (record.seat !== null && !isColor(record.seat)) return false;
  if (!Number.isInteger(record.prngSeed)) return false;
  if (!record.modifiers || !COLORS.every(c => isStringList(record.modifiers[c]))) return false;
  if (!Array.isArray(record.actions) || !record.actions.every(isReplayAction)) return false;
  if (record.relics !== undefined && (typeof record.relics !== 'object' || !record.relics || !COLORS.every(c => record.relics![c] === undefined || isStringList(record.relics![c])))) return false;
  if (record.boons !== undefined && !isBoonLists(record.boons)) return false;
  if (record.napkins !== undefined && (!record.napkins || typeof record.napkins !== 'object' || !isColor(record.napkins.side) || (record.napkins.boss !== undefined && typeof record.napkins.boss !== 'boolean'))) return false;
  if (record.story !== undefined && !isStoryTag(record.story)) return false;
  if (record.streak !== undefined && record.streak !== 'show' && record.streak !== 'on') return false;
  if (record.rules !== undefined && !isRulesVersions(record.rules)) return false;
  // A damaged clock list is dropped, never the game: the replay still plays without clocks.
  if (record.clocks !== undefined && !isClockLog(record.clocks, record.actions.length)) delete (record as { clocks?: unknown }).clocks;
  if (!STATUSES.includes(record.status)) return false;
  if (record.winner !== null && record.winner !== 'draw' && !isColor(record.winner)) return false;
  return typeof record.timeControl === 'string';
}

/** One clock entry per action: null, or both sides' time left as whole ms. */
function isClockLog(value: unknown, actions: number): boolean {
  if (!Array.isArray(value) || value.length !== actions) return false;
  return value.every(c => c === null || (typeof c === 'object' && COLORS.every(color => Number.isInteger((c as ClockStamp)[color]) && (c as ClockStamp)[color] >= 0)));
}

/** Who won a finished game. An abandoned game is lost by the side that stopped moving. Null while it runs. */
export function matchWinner(
  state: Pick<GameState, 'status' | 'turn' | 'resignedBy' | 'timedOut'>,
): Color | 'draw' | null {
  const other = (color: Color | undefined): Color => (color === 'white' ? 'black' : 'white');
  switch (state.status) {
    case 'checkmate':
    case 'abandoned':
      return other(state.turn);
    case 'resigned':
      return other(state.resignedBy);
    case 'timeout':
      return other(state.timedOut);
    case 'draw':
      return 'draw';
    default:
      return null;
  }
}
