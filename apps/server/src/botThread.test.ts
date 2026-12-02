import { afterEach, describe, expect, it } from 'vitest';
import { chessEngine, startTwoVsOneGame, type GameState } from '@pigeon-chess/game-core';
import { BotThread } from './botThread';

/** A 2v1 game with the bot to move. */
function botToMove(): GameState {
  const state = startTwoVsOneGame({ picks: { A: [], B: [], bot: [] } }, 5);
  const from = 'b2';
  return chessEngine.applyMove(state, { from, to: 'b3', playerColor: 'white' });
}

describe('bot thread', () => {
  let thread: BotThread | null = null;
  afterEach(async () => {
    await thread?.stop();
    thread = null;
  });

  it('searches on a worker thread and returns a legal bot move', async () => {
    thread = new BotThread();
    const state = botToMove();
    const move = await thread.search(state, 100);
    expect(thread.running).toBe(true);
    expect(move).not.toBeNull();
    expect(chessEngine.validateMove(state, move!).valid).toBe(true);
  }, 30_000);

  it('keeps the event loop free while the bot thinks', async () => {
    thread = new BotThread();
    const state = botToMove();
    // Warm the thread up so its start-up is not timed.
    await thread.search(state, 50);
    // The longest wait between timer ticks while the bot thinks. Inline,
    // each search would hold the loop for its whole length.
    let last = Date.now();
    let longest = 0;
    const timer = setInterval(() => {
      const now = Date.now();
      longest = Math.max(longest, now - last);
      last = now;
    }, 5);
    for (let i = 0; i < 5; i++) await thread.search(state, 300);
    clearInterval(timer);
    expect(longest).toBeLessThan(100);
  }, 30_000);

  it('stops after a quiet spell and starts again on the next search', async () => {
    thread = new BotThread(50);
    const state = botToMove();
    await thread.search(state, 50);
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(thread.running).toBe(false);
    expect(await thread.search(state, 50)).not.toBeNull();
  }, 30_000);
});
