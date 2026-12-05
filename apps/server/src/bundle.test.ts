import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chessEngine, startTwoVsOneGame } from '@pigeon-chess/game-core';
import { BotThread } from './botThread';

/**
 * Production runs the bundled server (build.mjs, Dockerfile), not the TypeScript.
 * These check the bundle itself: it starts, answers, and its 2v1 bot worker searches.
 */
const serverDir = new URL('..', import.meta.url);
let out: string;

beforeAll(() => {
  // Inside the server folder, so the bundle finds its installed packages as dist/ does.
  out = mkdtempSync(join(fileURLToPath(serverDir), '.bundle-test-'));
  execFileSync(process.execPath, ['build.mjs', out], { cwd: serverDir, stdio: 'pipe' });
}, 60_000);

afterAll(() => {
  if (out) rmSync(out, { recursive: true, force: true });
});

describe('the built server', () => {
  it('starts and answers the health check', async () => {
    // The bundled server finds its worker next to itself (botThread.ts).
    expect(existsSync(join(out, 'botWorker.mjs'))).toBe(true);
    // Games and accounts in memory, as in a local run.
    const env: NodeJS.ProcessEnv = { ...process.env, PORT: '0', HOST: '127.0.0.1' };
    delete env.DATA_DIR;
    delete env.DB_PATH;
    const child = spawn(process.execPath, [join(out, 'main.mjs')], {
      cwd: serverDir,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    try {
      const url = await new Promise<string>((resolve, reject) => {
        let log = '';
        const timer = setTimeout(() => reject(new Error(`no start:\n${log}`)), 20_000);
        const read = (chunk: Buffer) => {
          log += chunk.toString();
          const found = /Server listening at (http:\/\/127\.0\.0\.1:\d+)/.exec(log);
          if (found) {
            clearTimeout(timer);
            resolve(found[1]!);
          }
        };
        child.stdout.on('data', read);
        child.stderr.on('data', read);
        child.on('exit', code => reject(new Error(`exited ${code}:\n${log}`)));
      });
      expect(await (await fetch(`${url}/health`)).json()).toEqual({ ok: true });
    } finally {
      child.kill();
    }
  }, 30_000);

  it("runs the 2v1 bot's search on the built worker", async () => {
    const thread = new BotThread(1000, pathToFileURL(join(out, 'botWorker.mjs')));
    try {
      const state = chessEngine.applyMove(startTwoVsOneGame({ picks: { A: [], B: [], bot: [] } }, 5), { from: 'b2', to: 'b3', playerColor: 'white' });
      const move = await thread.search(state, 100);
      expect(thread.running).toBe(true);
      expect(chessEngine.validateMove(state, move!).valid).toBe(true);
    } finally {
      await thread.stop();
    }
  }, 30_000);
});
