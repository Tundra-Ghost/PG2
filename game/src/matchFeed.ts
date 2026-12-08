import type { GameEvent, GameState } from '@pigeon-chess/game-core';
import { MODIFIER_IDS, blackoutMovesLeft, getShownNotation, isHistoryBlackout, isMoveHidden, type Color } from '@pigeon-chess/game-core';

export interface MatchChatEntry {
  id: string;
  order: number;
  ply: number;
  author: string;
  text: string;
  source: 'player' | 'bot';
  /** Shown under a non-player line instead of "Bot", e.g. "Opponent" online. */
  sourceLabel?: string;
  avatarLabel: string;
  avatarIcon?: string | null;
  portraitSrc?: string | null;
  portraitSlotLabel?: string;
  dialogueTheme?: 'player' | 'chick' | 'measured' | 'grandmaster' | 'npc';
  dialogueExpression?: 'neutral' | 'shocked' | 'smug' | 'frustrated';
  shownInDialogue?: boolean;
  /** Spoken in the dialogue box as it arrived, so it does not count as unread. */
  spokenLive?: boolean;
}

/**
 * The chat list to show. Once the match is over, lines still waiting in the
 * speech bubble show at once, not after the bubble's timer. The bubble still
 * adds them for real when it closes; a line already in the chat is not repeated.
 */
export function withWaitingLines(
  chat: MatchChatEntry[],
  pending: MatchChatEntry | null,
  queue: MatchChatEntry[],
  status: GameState['status'],
): MatchChatEntry[] {
  if (status === 'active' || status === 'draft' || (!pending && queue.length === 0)) return chat;
  const waiting = [...(pending ? [pending] : []), ...queue]
    .filter(entry => !chat.some(shown => shown.id === entry.id))
    .map(entry => ({ ...entry, shownInDialogue: true, spokenLive: true }));
  return waiting.length ? [...chat, ...waiting] : chat;
}

/**
 * The line for the speech box over the board. Once the match is over the box
 * stays away (#817): waiting lines are already in Moves & Chat (withWaitingLines),
 * so See board shows the final position clean, with nothing popping over it.
 */
export function boardDialogue(pending: MatchChatEntry | null, status: GameState['status']): MatchChatEntry | null {
  return status === 'active' || status === 'draft' ? pending : null;
}

/**
 * A finished match's chat with the waiting lines added for real, or null when
 * nothing waits or the match is still on. App then empties the speech box.
 */
export function flushWaitingLines(
  chat: MatchChatEntry[],
  pending: MatchChatEntry | null,
  queue: MatchChatEntry[],
  status: GameState['status'],
): MatchChatEntry[] | null {
  if (status === 'active' || status === 'draft' || (!pending && queue.length === 0)) return null;
  return withWaitingLines(chat, pending, queue, status);
}

export function formatActorMove(label: string, notation: string): string {
  return label === 'You' ? `${label} play: ${notation}` : `${label} plays: ${notation}`;
}

export function formatEventMessage(message: string, whiteLabel: string, blackLabel: string): string {
  return message
    // "the white pawn" reads "Name's pawn", not "the Name's pawn". Only a
    // lowercase side name is a possessive; "White shoos Gerald" stays a subject.
    .replace(/\b(?:[Tt]he )?white ([a-z_]+)/g, `${whiteLabel}'s $1`)
    .replace(/\b(?:[Tt]he )?black ([a-z_]+)/g, `${blackLabel}'s $1`)
    .replace(/\bwhite\b/gi, whiteLabel)
    .replace(/\bblack\b/gi, blackLabel);
}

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
  return formatActorMove(actor, getShownNotation(state, lastMove, viewer ?? state.turn));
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
