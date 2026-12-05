/**
 * Move-rule curses (modifiers/move-rules.ts) stay out of validation while
 * something is only measuring which moves exist: the rules themselves, and a
 * wall or flock asking whether it would trap a King (engine/barriers.ts).
 * Kept in the engine so both can share it without an import cycle.
 */
let measuring = false;

/** True while moves are being measured: move rules do not apply. */
export function measuringMoves(): boolean {
  return measuring;
}

/** Runs `fn` with move rules off. Nested calls keep them off until the outer one ends. */
export function withMoveRulesOff<T>(fn: () => T): T {
  if (measuring) return fn();
  measuring = true;
  try {
    return fn();
  } finally {
    measuring = false;
  }
}
