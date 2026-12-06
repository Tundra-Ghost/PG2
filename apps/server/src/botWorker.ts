import { parentPort } from 'node:worker_threads';
import { TWO_VS_ONE_BOT_SLIP, fromWire, getTwoVsOneBotMove, type WireGameState } from '@pigeon-chess/game-core';

/**
 * The 2v1 bot's search, off the server's event loop (#256). Started by
 * botThread.ts. Each message is one search; one reply comes back for it.
 */

interface SearchRequest {
  state: WireGameState;
  timeBudgetMs: number;
}

parentPort?.on('message', (req: SearchRequest) => {
  try {
    const move = getTwoVsOneBotMove(fromWire(req.state), { timeBudgetMs: req.timeBudgetMs, slip: TWO_VS_ONE_BOT_SLIP });
    parentPort!.postMessage({ move });
  } catch (error) {
    parentPort!.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
});

// The engine loaded: searches can come.
parentPort?.postMessage({ ready: true });
