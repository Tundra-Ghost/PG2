import { describe, expect, it } from 'vitest';
import { countStat } from './stats';

describe('countStat', () => {
  it('sends nothing for a guest', async () => {
    const calls: string[] = [];
    await countStat('puzzlesSolved', async path => { calls.push(path); return new Response('{}'); }, () => null);
    expect(calls).toEqual([]);
  });

  it('posts the key once for a signed-in player', async () => {
    const calls: unknown[] = [];
    await countStat('replaysWatched', async (path, init) => { calls.push([path, init]); return new Response('{}'); }, () => 'token');
    expect(calls).toEqual([['/api/stats/count', { method: 'POST', body: { key: 'replaysWatched' } }]]);
  });

  it('stays quiet when the server cannot be reached', async () => {
    await expect(countStat('puzzlesSolved', async () => { throw new Error('offline'); }, () => 'token')).resolves.toBeUndefined();
  });
});
