import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  clear,
  crossing,
  firstPose,
  flip,
  holes,
  marks,
  orient,
  registered,
  symmetric,
  toggle,
  turn,
} from './studio';
import { prints, ready } from './prints';
import { readWall, paint, sign } from './wallStore';
import { resetLocalProgress } from '../../accountReset';
import { buildSaveExport } from '../../saveExport';

describe('registration', () => {
  it('makes every reflection accessible and recognises the aligned copy only', () => {
    const poses = Array.from({ length: 8 }, (_, i) => ({ turns: i % 4, mirror: i >= 4 }));
    const shapes = poses.map((p) => marks.map((n) => orient(n, p)).join(','));
    expect(new Set(shapes).size).toBe(8);
    expect(poses.filter(registered)).toEqual([{ turns: 0, mirror: false }]);
    expect(registered(turn(flip(firstPose)))).toBe(true);
    for (const p of poses) {
      expect(flip(flip(p))).toEqual(p);
      expect(turn(turn(turn(turn(p))))).toEqual(p);
      for (const m of marks) {
        const n = orient(m, p);
        expect(orient(m, flip(p))).toEqual(n + 4 - 2 * (n % 5));
      }
    }
  });
  it('has one three-hole stencil with reversible cuts', () => {
    const missing = holes.map((n) => 35 - n).filter((n) => !holes.includes(n));
    expect(missing.length).toBe(3);
    expect(symmetric(missing)).toBe(true);
    const next = toggle(missing, missing[2], 3);
    expect(symmetric(next)).toBe(false);
    expect(toggle(missing, 0, 3)).toBe(missing);
    expect(toggle(next, missing[2], 3)).toEqual(missing);
    for (let i = 0; i < 36; i++) expect(symmetric([...next, i])).toBe(i === missing[2]);
  });
  it('has exactly one way to keep the anchored beams apart', () => {
    const ways: number[][] = [];
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < i; j++)
        for (let k = 0; k < j; k++) if (clear([13, i, j, k])) ways.push([13, i, j, k]);
    expect(ways).toEqual([[13, 11, 4, 2]]);
    expect(crossing([13, 11, 4, 1]).sort()).toEqual([1, 11, 13, 4]);
    expect(clear([13, 13, 11, 4])).toBe(false);
  });
});

function mockStore() {
  const cells = new Map<string, string>();
  return {
    get length() {
      return cells.size;
    },
    key: (i: number) => [...cells.keys()][i] ?? null,
    setItem: (id: string, value: string) => {
      cells.set(id, value);
    },
    removeItem: (id: string) => {
      cells.delete(id);
    },
    getItem: (id: string) => cells.get(id) ?? null,
    clear: () => cells.clear(),
  } satisfies Storage;
}
describe('marks on the flyover', () => {
  afterEach(() => {
    resetLocalProgress(mockStore());
    vi.unstubAllGlobals();
  });
  it('needs any two per layer, no particular study or page', () => {
    expect(ready(new Set(prints.slice(0, 9)))).toBe(false);
    for (const a of [0, 1, 2])
      for (const b of [4, 5, 6])
        for (const c of [8, 9, 10])
          expect(ready(new Set([a, a + 1, b, b + 1, c, c + 1].map((i) => prints[i])))).toBe(true);
  });
  it('isolates prints across tabs, exports the new marks and clears only known keys', () => {
    const storage = mockStore();
    vi.stubGlobal('localStorage', storage);
    const key = 'pigeon-chess:mural:1:';
    sign('short');
    expect(readWall().duck).toBeNull();
    storage.setItem(key + 'future', '2');
    storage.setItem(key + 'splice', '1');
    storage.setItem('pg2-settings', '{}');
    for (const id of [0, 1, 4, 7, 11]) paint(prints[id]);
    expect(readWall().ink.has('splice')).toBe(true);
    sign('long');
    expect(readWall().duck).toBe('long');
    expect(buildSaveExport(storage).keys[key + 'duck']).toBe('long');
    resetLocalProgress(storage);
    expect(storage.getItem(key + 'duck')).toBeNull();
    expect(storage.getItem(key + 'splice')).toBeNull();
    expect(storage.getItem(key + 'future')).toBe('2');
    expect(storage.getItem('pg2-settings')).toBe('{}');
    expect(readWall().ink.size).toBe(0);
  });
  it('preserves session play with blocked storage', () => {
    vi.stubGlobal('localStorage', {
      getItem() {
        throw new Error('blocked');
      },
    });
    prints.forEach(paint);
    sign('short');
    expect(readWall()).toMatchObject({ duck: 'short', temporary: true });
    expect(readWall().ink.size).toBe(12);
  });
});
