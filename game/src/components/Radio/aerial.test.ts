import { describe, expect, it } from 'vitest';
import { address, assist, calls, connect, jump, relays } from './aerial';

describe('Rook Radio · aerial', () => {
  it('never connects through a board edge or a diagonal', () => {
    const jumpable = Array.from({ length: 25 }, (_, i) => i).filter((i) => jump(12, i));
    expect(jumpable.map(address)).toEqual(['b5', 'd5', 'a4', 'e4', 'a2', 'e2', 'b1', 'd1']);
    expect(jump(5, 4)).toBe(false);
    expect(jump(22, 31)).toBe(false);
    expect(jump(-1, 6)).toBe(false);
    expect(jump(1.5, 12.5)).toBe(false);
  });
  it('has exactly one five jump answer, and a helpful hint for every prefix', () => {
    const paths: number[][] = [];
    function visit(path: number[]) {
      if (path.length === 6) {
        paths.push(path);
        return;
      }
      for (let i = 0; i < 25; i++) {
        const result = connect(path, i);
        if (result.problem) expect(result.path).toBe(path);
        else visit(result.path);
      }
    }
    visit([12]);
    expect(paths).toEqual([relays]);
    expect(relays.filter((_, i) => i % 2).map(address)).toEqual(calls);
    for (let i = 1; i < 6; i++) expect(assist(relays.slice(0, i))).toContain(address(relays[i]));
    expect(assist([12, 1, 8])).toContain('Back');
    expect(connect(relays, 18).path).toBe(relays);
  });
  it('explains a wrong call, a used relay and a disconnected relay separately', () => {
    expect(connect([12], 3).problem).toContain('b5');
    expect(connect([12, 1], 12).problem).toContain('once');
    expect(connect([12, 1], 8).problem).toBe('');
    expect(connect([12, 1, 8, 17], 8).problem).toContain('once');
    expect(connect([12, 1, 8, 17], 24).problem).toContain('Out of range');
  });
});

it('shows a weakening signal on both sides, even between adjacent frequencies', async () => {
  const { strength } = await import('./reception');
  expect([883, 884, 885, 886, 887, 888, 889].map((n) => strength(n, [888]))).toEqual([0, 0, 2, 4, 7, 10, 7]);
  expect(strength(1000, [999, 1000])).toBe(10);
  expect(strength(1080, [])).toBe(0);
});
