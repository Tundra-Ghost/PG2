// A bot thread that loads, then never answers (botThread.test.ts).
import { parentPort } from 'node:worker_threads';
parentPort.on('message', () => {});
parentPort.postMessage({ ready: true });
