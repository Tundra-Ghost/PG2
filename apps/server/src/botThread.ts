import { Worker } from 'node:worker_threads';
import { getTwoVsOneBotMove, toWire, type GameState, type Move } from '@pigeon-chess/game-core';

/**
 * Runs the 2v1 bot's search on a worker thread, so a bot turn never holds
 * the server's event loop (#256). One thread serves every room, one search
 * at a time. It starts on the first bot turn and stops after a quiet minute,
 * so it costs no memory while nobody plays 2v1 (the VM has 256 MB).
 *
 * If the thread cannot start, crashes or hangs, the search runs inline
 * instead, so a game never stalls.
 */

export type BotSearch = (state: GameState, timeBudgetMs: number) => Promise<Move | null>;

/** The thread stops after this long with no search. */
const IDLE_MS = 60_000;
/** A search that takes this much longer than its budget is given up on. */
const HANG_MARGIN_MS = 10_000;

interface Pending {
  resolve: (move: Move | null) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

/** The search inline, on the calling thread. */
export const inlineBotSearch: BotSearch = async (state, timeBudgetMs) => getTwoVsOneBotMove(state, { timeBudgetMs });

export class BotThread {
  private worker: Worker | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;
  private idleTimer: NodeJS.Timeout | null = null;

  constructor(private readonly idleMs = IDLE_MS) {}

  /** Searches on the thread; falls back to inline if the thread fails. */
  search: BotSearch = async (state, timeBudgetMs) => {
    try {
      return await this.searchOnThread(state, timeBudgetMs);
    } catch {
      return inlineBotSearch(state, timeBudgetMs);
    }
  };

  /** Stops the thread now. A later search starts a new one. */
  async stop(): Promise<void> {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const worker = this.worker;
    this.worker = null;
    this.failAll(new Error('Bot thread stopped.'));
    if (worker) await worker.terminate();
  }

  /** True while the thread is running (tests). */
  get running(): boolean {
    return this.worker !== null;
  }

  private searchOnThread(state: GameState, timeBudgetMs: number): Promise<Move | null> {
    const worker = this.start();
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    const id = this.nextId++;
    return new Promise<Move | null>((resolve, reject) => {
      // A hung search: drop the thread, and this search runs inline.
      const timer = setTimeout(() => {
        void this.stop();
      }, timeBudgetMs + HANG_MARGIN_MS);
      this.pending.set(id, { resolve, reject, timer });
      worker.postMessage({ id, state: toWire(state), timeBudgetMs });
    });
  }

  private start(): Worker {
    if (this.worker) return this.worker;
    // Inherit the tsx loader the server runs under, or load it when it is missing (tests).
    const hasLoader = process.execArgv.some(arg => /(^|[\\/])tsx([\\/]|$)/.test(arg));
    const worker = new Worker(new URL('./botWorker.ts', import.meta.url), {
      execArgv: hasLoader ? process.execArgv : [...process.execArgv, '--import', 'tsx'],
      // A bad search must not take the whole server's memory with it.
      resourceLimits: { maxOldGenerationSizeMb: 96 },
    });
    worker.unref();
    worker.on('message', (reply: { id: number; move?: Move | null; error?: string }) => {
      const pending = this.pending.get(reply.id);
      if (!pending) return;
      this.pending.delete(reply.id);
      clearTimeout(pending.timer);
      if (reply.error !== undefined) pending.reject(new Error(reply.error));
      else pending.resolve(reply.move ?? null);
      if (this.pending.size === 0) this.armIdle();
    });
    const fail = (error: Error) => {
      if (this.worker !== worker) return;
      this.worker = null;
      this.failAll(error);
    };
    worker.on('error', fail);
    worker.on('exit', code => fail(new Error(`Bot thread exited (${code}).`)));
    this.worker = worker;
    return worker;
  }

  private armIdle(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => void this.stop(), this.idleMs);
    this.idleTimer.unref();
  }

  private failAll(error: Error): void {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }
}

/** The thread every 2v1 room on this server shares. */
export const sharedBotThread = new BotThread();
