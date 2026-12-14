import type { ChatMessage, Color, DrawDecline } from '@pigeon-chess/game-core';

/** A line in Moves and chat that is not a move, an event or chat: here, a declined draw offer. */
export interface FeedNote {
  id: string;
  ply: number;
  /** Feed order (MoveHistory): moves at ply * 100, events just after, chat from ply * 100 + 60. */
  order: number;
  actor: string;
  text: string;
  mine: boolean;
}

/** Whoever declined, as the viewer reads it. */
function declineText(decline: DrawDecline, me: Color, opponentName: string): string {
  return decline.by === me ? 'You declined the draw.' : `${opponentName} declined the draw.`;
}

/**
 * Every declined draw offer as a Moves and chat line (#1206), after its move and among that
 * ply's chat by time: a line sent before the decline stays above it.
 */
export function drawDeclineNotes(declines: readonly DrawDecline[], me: Color, opponentName: string, chat: readonly ChatMessage[] = []): FeedNote[] {
  return declines.map(decline => {
    const chatBefore = chat.filter(message => message.ply === decline.ply && message.at <= decline.at).length;
    return {
      id: decline.id,
      ply: decline.ply,
      // Chat at this ply sits at +60, +61, …: the decline goes just before the first line sent after it.
      order: decline.ply * 100 + 60 + Math.min(chatBefore, 39) - 0.5,
      actor: 'Draw offer',
      text: declineText(decline, me, opponentName),
      mine: decline.by === me,
    };
  });
}

/**
 * The newest decline while it is still the latest thing in the game: no move since, no new
 * offer open, and no Ctrl+Z since (the board may be back on its ply, but it is old news).
 */
function current(declines: readonly DrawDecline[], ply: number, offerOpen: boolean): DrawDecline | null {
  const last = declines[declines.length - 1];
  return last && last.ply === ply && !offerOpen && !last.old ? last : null;
}

/** The ticker line for both sides, until the next move or offer. */
export function latestDecline(declines: readonly DrawDecline[], me: Color, opponentName: string, ply: number, offerOpen = false): string | null {
  const last = current(declines, ply, offerOpen);
  return last ? declineText(last, me, opponentName) : null;
}

/** The status bar line for the side that offered: the opponent's decline, until the next move or offer. */
export function declinedNotice(declines: readonly DrawDecline[], me: Color, opponentName: string, ply: number, offerOpen = false): string | null {
  const last = current(declines, ply, offerOpen);
  return last && last.by !== me ? declineText(last, me, opponentName) : null;
}
