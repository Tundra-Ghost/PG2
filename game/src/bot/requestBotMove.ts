import type { BossChoice, Color, GameState, Move } from '@pigeon-chess/game-core';
import type { BotId } from '../opponents';
import { reportError } from '../errorReport';
import { pickBossChoice, pickBotMove, type BossChoiceRequest, type BotReply, type BotRequest } from './protocol';

let worker: Worker | null = null;
let workerFailed = false;
let nextId = 1;
const pending = new Map<number, (reply: BotReply | null) => void>();

function getWorker(): Worker | null {
  if (workerFailed || typeof Worker === 'undefined') return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./botWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<BotReply>) => {
      pending.get(event.data.id)?.(event.data);
      pending.delete(event.data.id);
    };
    worker.onerror = (event: ErrorEvent) => {
      const where = event.filename ? `\n    at botWorker (${event.filename}:${event.lineno}:${event.colno})` : '';
      reportError('worker', Object.assign(new Error(event.message || 'Bot worker crashed'), { stack: `Error: ${event.message}${where}` }));
      // Fall back to thinking on the page for this and every later move.
      workerFailed = true;
      worker?.terminate();
      worker = null;
      for (const resolve of pending.values()) resolve(null);
      pending.clear();
    };
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

/**
 * The bot's move, worked out in a Web Worker so a deep search never freezes
 * the board. Without workers it thinks on the page instead.
 */
export function requestBotMove(bot: BotId, state: GameState, color: Color, depth?: number, slip?: number, story = false): Promise<Move | null> {
  const target = getWorker();
  if (!target) return Promise.resolve(pickBotMove(bot, state, color, depth, slip, story));
  const id = nextId++;
  return new Promise(resolve => {
    pending.set(id, reply => {
      // A worker crash answers null; retry once on the page so the bot still moves.
      resolve(reply?.move ?? (workerFailed ? pickBotMove(bot, state, color, depth, slip, story) : null));
    });
    const request: BotRequest = { id, bot, color, state, ...(depth ? { depth } : {}), ...(slip ? { slip } : {}), ...(story ? { story } : {}) };
    target.postMessage(request);
  });
}

/**
 * A Story boss's waiting choice (the Archivist writing his Script), worked out
 * in the worker: it runs the bot's search, which can take a moment.
 */
export function requestBossChoice(state: GameState): Promise<BossChoice | null> {
  const target = getWorker();
  if (!target) return Promise.resolve(pickBossChoice(state));
  const id = nextId++;
  return new Promise(resolve => {
    pending.set(id, reply => {
      if (reply) return resolve(reply.choice ?? null);
      // The worker crashed: try once on the page. A throw here must not stop the other answers.
      try {
        resolve(workerFailed ? pickBossChoice(state) : null);
      } catch {
        resolve(null);
      }
    });
    const request: BossChoiceRequest = { id, kind: 'bossChoice', state };
    target.postMessage(request);
  });
}
