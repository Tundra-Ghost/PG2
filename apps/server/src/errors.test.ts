import { DatabaseSync } from 'node:sqlite';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import {
  cleanReport,
  createErrorStore,
  createRateLimiter,
  groupKeyFor,
  normalizeMessage,
  registerErrorRoutes,
  REPORTS_PER_WINDOW,
  topFrame,
  type ErrorReportInput,
} from './errors';

const CHROME = `TypeError: Cannot read properties of undefined (reading 'id')
    at applyMove (https://pigeonchess.app/play/assets/index-AbC12_x9.js:12:3456)
    at onClick (https://pigeonchess.app/play/assets/index-AbC12_x9.js:40:10)`;
const CHROME_NEXT_BUILD = CHROME.replace(/AbC12_x9/g, 'Zz9-8yQ1').replace('12:3456', '13:99');
const FIREFOX = `applyMove@https://pigeonchess.app/play/assets/index-AbC12_x9.js:12:3456
onClick@https://pigeonchess.app/play/assets/index-AbC12_x9.js:40:10`;

function report(over: Partial<ErrorReportInput> = {}): ErrorReportInput {
  return {
    kind: 'error',
    message: "Cannot read properties of undefined (reading 'id')",
    stack: CHROME,
    version: '0.2026.12.1.1',
    screen: 'game',
    device: 'phone',
    viewport: '390x844',
    mode: 'quick',
    modifiers: ['VENT_TILES'],
    ...over,
  };
}

describe('error grouping', () => {
  it('takes the top frame without line numbers or build hashes', () => {
    expect(topFrame(CHROME)).toBe('applyMove (/play/assets/index.js)');
    expect(topFrame(FIREFOX)).toBe('applyMove@/play/assets/index.js');
    expect(topFrame('no frames here')).toBe('');
  });

  it('puts one bug from two builds in one group, and different frames apart', () => {
    expect(groupKeyFor(report())).toBe(groupKeyFor(report({ stack: CHROME_NEXT_BUILD })));
    expect(groupKeyFor(report())).not.toBe(groupKeyFor(report({ stack: CHROME.replace('applyMove', 'undoMove') })));
  });

  it('masks numbers and quoted values in messages', () => {
    expect(normalizeMessage('Index 12 out of range for "abc"')).toBe('Index N out of range for "…"');
  });

  it('groups reports with count, first and last seen, versions, devices and accounts', () => {
    const store = createErrorStore(new DatabaseSync(':memory:'));
    store.add(report(), 'u1', 1000);
    store.add(report({ stack: CHROME_NEXT_BUILD, version: '0.2026.12.1.2', device: 'desktop' }), 'u2', 3000);
    store.add(report({ message: 'Other', stack: '' }), null, 2000);
    const [first, second] = store.groups(4000);
    expect(first).toMatchObject({
      count: 2,
      firstSeen: 1000,
      lastSeen: 3000,
      versions: ['0.2026.12.1.2', '0.2026.12.1.1'],
      devices: ['desktop', 'phone'],
      accounts: 2,
      resolved: false,
    });
    expect(first.sampleStack).toBe(CHROME_NEXT_BUILD);
    expect(second).toMatchObject({ message: 'Other', count: 1, accounts: 0 });
  });

  it('marks a group resolved until it happens again', () => {
    const store = createErrorStore(new DatabaseSync(':memory:'));
    store.add(report(), null, 1000);
    const key = store.groups(1000)[0].key;
    expect(store.resolve(key, 2000)).toBe(true);
    expect(store.resolve('no such group', 2000)).toBe(false);
    expect(store.groups(2000)[0].resolved).toBe(true);
    store.add(report(), null, 3000);
    expect(store.groups(3000)[0]).toMatchObject({ resolved: false, count: 2 });
  });
});

describe('error storage caps', () => {
  it('keeps only the newest reports past the cap', () => {
    const store = createErrorStore(new DatabaseSync(':memory:'), { max: 3, retentionMs: 1e12 });
    for (let i = 0; i < 5; i++) store.add(report({ message: `boom ${String.fromCharCode(97 + i)}` }), null, 1000 + i);
    expect(store.count()).toBe(3);
    expect(store.groups(2000).map(g => g.message)).toEqual(['boom e', 'boom d', 'boom c']);
  });

  it('drops reports older than the retention', () => {
    const store = createErrorStore(new DatabaseSync(':memory:'), { max: 100, retentionMs: 1000 });
    store.add(report(), null, 0);
    store.add(report(), null, 700);
    store.add(report(), null, 1600);
    expect(store.count()).toBe(2);
    store.prune(2800);
    expect(store.count()).toBe(0);
  });

  it('prunes expired reports without waiting for a new one', () => {
    const store = createErrorStore(new DatabaseSync(':memory:'), { max: 100, retentionMs: 1000 });
    store.add(report(), null, 700);
    store.add(report(), null, 1600);
    expect(store.groups(1600)[0]).toMatchObject({ count: 2, firstSeen: 700 });
  });

  it('cleans what the client sends', () => {
    expect(cleanReport({ message: '   ' })).toBeNull();
    expect(cleanReport('x')).toBeNull();
    const cleaned = cleanReport({ kind: 'nope', message: 'a\u0000b'.repeat(400), viewport: '1x1;drop', modifiers: ['A', 'A', 7] })!;
    expect(cleaned.kind).toBe('error');
    expect(cleaned.message.length).toBe(500);
    expect(cleaned.message).not.toContain('\u0000');
    expect(cleaned.viewport).toBe('');
    expect(cleaned.modifiers).toEqual(['A']);
    expect(cleaned.version).toBe('unknown');
  });
});

describe('error rate limits', () => {
  it('allows a burst per key, then refuses until the window passes', () => {
    const limiter = createRateLimiter(2, 1000);
    expect(limiter.allow('a', 0)).toBe(true);
    expect(limiter.allow('a', 10)).toBe(true);
    expect(limiter.allow('a', 20)).toBe(false);
    expect(limiter.allow('b', 20)).toBe(true);
    expect(limiter.allow('a', 1001)).toBe(true);
  });

  it('the route answers 429 once one client sends too many', async () => {
    const app = Fastify();
    const store = createErrorStore(new DatabaseSync(':memory:'));
    registerErrorRoutes(app, store);
    const send = () => app.inject({ method: 'POST', url: '/api/errors', payload: report() });
    for (let i = 0; i < REPORTS_PER_WINDOW; i++) expect((await send()).statusCode).toBe(200);
    expect((await send()).statusCode).toBe(429);
    expect(store.count()).toBe(REPORTS_PER_WINDOW);
    expect((await app.inject({ method: 'POST', url: '/api/errors', headers: { 'x-forwarded-for': '9.9.9.9' }, payload: report() })).statusCode).toBe(429);
    await app.close();
  });
});
