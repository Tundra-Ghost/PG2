import { describe, expect, it, vi } from 'vitest';

// The real game code is large; a stand-in that loads only when the test says so.
let release: () => void = () => undefined;
const gate = new Promise<void>(resolve => {
  release = resolve;
});
vi.mock('./gameRuntime', async () => {
  await gate;
  return { marker: 'game code' };
});

const { createRuntimeRunner, loadGameRuntime, loadedGameRuntime, onGameRuntime } = await import('./gameRuntimeLoader');

describe('game code loading (#243)', () => {
  it('waits for the load, runs only the latest tap, and drops a tap from a screen the player left', async () => {
    const run = createRuntimeRunner(() => 'botselect');
    const ran: string[] = [];
    const dropped: string[] = [];
    const heard = vi.fn();
    onGameRuntime(heard);

    // A double tap on a bot while the game code loads: only the second one runs.
    run(() => ran.push('first tap'), () => dropped.push('first tap'));
    run(() => ran.push('second tap'), () => dropped.push('second tap'));
    expect(loadedGameRuntime()).toBeNull();

    // A reload resume that the player overrides by going to another screen.
    let screen = 'menu';
    const other = createRuntimeRunner(() => screen);
    other(() => ran.push('resume'), () => dropped.push('resume'));
    screen = 'puzzles';

    release();
    await loadGameRuntime();
    await Promise.resolve();

    expect(ran).toEqual(['second tap']);
    expect(dropped).toEqual(['first tap', 'resume']);
    expect(heard).toHaveBeenCalledTimes(1);

    // Once loaded, a tap runs at once.
    run(runtime => ran.push((runtime as unknown as { marker: string }).marker));
    expect(ran).toEqual(['second tap', 'game code']);
  });
});
