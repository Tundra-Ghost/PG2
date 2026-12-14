/**
 * Idle sleep for the 2D board's Phaser loop (phone battery). Kept apart from
 * the scene so the rules can be tested without a canvas.
 */

/** Frames with nothing moving before the loop stops. */
export const QUIET_FRAMES = 10;

/** The part of Phaser's TimeStep this uses. */
export interface SleepLoop {
  running: boolean;
  sleep(): void;
  wake(): void;
}

/** Counts quiet frames and puts the loop to sleep; wakes it again on any change. */
export class IdleSleep {
  private quiet = 0;

  constructor(
    private readonly loop: () => SleepLoop | undefined,
    private readonly quietFrames = QUIET_FRAMES,
  ) {}

  /**
   * Called once per frame. `busy`: something moves or waits on a timer.
   * Returns true on the frame the loop goes to sleep (that frame still renders).
   */
  frame(busy: boolean): boolean {
    const loop = this.loop();
    if (!loop?.running) return false;
    if (busy) {
      this.quiet = 0;
      return false;
    }
    if (++this.quiet < this.quietFrames) return false;
    loop.sleep();
    return true;
  }

  /** Something may change the picture: run frames again until it settles. Not for a game being destroyed. */
  wake(destroying = false) {
    this.quiet = 0;
    const loop = this.loop();
    if (loop && !loop.running && !destroying) loop.wake();
  }
}

/** The part of Phaser.Game the board's cleanup uses. */
export interface DestroyableGame {
  canvas?: { remove(): void } | null;
  loop: SleepLoop;
  destroy(removeCanvas: boolean): void;
}

/**
 * Phaser only marks a game for destroying; the next step does it. A sleeping
 * loop takes no next step, so wake it, or the WebGL context and listeners leak.
 */
export function destroyBoardGame(game: DestroyableGame) {
  // Phaser removes its canvas on its next frame; take it out now so a
  // quick remount (React StrictMode) never shows two boards.
  game.canvas?.remove();
  game.destroy(true);
  if (!game.loop.running) game.loop.wake();
}
