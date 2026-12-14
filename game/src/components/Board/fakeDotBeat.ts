/**
 * Recalculating… (rules v2): the beat between a picked fake dot and the turn passing (Board.tsx).
 * The pass goes out after `ms`, or at once when the board goes away mid-beat (leaving must not
 * make a fake pick free). It goes out only if the game is still the same game at the same move
 * and `allowed` still says yes: an Undo, a new game or the end of the game in between cancels it.
 */
export interface FakeBeat {
  /** Still waiting to pass. */
  readonly active: boolean;
  /** Pass now, if still allowed (the board is going away). */
  flush(): void;
}

interface Position {
  id: string;
  moveHistory: readonly unknown[];
}

export function startFakeBeat<S extends Position>(
  tapped: S,
  latest: () => S,
  allowed: (state: S) => boolean,
  pass: () => void,
  ms: number,
): FakeBeat {
  const at = { id: tapped.id, ply: tapped.moveHistory.length };
  let active = true;
  const run = () => {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    const now = latest();
    if (now.id === at.id && now.moveHistory.length === at.ply && allowed(now)) pass();
  };
  const timer = setTimeout(run, ms);
  return {
    get active() {
      return active;
    },
    flush: run,
  };
}
