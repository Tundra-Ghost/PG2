/**
 * Whether leaving the online screen should ask the server to call things off: while still
 * searching, or right after a ranked match was found in this tab. The server decides; once
 * the game has started it says no and the game goes on as before.
 */
export function cancelOnLeave(searching: boolean, justMatched: boolean): boolean {
  return searching || justMatched;
}

/** What the online screen holds once its room is closed: nothing, so it shows the lobby. */
export const LOBBY = { roomId: null, color: null, snapshot: null } as const;
