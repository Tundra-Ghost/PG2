/** A Story opponent's search longer than this gets a gentle progress cue on its badge. */
export const LONG_THINK_MS = 2000;

/**
 * How long after the bot's turn starts the "Thinking hard…" cue shows. The bot first waits on
 * purpose (`pauseMs`: a beat, or the VS intro when it opens), so the 2 s count starts after that.
 */
export function longThinkDelay(pauseMs: number): number {
  return Math.max(0, pauseMs) + LONG_THINK_MS;
}
