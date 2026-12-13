import { CATEGORY_COLORS, type ModifierCard } from '@pigeon-chess/game-core';
import styles from './PointsMeter.module.css';

interface PointsMeterProps {
  cards: readonly ModifierCard[];
  budget: number;
  /** For the meter's name: "Your points", "Egg's points". */
  label: string;
  className?: string;
}

/**
 * The meter for a draft: one block per card that costs points, each as wide as its cost, out of the budget
 * plus what refund cards (Cursed) give back. The refunded room shows as a striped zone at the meter's end,
 * under the blocks, so the empty space after the blocks is exactly what is left.
 */
export function meterBlocks(cards: readonly ModifierCard[], budget: number): {
  blocks: { id: string; pct: number; category: ModifierCard['category'] }[];
  refundPct: number;
} {
  const spent = cards.reduce((sum, card) => sum + Math.max(0, card.cost), 0);
  const refund = cards.reduce((sum, card) => sum + Math.max(0, -card.cost), 0);
  const scale = Math.max(budget + refund, spent) || 1;
  return {
    blocks: cards.filter(card => card.cost > 0).map(card => ({ id: card.id, pct: (card.cost / scale) * 100, category: card.category })),
    refundPct: (refund / scale) * 100,
  };
}

/**
 * The draft's points as one segmented meter: each drafted card is a block in its category colour,
 * as wide as its cost, with a gap between blocks, so neighbours never run together whatever their
 * colours. Over budget, the meter is outlined in red and says so.
 */
export default function PointsMeter({ cards, budget, label, className }: PointsMeterProps) {
  const used = cards.reduce((sum, card) => sum + card.cost, 0);
  const left = budget - used;
  const { blocks, refundPct } = meterBlocks(cards, budget);
  return (
    <span
      className={`${styles.meter} ${left < 0 ? styles.over : ''} ${className ?? ''}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={budget}
      aria-valuenow={Math.min(budget, Math.max(0, used))}
      aria-valuetext={left < 0 ? `${used} of ${budget} points used, ${-left} over` : `${used} of ${budget} points used, ${left} left`}
    >
      {blocks.map(block => (
        <span key={block.id} className={styles.block} style={{ width: `calc(${block.pct}% - 2px)`, background: CATEGORY_COLORS[block.category] }} />
      ))}
      {refundPct > 0 && <span className={styles.refund} style={{ width: `${refundPct}%` }} />}
    </span>
  );
}
