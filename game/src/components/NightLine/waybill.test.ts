import { afterEach, expect, it, vi } from 'vitest';
import { replayStop, saveReplay, readRoute, readSignal, clearPages, storePage } from './waybill';
import { initial } from './mail';
import { start, tracks, turn } from './switchboard';

afterEach(() => {
  clearPages();
  vi.unstubAllGlobals();
});

it('preserves both detours without requiring access to storage', () => {
  const tiles = start.map(turn);
  storePage('mail', [22, 11]);
  storePage('signal', tiles);
  expect(readRoute()).toEqual([22, 11]);
  expect(readSignal()).toEqual(tiles);
  clearPages();
  expect(readRoute()).toEqual(initial);
  expect(readSignal()).toEqual(start);
});
it('validates every capture and every switch when restoring a tab', () => {
  const route = [22, 19, 12];
  const load = (mail: number[], signal: number[]) =>
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => JSON.stringify(key.endsWith(':mail') ? mail : signal),
    });
  load(route, tracks);
  expect(readRoute()).toEqual(route);
  expect(readSignal()).toEqual(tracks);
  load(
    [22, 19, 19],
    start.map(() => 15),
  );
  expect(readRoute()).toEqual(initial);
  expect(readSignal()).toEqual(start);
  load([0, 22], [...tracks, 0]);
  expect(readRoute()).toEqual(initial);
  expect(readSignal()).toEqual(start);
});

it('retains only a valid stop on a repeat ride until the final win', () => {
  vi.stubGlobal('sessionStorage', { getItem: () => '12' });
  expect(replayStop()).toBeUndefined();
  saveReplay(0);
  expect(replayStop()).toBe(0);
  saveReplay(1);
  expect(replayStop()).toBe(1);
  saveReplay(2);
  expect(replayStop()).toBe(2);
  saveReplay(null);
  expect(replayStop()).toBeUndefined();
});
