import { STALL_LEAVE_MS, type Color } from '@pigeon-chess/game-core';

export { STALL_LEAVE_MS };

/**
 * "Leave unrated" while the opponent holds up the draft or a start choice (Tailor's Choice).
 * `stall` is the snapshot's, received at local time `receivedAt`. Returns null when this seat
 * is not waiting on anyone; otherwise how long until the button shows (0: show it now).
 */
export function stallLeaveIn(
  stall: { stalling: Color[]; waitedMs: number } | null | undefined,
  myColor: Color | null,
  receivedAt: number,
  now: number,
): number | null {
  if (!stall || !myColor || stall.stalling.length === 0 || stall.stalling.includes(myColor)) return null;
  const waited = stall.waitedMs + Math.max(0, now - receivedAt);
  return Math.max(0, STALL_LEAVE_MS - waited);
}
