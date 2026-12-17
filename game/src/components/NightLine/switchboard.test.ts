import { describe, it, expect } from 'vitest';
import { lead, start, tracks, trace, turn } from './switchboard';

describe('The last local', () => {
  it('carries power through reciprocal joints only, never wrapping the row', () => {
    expect([...trace(start).live]).toEqual([3, 6]);
    expect(trace(start).solved).toBe(false);
    expect(trace([0, 0, 2, 8, 0, 0, 0, 0, 0]).live.size).toBe(1);
    expect(trace([0, 0, 0, 10, 7, 0, 0, 0, 0]).live.size).toBe(1);
    expect(lead(3)).toEqual(['north', 'east']);
  });
  it('has one solution with all nine tiles powered and each lamp lit', () => {
    const found: number[][] = [];
    function enumerate(board: number[]) {
      if (board.length === 9) {
        if (trace(board).solved) found.push(board);
        return;
      }
      const first = start[board.length];
      let mask = first;
      do {
        enumerate([...board, mask]);
        mask = turn(mask);
      } while (mask !== first);
    }
    enumerate([]);
    expect(found).toEqual([tracks]);
    expect(trace(tracks).live.size).toBe(9);
  });
});
