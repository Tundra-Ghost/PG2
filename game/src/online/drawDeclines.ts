import type { Color, DrawDecline } from '@pigeon-chess/game-core';

/** A line in Moves and chat that is not a move, an event or chat: here, a declined draw offer. */
export interface FeedNote {
  id: string;
  ply: number;
  actor: string;
  text: string;
  mine: boolean;
}

/** Whoever declined, as the viewer reads it. */
function declineText(decline: DrawDecline, me: Color, opponentName: string): string {
  return decline.by === me ? 'You declined the draw.' : `${opponentName} declined the draw.`;
}

/** Every declined draw offer as a Moves and chat line (#1206). */
export function drawDeclineNotes(declines: readonly DrawDecline[], me: Color, opponentName: string): FeedNote[] {
  return declines.map(decline => ({
    id: decline.id,
    ply: decline.ply,
    actor: 'Draw offer',
    text: declineText(decline, me, opponentName),
    mine: decline.by === me,
  }));
}

/**
 * The newest decline, while it is still the latest thing in the game (no move since),
 * for the ticker. Null once a move is made.
 */
export function latestDecline(declines: readonly DrawDecline[], me: Color, opponentName: string, ply: number): string | null {
  const last = declines[declines.length - 1];
  return last && last.ply === ply ? declineText(last, me, opponentName) : null;
}

/** The status bar line for the side that offered: the opponent's decline, until the next move. */
export function declinedNotice(declines: readonly DrawDecline[], me: Color, opponentName: string, ply: number): string | null {
  const last = declines[declines.length - 1];
  return last && last.ply === ply && last.by !== me ? declineText(last, me, opponentName) : null;
}
