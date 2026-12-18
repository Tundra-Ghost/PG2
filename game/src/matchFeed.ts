import { PAYOFF_NAME } from './streak/streakText';
import type { GameEvent, GameState } from '@pigeon-chess/game-core';
import { MODIFIER_IDS, blackoutMovesLeft, getShownNotation, isHistoryBlackout, isMoveHidden, type Color } from '@pigeon-chess/game-core';
import { formatActorMove, formatEventMessage, type MatchChatEntry } from './matchChat';

export { boardDialogue, flushWaitingLines, formatActorMove, formatEventMessage, withWaitingLines, type MatchChatEntry } from './matchChat';

/**
 * The newest move or modifier event as one line, for the ticker under the
 * board. Follows the same rules as the log, so a side under 50 First Moves
 * can't read the moves here either.
 */
export function latestFeedLine(state: GameState, whiteLabel: string, blackLabel: string, viewer?: Color): string {
  const { moveHistory, eventHistory } = state;
  if (state.status === 'active' && isHistoryBlackout(state, viewer ?? state.turn)) {
    const left = blackoutMovesLeft(state);
    return `You cannot remember any moves. Memory returns in ${left} move${left === 1 ? '' : 's'}.`;
  }
  const lastEvent = eventHistory[eventHistory.length - 1];
  if (lastEvent && lastEvent.ply >= moveHistory.length) {
    return `${lastEvent.title}: ${formatEventMessage(lastEvent.message, whiteLabel, blackLabel)}`;
  }
  const lastMove = moveHistory[moveHistory.length - 1];
  if (!lastMove) return 'No moves yet.';
  const actor = lastMove.pieceMoved.color === 'white' ? whiteLabel : blackLabel;
  if (isMoveHidden(state, lastMove, viewer ?? state.turn)) return hiddenMoveText(state, moveHistory.length - 1, actor, viewer ?? state.turn);
  return formatActorMove(actor, lastMove.move.nuke ? PAYOFF_NAME : getShownNotation(state, lastMove, viewer ?? state.turn));
}

/** The log line for a move the viewer cannot see. */
export function hiddenMoveText(_state: GameState, _index: number, actor: string, _viewer: Color): string {
  return `${actor} moves in the dark.`;
}

export function getDerivedFeedOrder(
  state: GameState,
  chatEntries: MatchChatEntry[],
): number {
  const moveOrder = state.moveHistory.length * 100;
  const eventOrder = state.eventHistory.reduce(
    (max, event) => Math.max(max, event.ply * 100 + 50),
    0,
  );
  const chatOrder = chatEntries.reduce((max, entry) => Math.max(max, entry.order), 0);
  return Math.max(moveOrder, eventOrder, chatOrder);
}

export function getModifierEventBannerMessage(event: GameEvent, whiteLabel = 'White', blackLabel = 'Black'): string {
  const message = `${event.title}: ${formatEventMessage(event.message, whiteLabel, blackLabel)}`;
  if (message.length <= 120) return message;
  return `${message.slice(0, 117)}...`;
}

/** Commentary-only events never take the banner from a real board event. */
const LOW_PRIORITY_EVENT_IDS = new Set<string>([MODIFIER_IDS.reginaldBeak]);

/**
 * The event the banner should announce, given every event that arrived since
 * the last announced one. Returns null when nothing new arrived.
 */
export function pickBannerEvent(
  events: readonly GameEvent[],
  lastAnnouncedId: string | null,
): GameEvent | null {
  const lastIndex = lastAnnouncedId ? events.findIndex(event => event.id === lastAnnouncedId) : -1;
  const fresh = events.slice(lastIndex + 1);
  if (fresh.length === 0) return null;
  const important = fresh.filter(event => !LOW_PRIORITY_EVENT_IDS.has(event.modifierId));
  return important[important.length - 1] ?? fresh[fresh.length - 1];
}

/**
 * Dev scenarios (#1244): the card lines of a lesson's game so far, oldest first, worded as the match
 * feed words them, with the sides named White and Black. Like the feed, it hides card lines during a
 * 50 First Moves blackout (except that card's own) and skips events before the first move (ply 0).
 * The lesson player has no feed of its own.
 */
export function cardEventLines(state: GameState): string[] {
  const blackout = state.status === 'active' && isHistoryBlackout(state, 'white');
  return state.eventHistory
    .filter(event => event.message && event.ply > 0 && (!blackout || event.modifierId === MODIFIER_IDS.fiftyFirstMoves))
    .map(event => `${event.title}: ${formatEventMessage(event.message!, 'White', 'Black')}`);
}

/** The card lines a lesson shows: only dev scenarios (ids starting "dev:") get them; real lessons get null. */
export function devScenarioEventLines(lessonId: string, state: GameState): string[] | null {
  return lessonId.startsWith('dev:') ? cardEventLines(state) : null;
}
