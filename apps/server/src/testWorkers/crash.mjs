// A bot thread that loads, then dies on its first search (botThread.test.ts).
import { parentPort } from 'node:worker_threads';
parentPort.on('message', () => process.exit(3));
parentPort.postMessage({ ready: true });
