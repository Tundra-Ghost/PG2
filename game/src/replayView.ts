import { PAYOFF_NAME } from './streak/streakText';
import {
  getShownNotation,
  modifierRegistry,
  quirkAbilityFor,
  olderRuleChanges,
  redactForViewer,
  replayRecord,
  TIME_CONTROLS,
  type Color,
  type GameState,
  type MatchRecord,
  type ReplayAction,
} from '@pigeon-chess/game-core';
import { formatEventMessage } from './matchChat';

/**
 * The replay viewer's data (#274): every position of a finished game, as
 * the record's seat saw it and with everything shown, plus one line per step.
 */

export interface ReplayStep {
  /** The frame this step leads to (1 is the first action). */
  frame: number;
  side: Color | null;
  /** The move number this step belongs to, e.g. 3 for "3. Nf3". */
  moveNumber: number;
  label: string;
  /** Card events this step set off, in plain words. */
  events: string[];
}

export interface ReplayView {
  /** Full positions: frame 0 is the start, frame i follows action i. */
  frames: GameState[];
  /** The same positions as the seat saw them. Null when there is no seat (a local game, a shared link). */
  seatFrames: GameState[] | null;
  /** The seat's steps, or the full ones with no seat. */
  steps: ReplayStep[];
  /** Every step with nothing hidden, for Reveal all. */
  fullSteps: ReplayStep[];
  /** Cards this game plays under older rules (docs/replays.md), named for a note. Empty when the rules are today's. */
  olderRules: string[];
}

const SIDE_NAME: Record<Color, string> = { white: 'White', black: 'Black' };

function stepLabel(action: ReplayAction, before: GameState, after: GameState, viewer: Color | null): string {
  switch (action.t) {
    case 'shoo':
      return 'Shoos Gerald';
    case 'recalc':
      return 'Recalculating… (turn lost)';
    case 'undo':
      return 'Ctrl+Z';
    case 'touch':
      return 'Touches a piece';
    case 'flag':
      return 'Out of time';
    case 'resign':
      return 'Resigns';
    case 'draw':
      return 'Draw agreed';
    case 'abandon':
      return 'Game abandoned';
    case 'move': {
      if (after.moveHistory.length > before.moveHistory.length) {
        const record = after.moveHistory[after.moveHistory.length - 1];
        if (record.hidden) return 'Hidden move';
        if (record.move.nuke) return PAYOFF_NAME;
        return viewer ? getShownNotation(after, record, viewer) : record.notation;
      }
      // An enemy ability used out of the seat's sight stays hidden, like its event.
      if (viewer && action.move.playerColor !== viewer && !before.pieces.has(action.move.from)) return 'Hidden move';
      if (!action.move.ability) return 'Ability';
      // A Quirk choice (Flag It, Carrier Pigeon) says its own name.
      const quirk = quirkAbilityFor(before, action.move.ability, action.move.playerColor);
      if (quirk) return quirk.label;
      return modifierRegistry.get(action.move.ability)?.name ?? 'Ability';
    }
    default:
      return '';
  }
}

function actorOf(action: ReplayAction, before: GameState): Color | null {
  if (action.t === 'move') return action.move.playerColor;
  if (action.t === 'flag' || action.t === 'resign') return action.color;
  if (action.t === 'draw') return null;
  return before.turn;
}

function buildSteps(
  frames: GameState[],
  actions: readonly ReplayAction[],
  viewer: Color | null,
  players: Record<Color, string>,
): ReplayStep[] {
  return actions.map((action, i) => {
    const before = frames[i];
    const after = frames[i + 1];
    const seen = new Set(before.eventHistory.map(event => event.id));
    const events = after.eventHistory
      .filter(event => !seen.has(event.id) && event.message)
      .map(event => `${event.title}: ${formatEventMessage(event.message, players.white, players.black)}`);
    return {
      frame: i + 1,
      side: actorOf(action, before),
      moveNumber: before.flags.fullMoveNumber,
      label: stepLabel(action, before, after, viewer),
      events,
    };
  });
}

/** Builds the replay, or null if this build can no longer play it. */
export function buildReplayView(record: MatchRecord): ReplayView | null {
  // Played under the card rules it was played with, even after a card changed.
  const played = replayRecord(record);
  if (!played) return null;
  const { frames } = played;
  const olderRules = [...new Set(olderRuleChanges(played.older).map(change => modifierRegistry.get(change.card)?.name ?? change.card))];
  const fullSteps = buildSteps(frames, record.actions, null, record.players);
  const seat = record.seat;
  if (!seat) return { frames, seatFrames: null, steps: fullSteps, fullSteps, olderRules };
  // Events stay readable if they were in sight when they happened, as in the live game.
  const eventShown = new Map<string, boolean>();
  const seatFrames = frames.map(frame => redactForViewer(frame, seat, { eventShown }));
  return { frames, seatFrames, steps: buildSteps(seatFrames, record.actions, seat, record.players), fullSteps, olderRules };
}

/** "Ada won by checkmate", "Draw by agreement", for the replay header. */
export function resultLine(record: MatchRecord, end: GameState): string {
  const winner = record.winner;
  // Two guests share a name: say which side won.
  const same = record.players.white === record.players.black;
  const name = (color: Color) => (same ? `${record.players[color]} (${SIDE_NAME[color]})` : record.players[color] || SIDE_NAME[color]);
  if (winner === 'draw') {
    const reason = end.drawReason;
    if (reason === 'agreement') return 'Draw by agreement';
    if (reason === 'stalemate') return 'Draw by stalemate';
    if (reason === 'threefold') return 'Draw by repetition';
    if (reason === '50-move') return 'Draw by the 50-move rule';
    if (reason === 'insufficient') return 'Draw: not enough pieces to mate';
    if (reason === 'timeout-insufficient') return 'Draw: time ran out with nothing to mate';
    return 'Draw';
  }
  if (!winner) return 'Unfinished';
  // A game left until it expired: say who stopped playing when the record names them.
  if (record.status === 'abandoned') {
    const loser: Color = winner === 'white' ? 'black' : 'white';
    return record.players[loser] ? `Abandoned: ${name(loser)} stopped playing, so ${name(winner)} won.` : `Abandoned: ${name(winner)} was given the win.`;
  }
  const last = record.actions[record.actions.length - 1];
  const how = last?.t === 'move' && last.move.nuke
    ? `by ${PAYOFF_NAME}`
    : record.status === 'checkmate'
      ? 'by checkmate'
      : record.status === 'resigned'
        ? 'by resignation'
        : record.status === 'timeout'
          ? 'on time'
          : '';
  return `${name(winner)} won ${how}`.trim();
}

/** Autoplay speeds and the time each step stays on screen. */
export const REPLAY_SPEEDS = [
  { id: 'slow', label: '0.5x', ms: 2000 },
  { id: 'normal', label: '1x', ms: 1000 },
  { id: 'fast', label: '2x', ms: 500 },
  { id: 'fastest', label: '4x', ms: 250 },
] as const;

/**
 * Each side's clock at a frame of a timed game: the times kept right after that
 * action. Null at the start, before the clock ran, and for replays without clocks
 * (older records, untimed games), which play back as before.
 */
export function clockAt(record: Pick<MatchRecord, 'clocks' | 'timeControl'>, frame: number): Record<Color, number> | null {
  if (!record.clocks) return null;
  // The start position shows the full time, so the clocks never pop in after the first move.
  const full = TIME_CONTROLS[record.timeControl]?.initialMs ?? 0;
  const start = full > 0 ? { white: full, black: full } : null;
  if (frame <= 0) return start;
  return record.clocks[frame - 1] ?? start;
}
