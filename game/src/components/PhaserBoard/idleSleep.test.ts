import { describe, expect, it } from 'vitest';
import { IdleSleep, QUIET_FRAMES, destroyBoardGame, type SleepLoop } from './idleSleep';
import src from './BoardScene.ts?raw';

function fakeLoop(): SleepLoop & { sleeps: number; wakes: number } {
  return {
    running: true,
    sleeps: 0,
    wakes: 0,
    sleep() {
      this.running = false;
      this.sleeps++;
    },
    wake() {
      this.running = true;
      this.wakes++;
    },
  };
}

describe('IdleSleep', () => {
  it('sleeps after the quiet frames, not before', () => {
    const loop = fakeLoop();
    const sleeper = new IdleSleep(() => loop);
    for (let i = 1; i < QUIET_FRAMES; i++) expect(sleeper.frame(false)).toBe(false);
    expect(loop.running).toBe(true);
    expect(sleeper.frame(false)).toBe(true);
    expect(loop.running).toBe(false);
  });

  it('a busy frame starts the count again', () => {
    const loop = fakeLoop();
    const sleeper = new IdleSleep(() => loop, 3);
    sleeper.frame(false);
    sleeper.frame(false);
    sleeper.frame(true);
    expect(sleeper.frame(false)).toBe(false);
    expect(sleeper.frame(false)).toBe(false);
    expect(sleeper.frame(false)).toBe(true);
  });

  it('a wake (a new position, a drag) restarts the loop and the count', () => {
    const loop = fakeLoop();
    const sleeper = new IdleSleep(() => loop, 2);
    sleeper.frame(false);
    sleeper.frame(false);
    expect(loop.running).toBe(false);
    sleeper.wake();
    expect(loop.running).toBe(true);
    expect(sleeper.frame(false)).toBe(false);
    expect(sleeper.frame(false)).toBe(true);
  });

  it('does nothing while switched off or for a game being destroyed', () => {
    const off = new IdleSleep(() => undefined, 1);
    expect(off.frame(false)).toBe(false);
    off.wake();
    const loop = fakeLoop();
    loop.running = false;
    new IdleSleep(() => loop).wake(true);
    expect(loop.wakes).toBe(0);
  });
});

describe('destroyBoardGame', () => {
  const game = (running: boolean) => {
    const loop = fakeLoop();
    loop.running = running;
    const calls: string[] = [];
    return { loop, calls, canvas: { remove: () => calls.push('canvas') }, destroy: () => calls.push('destroy') };
  };

  it('wakes a sleeping loop so Phaser runs the destroy on its next step', () => {
    const g = game(false);
    destroyBoardGame(g);
    expect(g.calls).toEqual(['canvas', 'destroy']);
    expect(g.loop.wakes).toBe(1);
  });

  it('leaves a running loop alone', () => {
    const g = game(true);
    destroyBoardGame(g);
    expect(g.loop.wakes).toBe(0);
  });
});

describe('BoardScene wake guard', () => {
  // A public method that changes what the board shows must wake a sleeping loop
  // first, or its tweens wait for some other wake. Read-only methods and Phaser's
  // own hooks are listed here; a new public method must wake or be added on purpose.
  const NO_WAKE = new Set([
    'constructor', 'preload', 'create', 'update', 'wake', 'enableIdleSleep',
    'piecesMoving', 'standingSprites', 'setThreeD', 'isAnimating', 'viewAt',
  ]);

  it('every public method that draws calls this.wake() first', () => {
    const heads = [...src.matchAll(/^ {2}(?:async )?([a-zA-Z]+)\([^)]*\)(?: *:[^{\n]*)? *\{\n(.*)$/gm)];
    const missing = heads
      .filter(([, name]) => !NO_WAKE.has(name))
      .filter(([, , first]) => first.trim() !== 'this.wake();')
      .map(([, name]) => name);
    expect(heads.length).toBeGreaterThan(10);
    expect(missing).toEqual([]);
  });
});
