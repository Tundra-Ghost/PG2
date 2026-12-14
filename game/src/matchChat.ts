import type { GameState } from '@pigeon-chess/game-core';

/**
 * The match chat helpers the menu needs. Kept apart from `matchFeed.ts`, which
 * needs the engine and loads with the game (#243).
 */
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
 * stays away (#817): waiting lines are already in Moves and chat (withWaitingLines),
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
