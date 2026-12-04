import { describe, expect, it } from 'vitest';
import { moveLabel } from './OnlineMatch';

describe('moveLabel', () => {
  it("uses the server's full-move count, so extra turns and Ctrl+Z don't inflate it", () => {
    // 5 recorded plies after an extra turn, but only 2 full moves.
    expect(moveLabel({ moveCount: 5, fullMoves: 2 })).toBe('2 moves');
    expect(moveLabel({ moveCount: 3, fullMoves: 1 })).toBe('1 move');
    expect(moveLabel({ moveCount: 0, fullMoves: 0 })).toBe('0 moves');
  });

  it('halves the plies for an older server that sends no full-move count', () => {
    expect(moveLabel({ moveCount: 5 })).toBe('3 moves');
    expect(moveLabel({ moveCount: 2 })).toBe('1 move');
  });
});
