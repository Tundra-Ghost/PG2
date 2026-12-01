/**
 * Whether leaving the online screen should ask the server to call things off: while still
 * searching, or right after a ranked match was found in this tab. The server decides; once
 * the game has started it says no and the game goes on as before.
 */
export function cancelOnLeave(searching: boolean, justMatched: boolean): boolean {
  return searching || justMatched;
}

/**
 * Sends the call-off when leaving needs one (see cancelOnLeave). Used by the in-app Back and
 * when the online screen goes away some other way, such as the browser or phone Back (#311).
 * Returns whether it sent.
 */
export function sendLeaveCancel(
  socket: { emit: (event: 'match:cancel', ack: () => void) => unknown } | null | undefined,
  searching: boolean,
  justMatched: boolean,
): boolean {
  if (!socket || !cancelOnLeave(searching, justMatched)) return false;
  socket.emit('match:cancel', () => undefined);
  return true;
}

/** What the online screen holds once its room is closed: nothing, so it shows the lobby. */
export const LOBBY = { roomId: null, color: null, snapshot: null } as const;
