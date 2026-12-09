import { describe, expect, it } from 'vitest';
import type { ModifierCard } from '@pigeon-chess/game-core';
import { meterBlocks } from './PointsMeter';

const card = (id: string, cost: number, category: ModifierCard['category'] = 'A') => ({ id, cost, category }) as ModifierCard;

describe('draft points meter', () => {
  it('gives each paid card a block as wide as its cost, out of the budget', () => {
    const { blocks, refundPct } = meterBlocks([card('a', 4), card('b', 3)], 8);
    expect(blocks.map(b => b.pct)).toEqual([50, 37.5]);
    expect(refundPct).toBe(0);
  });

  it('counts refunds as room at the end, so the space after the blocks is what is left', () => {
    // 4 + 3 + 3 spent and 2 + 2 back, on a budget of 8: 2 left. Out of 12 (8 + 4): blocks fill 10,
    // the refund zone covers the last 4 (under the blocks), and 2 stay empty.
    const { blocks, refundPct } = meterBlocks([card('a', 4), card('b', 3), card('c', -2, 'B'), card('d', -2, 'B'), card('e', 3, 'C')], 8);
    const filled = blocks.reduce((sum, b) => sum + b.pct, 0);
    expect(blocks).toHaveLength(3);
    expect(filled).toBeCloseTo((10 / 12) * 100);
    expect(refundPct).toBeCloseTo((4 / 12) * 100);
    expect(100 - filled).toBeCloseTo((2 / 12) * 100);
  });

  it('never draws past the end when spending is over the budget', () => {
    const { blocks } = meterBlocks([card('a', 5), card('b', 5)], 8);
    expect(blocks.reduce((sum, b) => sum + b.pct, 0)).toBeCloseTo(100);
  });
});
