import { parentPort } from 'node:worker_threads';
import { fromWire, getTwoVsOneBotMove, type WireGameState } from '@pigeon-chess/game-core';

/**
 * The 2v1 bot's search, off the server's event loop (#256). Started by
 * botThread.ts. Each message is one search; the reply carries the same id.
 */

interface SearchRequest {
  id: number;
  state: WireGameState;
  timeBudgetMs: number;
}

parentPort?.on('message', (req: SearchRequest) => {
  try {
    const move = getTwoVsOneBotMove(fromWire(req.state), { timeBudgetMs: req.timeBudgetMs });
    parentPort!.postMessage({ id: req.id, move });
  } catch (error) {
    parentPort!.postMessage({ id: req.id, error: error instanceof Error ? error.message : String(error) });
  }
});
