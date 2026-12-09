/** The longest a piece waits for another to land, in tween time (Animation Speed scales it too). */
export const LANDING_WAIT_MS = 500;

/**
 * How long a piece setting off waits for the pieces still landing (each one's time left):
 * until the last is down, never more than `cap`. Nothing landing: no wait.
 */
export function landingDelay(left: readonly number[], cap: number = LANDING_WAIT_MS): number {
  return Math.min(cap, Math.max(0, ...left));
}
