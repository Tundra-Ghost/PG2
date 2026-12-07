import { Worker } from 'node:worker_threads';
import { TWO_VS_ONE_BOT_SLIP, getTwoVsOneBotMove, toWire, type GameState, type Move } from '@pigeon-chess/game-core';

/**
 * Runs the 2v1 bot's search on a worker thread, so a bot turn never holds
 * the server's event loop (#256). One thread serves every room. Searches
 * wait in a queue here and go to the thread one at a time. The thread starts
 * on the first bot turn and stops after a quiet minute, so it costs no memory
 * while nobody plays 2v1 (the VM has 256 MB).
 *
 * Failures:
 * - The thread cannot start: the search runs inline. After two failed
 *   starts every search runs inline, so a broken thread is not retried
 *   on every turn.
 * - A search hangs, or the thread crashes or runs out of memory: that search
 *   gets a one-ply move instead (cheap, never the full search again on the
 *   main thread), and the thread starts fresh for the next one.
 */

export type BotSearch = (state: GameState, timeBudgetMs: number) => Promise<Move | null>;

/** The thread stops after this long with no search. */
const IDLE_MS = 60_000;
/** A search that takes this much longer than its budget is given up on. */
const HANG_MARGIN_MS = 10_000;
/** After this many failed starts, searches stay inline. */
const MAX_START_FAILURES = 2;

interface Job {
  state: GameState;
  timeBudgetMs: number;
  resolve: (move: Move | null) => void;
}

/** The full search inline, on the calling thread. */
export const inlineBotSearch: BotSearch = async (state, timeBudgetMs) => getTwoVsOneBotMove(state, { timeBudgetMs, slip: TWO_VS_ONE_BOT_SLIP });

/** A one-ply move: what a search that failed on the thread gets. */
function quickMove(state: GameState): Move | null {
  return getTwoVsOneBotMove(state, { depth: 1, timeBudgetMs: 0, slip: TWO_VS_ONE_BOT_SLIP });
}

export class BotThread {
  private worker: Worker | null = null;
  /** True once the current thread loaded the engine (its ready message). */
  private online = false;
  private queue: Job[] = [];
  private current: { job: Job; timer: NodeJS.Timeout } | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private startFailures = 0;

  constructor(
    private readonly idleMs = IDLE_MS,
    // Next to this file: botWorker.ts from source, botWorker.mjs in the built server (build.mjs).
    private readonly workerUrl: URL = new URL(import.meta.url.endsWith('.ts') ? './botWorker.ts' : './botWorker.mjs', import.meta.url),
    private readonly hangMarginMs = HANG_MARGIN_MS,
  ) {}

  search: BotSearch = (state, timeBudgetMs) => {
    if (this.startFailures >= MAX_START_FAILURES) return inlineBotSearch(state, timeBudgetMs);
    return new Promise<Move | null>(resolve => {
      this.queue.push({ state, timeBudgetMs, resolve });
      this.pump();
    });
  };

  /** Stops the thread now. Waiting searches get a one-ply move. A later search starts a new thread. */
  async stop(): Promise<void> {
    this.clearIdle();
    const worker = this.worker;
    this.worker = null;
    this.online = false;
    this.finishCurrent(job => quickMove(job.state));
    for (const job of this.queue.splice(0)) job.resolve(quickMove(job.state));
    if (worker) await worker.terminate();
  }

  /** True while the thread is running (tests). */
  get running(): boolean {
    return this.worker !== null;
  }

  /** Sends the next waiting search to the thread, if it is free. */
  private pump(): void {
    if (this.current || this.queue.length === 0) return;
    this.clearIdle();
    const job = this.queue.shift()!;
    if (this.startFailures >= MAX_START_FAILURES) {
      void inlineBotSearch(job.state, job.timeBudgetMs).then(job.resolve);
      this.pump();
      return;
    }
    let worker: Worker;
    try {
      worker = this.start();
    } catch {
      this.startFailures += 1;
      void inlineBotSearch(job.state, job.timeBudgetMs).then(job.resolve);
      this.pump();
      return;
    }
    // The hang timer starts when the thread gets the search, not while it waits in the queue.
    const timer = setTimeout(() => this.restart(), job.timeBudgetMs + this.hangMarginMs);
    timer.unref();
    this.current = { job, timer };
    try {
      worker.postMessage({ state: toWire(job.state), timeBudgetMs: job.timeBudgetMs });
    } catch {
      // The state could not be sent: this one search runs one ply inline; the thread is fine.
      this.finishCurrent(j => quickMove(j.state));
      this.pump();
    }
  }

  /** Ends the search in progress with `answer` and frees the thread. */
  private finishCurrent(answer: (job: Job) => Move | null): void {
    const current = this.current;
    if (!current) return;
    this.current = null;
    clearTimeout(current.timer);
    current.job.resolve(answer(current.job));
  }

  /** The thread hung or died mid-search: that search gets a one-ply move and a fresh thread takes the rest. */
  private restart(): void {
    const worker = this.worker;
    this.worker = null;
    this.online = false;
    if (worker) void worker.terminate();
    this.finishCurrent(job => quickMove(job.state));
    this.pump();
  }

  private start(): Worker {
    if (this.worker) return this.worker;
    // Inherit the tsx loader the server runs under, or load it when it is missing (tests).
    // A built worker (.mjs) is plain JavaScript and needs no loader.
    const hasLoader = process.execArgv.some(arg => /(^|[\\/])tsx([\\/]|$)/.test(arg));
    const needsLoader = this.workerUrl.pathname.endsWith('.ts') && !hasLoader;
    const worker = new Worker(this.workerUrl, {
      execArgv: needsLoader ? [...process.execArgv, '--import', 'tsx'] : process.execArgv,
      // A bad search must not take the whole server's memory with it.
      resourceLimits: { maxOldGenerationSizeMb: 64 },
    });
    worker.unref();
    worker.on('message', (reply: { ready?: true; move?: Move | null; error?: string }) => {
      if (this.worker !== worker) return;
      // The thread loaded the engine and can search.
      if (reply.ready) {
        this.online = true;
        this.startFailures = 0;
        return;
      }
      // A search that threw gets a one-ply move, like a crash.
      this.finishCurrent(job => (reply.error !== undefined ? quickMove(job.state) : reply.move ?? null));
      if (this.queue.length > 0) this.pump();
      else this.armIdle();
    });
    const failed = () => {
      if (this.worker !== worker) return;
      const neverStarted = !this.online;
      this.worker = null;
      this.online = false;
      if (neverStarted) {
        // It could not load: this search runs in full inline, once.
        this.startFailures += 1;
        const current = this.current;
        this.current = null;
        if (current) {
          clearTimeout(current.timer);
          void inlineBotSearch(current.job.state, current.job.timeBudgetMs).then(current.job.resolve);
        }
      } else {
        this.finishCurrent(job => quickMove(job.state));
      }
      this.pump();
    };
    worker.on('error', failed);
    worker.on('exit', failed);
    this.worker = worker;
    return worker;
  }

  private armIdle(): void {
    this.clearIdle();
    this.idleTimer = setTimeout(() => void this.stop(), this.idleMs);
    this.idleTimer.unref();
  }

  private clearIdle(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }
}

/** The thread every 2v1 room on this server shares. */
export const sharedBotThread = new BotThread();
