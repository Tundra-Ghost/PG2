/**
 * The "Finding your table…" wait: a room opened by link or Resume shows the loading screen until
 * the room arrives. These are its rules, kept apart from React so they can be tested.
 */

export interface FindingInput {
  /** The room this screen holds, once the server has seated the player. */
  roomId: string | null;
  /** Whether a game state has arrived. */
  hasState: boolean;
  /** The error the room shows now, if any. */
  error: string | null;
  /** The error that was already showing when the ask began. */
  errorAtAsk: string | null;
  connection: 'connecting' | 'online' | 'offline';
}

/**
 * Whether the wait ends, and the error to compare against next time. An error that was already
 * showing when the ask began does not end it. Once the error clears (a fresh join clears it),
 * the same words again are a new answer and do end it.
 */
export function findingStep(input: FindingInput): { stop: boolean; errorAtAsk: string | null } {
  const errorAtAsk = input.error ? input.errorAtAsk : null;
  const newError = Boolean(input.error) && input.error !== errorAtAsk;
  const stop = Boolean(input.roomId) || input.hasState || newError || input.connection === 'offline';
  return { stop, errorAtAsk };
}

/** Back from the wait: leave the room first (so a late answer cannot pull the player in), then go back. */
export function backFromFinding(room: { leave: () => void }, onBack: () => void): void {
  room.leave();
  onBack();
}
